from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from datetime import datetime
from decimal import Decimal

from constant.constant import get_db, get_current_user
from models.accesscontol import User, Customer, Role
from models.sales_and_inventory import Product, Sale
from models.repair import RepairRequest, RepairStatus
from models.payment import Payment


router = APIRouter(prefix="/api/reports", tags=["Reports"])


def _parse_date(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        # Accept ISO strings (e.g., 2025-09-23 or 2025-09-23T00:00:00)
        return datetime.fromisoformat(value)
    except Exception:
        return None


# ---------- Helpers for scoping data to current user ----------
def _is_admin(current_user) -> bool:
    try:
        role_name = (current_user.get('role') or '').lower()
        return current_user.get('role_id') == 1 or role_name == 'admin'
    except Exception:
        return False


def _customer_id_for_user(db: Session, user_id: int) -> Optional[int]:
    if not user_id:
        return None
    customer = db.query(Customer).filter(Customer.user_id == user_id).first()
    return customer.id if customer else None


@router.get("/summary")
def get_summary_report(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    top_limit: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Aggregate report across users, products, sales, and repairs with optional date range."""
    sd = _parse_date(start_date)
    ed = _parse_date(end_date)

    # Users
    total_users = db.query(func.count(User.id)).scalar() or 0
    active_users = db.query(func.count(User.id)).filter(User.active == True).scalar() or 0

    # Products
    total_products = db.query(func.count(Product.id)).scalar() or 0
    total_stock_qty = db.query(func.coalesce(func.sum(Product.stock_quantity), 0)).scalar() or 0

    # Sales (date filtering on Sale.sale_date)
    sales_query = db.query(Sale)
    # Restrict non-admins to their own sales
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            sales_query = sales_query.filter(Sale.customer_id == my_cust_id)
    if sd:
        sales_query = sales_query.filter(Sale.sale_date >= sd)
    if ed:
        sales_query = sales_query.filter(Sale.sale_date <= ed)
    sales_count = sales_query.count()
    total_sales_amount: Decimal = db.query(
        func.coalesce(func.sum(Sale.total_price), 0)
    )
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            total_sales_amount = total_sales_amount.filter(Sale.customer_id == my_cust_id)
    if sd:
        total_sales_amount = total_sales_amount.filter(Sale.sale_date >= sd)
    if ed:
        total_sales_amount = total_sales_amount.filter(Sale.sale_date <= ed)
    total_sales_amount = total_sales_amount.scalar() or Decimal("0")

    # Repairs
    repairs_query = db.query(RepairRequest)
    # Restrict non-admins to their own repairs
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            repairs_query = repairs_query.filter(RepairRequest.customer_id == my_cust_id)
    if sd:
        repairs_query = repairs_query.filter(RepairRequest.request_date >= sd)
    if ed:
        repairs_query = repairs_query.filter(RepairRequest.request_date <= ed)
    total_repairs = repairs_query.count()

    # Repair status breakdown
    status_rows = db.query(RepairRequest.status, func.count(RepairRequest.id))
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            status_rows = status_rows.filter(RepairRequest.customer_id == my_cust_id)
    if sd:
        status_rows = status_rows.filter(RepairRequest.request_date >= sd)
    if ed:
        status_rows = status_rows.filter(RepairRequest.request_date <= ed)
    status_rows = status_rows.group_by(RepairRequest.status).all()
    status_breakdown = {
        (s.value if hasattr(s, 'value') else str(s)): c for s, c in status_rows
    }

    # Repair payments within range (Payment.paid_at)
    repair_payments_query = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.repair_id.isnot(None))
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            repair_payments_query = repair_payments_query.filter(Payment.customer_id == my_cust_id)
    if sd:
        repair_payments_query = repair_payments_query.filter(Payment.paid_at >= sd)
    if ed:
        repair_payments_query = repair_payments_query.filter(Payment.paid_at <= ed)
    total_repair_income: Decimal = repair_payments_query.scalar() or Decimal("0")

    # Combined income (sales + repair payments)
    total_income = (total_sales_amount or Decimal("0")) + (total_repair_income or Decimal("0"))

    # Top products by quantity in range
    top_products_rows = (
        db.query(
            Product.id,
            Product.name,
            func.coalesce(func.sum(Sale.quantity), 0).label("qty"),
        )
        .join(Sale, Sale.product_id == Product.id)
    )
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            top_products_rows = top_products_rows.filter(Sale.customer_id == my_cust_id)
    if sd:
        top_products_rows = top_products_rows.filter(Sale.sale_date >= sd)
    if ed:
        top_products_rows = top_products_rows.filter(Sale.sale_date <= ed)
    top_products_rows = (
        top_products_rows.group_by(Product.id, Product.name)
        .order_by(func.coalesce(func.sum(Sale.quantity), 0).desc())
        .limit(top_limit)
        .all()
    )
    top_products = [
        {"product_id": pid, "name": name, "quantity": int(qty)} for pid, name, qty in top_products_rows
    ]

    # Recent items
    recent_sales_rows = (
        db.query(Sale.id, Sale.product_id, Sale.total_price, Sale.sale_date)
        .order_by(Sale.sale_date.desc())
        .limit(top_limit)
        .all()
    )
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            # Re-run query with filter for clarity
            recent_sales_rows = (
                db.query(Sale.id, Sale.product_id, Sale.total_price, Sale.sale_date)
                .filter(Sale.customer_id == my_cust_id)
                .order_by(Sale.sale_date.desc())
                .limit(top_limit)
                .all()
            )
    recent_sales = [
        {
            "id": sid,
            "product_id": pid,
            "total_price": float(tp),
            "sale_date": (sdte.isoformat() if hasattr(sdte, 'isoformat') else str(sdte)),
        }
        for sid, pid, tp, sdte in recent_sales_rows
    ]

    recent_repairs_rows = (
        db.query(RepairRequest.id, RepairRequest.phone_brand, RepairRequest.phone_model, RepairRequest.status, RepairRequest.request_date)
        .order_by(RepairRequest.request_date.desc())
        .limit(top_limit)
        .all()
    )
    def status_value(s):
        return s.value if hasattr(s, 'value') else str(s)
    recent_repairs = [
        {
            "id": rid,
            "brand": brand,
            "model": model,
            "status": status_value(status),
            "request_date": (rd.isoformat() if hasattr(rd, 'isoformat') else str(rd)),
        }
        for rid, brand, model, status, rd in recent_repairs_rows
    ]

    return {
        "users": {
            "total": total_users,
            "active": active_users,
        },
        "products": {
            "total": total_products,
            "total_stock_quantity": int(total_stock_qty or 0),
            "low_stock_count": db.query(func.count(Product.id)).filter(Product.stock_quantity <= 5).scalar() or 0,
        },
        "sales": {
            "count": sales_count,
            "total_amount": float(total_sales_amount),
            "recent": recent_sales,
        },
        "repairs": {
            "count": total_repairs,
            "status_breakdown": status_breakdown,
            "recent": recent_repairs,
            "total_repair_income": float(total_repair_income),
        },
        "income": {
            "total_income": float(total_income),
            "sales_income": float(total_sales_amount),
            "repair_income": float(total_repair_income),
        },
        "top_products": top_products,
        "range": {"start_date": start_date, "end_date": end_date},
    }


@router.get("/sales")
def list_sales(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    sd = _parse_date(start_date)
    ed = _parse_date(end_date)
    query = db.query(Sale)
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            query = query.filter(Sale.customer_id == my_cust_id)
    if sd:
        query = query.filter(Sale.sale_date >= sd)
    if ed:
        query = query.filter(Sale.sale_date <= ed)
    total = query.count()
    items = query.order_by(Sale.sale_date.desc()).offset((page-1)*size).limit(size).all()
    def row(s: Sale):
        return {
            "id": s.id,
            "product_id": s.product_id,
            "customer_id": s.customer_id,
            "quantity": int(s.quantity),
            "total_price": float(s.total_price),
            "sale_date": (s.sale_date.isoformat() if hasattr(s.sale_date, 'isoformat') else str(s.sale_date)),
        }
    return {"items": [row(s) for s in items], "total": total, "page": page, "size": size}


@router.get("/repairs")
def list_repairs(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    sd = _parse_date(start_date)
    ed = _parse_date(end_date)
    query = db.query(RepairRequest)
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            query = query.filter(RepairRequest.customer_id == my_cust_id)
    if sd:
        query = query.filter(RepairRequest.request_date >= sd)
    if ed:
        query = query.filter(RepairRequest.request_date <= ed)
    if status:
        # Accept enum name or human label
        status_map = {
            "Pending": RepairStatus.PENDING,
            "In Progress": RepairStatus.IN_PROGRESS,
            "Completed": RepairStatus.COMPLETED,
            "PENDING": RepairStatus.PENDING,
            "IN_PROGRESS": RepairStatus.IN_PROGRESS,
            "COMPLETED": RepairStatus.COMPLETED,
        }
        query = query.filter(RepairRequest.status == status_map.get(status, status))
    total = query.count()
    items = query.order_by(RepairRequest.request_date.desc()).offset((page-1)*size).limit(size).all()
    def row(r: RepairRequest):
        return {
            "id": r.id,
            "brand": r.phone_brand,
            "model": r.phone_model,
            "status": (r.status.value if hasattr(r.status, 'value') else str(r.status)),
            "request_date": (r.request_date.isoformat() if hasattr(r.request_date, 'isoformat') else str(r.request_date)),
        }
    return {"items": [row(r) for r in items], "total": total, "page": page, "size": size}


@router.get("/sales/csv")
def export_sales_csv(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    delimiter: str = Query(",", regex="^[,;]$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    sd = _parse_date(start_date)
    ed = _parse_date(end_date)

    query = db.query(
        Sale.id,
        Product.name.label("product_name"),
        Customer.name.label("customer_name"),
        Sale.quantity,
        Sale.total_price,
        Sale.sale_date,
    ).join(Product, Product.id == Sale.product_id).join(Customer, Customer.id == Sale.customer_id)
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            query = query.filter(Sale.customer_id == my_cust_id)
    if sd:
        query = query.filter(Sale.sale_date >= sd)
    if ed:
        query = query.filter(Sale.sale_date <= ed)
    rows = query.order_by(Sale.sale_date.desc()).all()

    def to_csv():
        sep = ";" if delimiter == ";" else ","
        yield sep.join(["Sale ID","Product","Customer","Quantity","Total Price","Sale Date"]) + "\n"
        for (sid, product_name, customer_name, quantity, total_price, sale_date) in rows:
            fields = [
                sid,
                product_name or "",
                customer_name or "",
                int(quantity or 0),
                float(total_price or 0),
                (sale_date.isoformat() if hasattr(sale_date, 'isoformat') else str(sale_date)),
            ]
            def esc(v):
                text = str(v).replace('"', '""')
                needs_quote = (sep in text) or ("\n" in text)
                return f'"{text}"' if needs_quote else text
            yield sep.join(esc(f) for f in fields) + "\n"

    filename = f"sales_{start_date or 'all'}_{end_date or 'all'}.csv"
    return StreamingResponse(to_csv(), media_type="text/csv", headers={
        "Content-Disposition": f"attachment; filename={filename}"
    })


@router.get("/repairs/csv")
def export_repairs_csv(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    delimiter: str = Query(",", regex="^[,;]$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    sd = _parse_date(start_date)
    ed = _parse_date(end_date)
    query = db.query(RepairRequest)
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            query = query.filter(RepairRequest.customer_id == my_cust_id)
    if sd:
        query = query.filter(RepairRequest.request_date >= sd)
    if ed:
        query = query.filter(RepairRequest.request_date <= ed)
    if status:
        status_map = {
            "Pending": RepairStatus.PENDING,
            "In Progress": RepairStatus.IN_PROGRESS,
            "Completed": RepairStatus.COMPLETED,
            "PENDING": RepairStatus.PENDING,
            "IN_PROGRESS": RepairStatus.IN_PROGRESS,
            "COMPLETED": RepairStatus.COMPLETED,
        }
        query = query.filter(RepairRequest.status == status_map.get(status, status))
    rows = query.order_by(RepairRequest.request_date.desc()).all()

    def to_csv():
        sep = ";" if delimiter == ";" else ","
        yield sep.join(["Repair ID","Brand","Model","Status","Request Date"]) + "\n"
        for r in rows:
            status_val = r.status.value if hasattr(r.status, 'value') else str(r.status)
            fields = [
                r.id,
                r.phone_brand or '',
                r.phone_model or '',
                status_val,
                (r.request_date.isoformat() if hasattr(r.request_date, 'isoformat') else str(r.request_date)),
            ]
            def esc(v):
                text = str(v).replace('"', '""')
                needs_quote = (sep in text) or ("\n" in text)
                return f'"{text}"' if needs_quote else text
            yield sep.join(esc(f) for f in fields) + "\n"

    filename = f"repairs_{start_date or 'all'}_{end_date or 'all'}.csv"
    return StreamingResponse(to_csv(), media_type="text/csv", headers={
        "Content-Disposition": f"attachment; filename={filename}"
    })


@router.get("/products/csv")
def export_products_csv(
    delimiter: str = Query(",", regex="^[,;]$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Export all products with stock, total sold, and revenue as CSV."""
    # Aggregate sales by product
    sales_agg = {
        pid: (qty or 0, float(total or 0))
        for pid, qty, total in (
            db.query(
                Sale.product_id,
                func.coalesce(func.sum(Sale.quantity), 0).label("qty"),
                func.coalesce(func.sum(Sale.total_price), 0).label("revenue"),
            )
            .group_by(Sale.product_id)
            .all()
        )
    }

    products = db.query(
        Product.id,
        Product.name,
        Product.brand,
        Product.model,
        Product.price,
        Product.stock_quantity,
    )
    if not _is_admin(current_user):
        my_cust_id = _customer_id_for_user(db, current_user.get('id'))
        if my_cust_id:
            products = products.join(Sale, Sale.product_id == Product.id).filter(Sale.customer_id == my_cust_id)
    products = products.order_by(Product.name.asc()).all()

    def to_csv():
        sep = ";" if delimiter == ";" else ","
        yield sep.join(["Product ID","Name","Brand","Model","Price","Stock Qty","Total Sold","Total Revenue"]) + "\n"
        for pid, name, brand, model, price, stock in products:
            qty, revenue = sales_agg.get(pid, (0, 0.0))
            fields = [
                pid,
                name or "",
                brand or "",
                model or "",
                float(price or 0),
                int(stock or 0),
                int(qty or 0),
                float(revenue or 0.0),
            ]
            def esc(v):
                text = str(v).replace('"', '""')
                needs_quote = (sep in text) or ("\n" in text)
                return f'"{text}"' if needs_quote else text
            yield sep.join(esc(f) for f in fields) + "\n"

    filename = "products_all.csv"
    return StreamingResponse(to_csv(), media_type="text/csv", headers={
        "Content-Disposition": f"attachment; filename={filename}"
    })


@router.get("/users/csv")
def export_users_csv(
    delimiter: str = Query(",", regex="^[,;]$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Export users with role and status as CSV. Admin only."""
    if not _is_admin(current_user):
        # Empty CSV for non-admins
        def empty_csv():
            yield "User ID,Username,Email,Phone,Role,Active,Created At\n"
        return StreamingResponse(empty_csv(), media_type="text/csv", headers={
            "Content-Disposition": "attachment; filename=users_all.csv"
        })
    rows = (
        db.query(
            User.id,
            User.username,
            User.email,
            User.phone_number,
            Role.name.label("role"),
            User.active,
            User.created_at,
        )
        .join(Role, Role.id == User.role_id)
        .order_by(User.username.asc())
        .all()
    )

    def to_csv():
        sep = ";" if delimiter == ";" else ","
        yield sep.join(["User ID","Username","Email","Phone","Role","Active","Created At"]) + "\n"
        for (uid, username, email, phone, role, active, created_at) in rows:
            fields = [
                uid,
                username or "",
                email or "",
                phone or "",
                role or "",
                "Yes" if active else "No",
                (created_at.isoformat() if hasattr(created_at, 'isoformat') else str(created_at)),
            ]
            def esc(v):
                text = str(v).replace('"', '""')
                needs_quote = (sep in text) or ("\n" in text)
                return f'"{text}"' if needs_quote else text
            yield sep.join(esc(f) for f in fields) + "\n"

    filename = "users_all.csv"
    return StreamingResponse(to_csv(), media_type="text/csv", headers={
        "Content-Disposition": f"attachment; filename={filename}"
    })


@router.get("/summary/csv")
def export_summary_csv(
    start_date: Optional[str] = Query(None),
    end_date: Optional[str] = Query(None),
    delimiter: str = Query(",", regex="^[,;]$"),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """CSV version of the summary report as a single wide row with clear columns."""
    # Reuse the logic from JSON summary
    summary = get_summary_report(start_date, end_date, 5, db, current_user)

    def to_csv():
        sep = ";" if delimiter == ";" else ","
        # Columns
        headers = [
            "start_date","end_date",
            "users_total","users_active",
            "products_total","products_total_stock","products_low_stock_count",
            "sales_count","sales_total_amount",
            "repairs_count","repairs_pending","repairs_in_progress","repairs_completed","repairs_total_income",
            "income_total","income_sales","income_repair"
        ]
        yield sep.join(headers) + "\n"
        bd = summary.get('repairs', {}).get('status_breakdown') or {}
        row = [
            summary.get('range', {}).get('start_date') or (start_date or ''),
            summary.get('range', {}).get('end_date') or (end_date or ''),
            summary.get('users', {}).get('total', 0),
            summary.get('users', {}).get('active', 0),
            summary.get('products', {}).get('total', 0),
            summary.get('products', {}).get('total_stock_quantity', 0),
            summary.get('products', {}).get('low_stock_count', 0),
            summary.get('sales', {}).get('count', 0),
            summary.get('sales', {}).get('total_amount', 0),
            summary.get('repairs', {}).get('count', 0),
            bd.get('Pending', 0) or bd.get('PENDING', 0) or bd.get('pending', 0) or 0,
            bd.get('In Progress', 0) or bd.get('IN_PROGRESS', 0) or bd.get('in_progress', 0) or 0,
            bd.get('Completed', 0) or bd.get('COMPLETED', 0) or bd.get('completed', 0) or 0,
            summary.get('repairs', {}).get('total_repair_income', 0),
            summary.get('income', {}).get('total_income', 0),
            summary.get('income', {}).get('sales_income', 0),
            summary.get('income', {}).get('repair_income', 0),
        ]
        def esc(v: object) -> str:
            text = str(v).replace('"', '""')
            needs_quote = (sep in text) or ("\n" in text)
            return f'"{text}"' if needs_quote else text
        yield sep.join(esc(v) for v in row) + "\n"

    filename = f"summary_{start_date or 'all'}_{end_date or 'all'}.csv"
    return StreamingResponse(to_csv(), media_type="text/csv", headers={
        "Content-Disposition": f"attachment; filename={filename}"
    })


