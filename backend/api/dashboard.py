from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional, List
from datetime import datetime, timedelta
from decimal import Decimal

from constant.constant import get_db, get_current_user
from models.sales_and_inventory import Sale, Product
from models.accesscontol import User
from models.repair import RepairRequest, RepairStatus
from models.payment import Payment


router = APIRouter(prefix="/api/dashboard", tags=["Dashboard"])


@router.get("/cards/summary")
def get_cards_summary(
    days_active: int = Query(7, ge=1, le=60),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Return top-level dashboard cards: totals and today's numbers."""
    # Total sales (all-time)
    total_sales: Decimal = db.query(func.coalesce(func.sum(Sale.total_price), 0)).scalar() or Decimal("0")

    # Today's sales
    today = datetime.now().date()
    todays_sales: Decimal = (
        db.query(func.coalesce(func.sum(Sale.total_price), 0))
        .filter(func.date(Sale.sale_date) == today)
        .scalar()
        or Decimal("0")
    )

    # Total orders (sales count)
    total_orders: int = db.query(func.count(Sale.id)).scalar() or 0

    # Active users = users marked active
    active_users: int = db.query(func.count(User.id)).filter(User.active == True).scalar() or 0

    # Low stock count (<= threshold 5 by default for the card)
    low_stock_count: int = db.query(func.count(Product.id)).filter(Product.stock_quantity <= 5).scalar() or 0

    return {
        "total_sales": float(total_sales),
        "todays_sales": float(todays_sales),
        "total_orders": total_orders,
        "active_users": active_users,
        "low_stock_count": low_stock_count,
    }


@router.get("/sales/daily")
def get_sales_daily(
    days: int = Query(30, ge=1, le=365),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Daily sales totals for the last N days."""
    start_date = (datetime.now() - timedelta(days=days)).date()

    rows = (
        db.query(
            func.date(Sale.sale_date).label("day"),
            func.coalesce(func.sum(Sale.total_price), 0).label("total"),
        )
        .filter(func.date(Sale.sale_date) >= start_date)
        .group_by(func.date(Sale.sale_date))
        .order_by(func.date(Sale.sale_date))
        .all()
    )

    data = {str(r.day): float(r.total) for r in rows}

    # Fill missing days with 0
    result: List[dict] = []
    for i in range(days + 1):
        d = (start_date + timedelta(days=i)).isoformat()
        result.append({"date": d, "total": float(data.get(d, 0.0))})

    return result


@router.get("/sales/monthly")
def get_sales_monthly(
    year: int = Query(datetime.now().year),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Monthly sales totals for a given year."""
    rows = (
        db.query(
            func.extract("month", Sale.sale_date).label("month"),
            func.coalesce(func.sum(Sale.total_price), 0).label("total"),
        )
        .filter(func.extract("year", Sale.sale_date) == year)
        .group_by(func.extract("month", Sale.sale_date))
        .order_by(func.extract("month", Sale.sale_date))
        .all()
    )

    monthly = {int(m): float(t) for m, t in rows}
    return [{"month": m, "total": float(monthly.get(m, 0.0))} for m in range(1, 13)]


@router.get("/sales/top-products")
def get_top_products(
    days: int = Query(30, ge=1, le=365),
    limit: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Top selling products by quantity in the last N days."""
    start_date = datetime.now() - timedelta(days=days)
    rows = (
        db.query(
            Product.id,
            Product.name,
            func.coalesce(func.sum(Sale.quantity), 0).label("qty"),
        )
        .join(Sale, Sale.product_id == Product.id)
        .filter(Sale.sale_date >= start_date)
        .group_by(Product.id, Product.name)
        .order_by(func.coalesce(func.sum(Sale.quantity), 0).desc())
        .limit(limit)
        .all()
    )
    return [{"product_id": pid, "name": name, "quantity": int(qty)} for pid, name, qty in rows]


@router.get("/inventory/low-stock")
def get_low_stock_items(
    threshold: int = Query(5, ge=0),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Return products with stock less than or equal to threshold."""
    rows = (
        db.query(Product.id, Product.name, Product.brand, Product.model, Product.stock_quantity)
        .filter(Product.stock_quantity <= threshold)
        .order_by(Product.stock_quantity.asc())
        .limit(limit)
        .all()
    )
    items = [
        {
            "product_id": pid,
            "name": name,
            "brand": brand,
            "model": model,
            "stock_quantity": int(stock or 0),
        }
        for pid, name, brand, model, stock in rows
    ]
    return {"items": items, "count": len(items), "threshold": threshold, "limit": limit}


@router.get("/users/active-count")
def get_active_users_count(
    days: int = Query(7, ge=1, le=60),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Count of users marked as active."""
    count = db.query(func.count(User.id)).filter(User.active == True).scalar() or 0
    return {"active_users": count}


# ==================== REPAIR DASHBOARD ENDPOINTS ====================

@router.get("/repairs/summary")
def get_repairs_summary(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """High-level repair summary for dashboard cards."""
    today = datetime.now().date()
    month_start = datetime.now().replace(day=1)

    total_repairs = db.query(func.count(RepairRequest.id)).scalar() or 0
    today_repairs = db.query(func.count(RepairRequest.id)).filter(func.date(RepairRequest.request_date) == today).scalar() or 0
    month_repairs = db.query(func.count(RepairRequest.id)).filter(RepairRequest.request_date >= month_start).scalar() or 0

    pending = db.query(func.count(RepairRequest.id)).filter(RepairRequest.status == RepairStatus.PENDING).scalar() or 0
    in_progress = db.query(func.count(RepairRequest.id)).filter(RepairRequest.status == RepairStatus.IN_PROGRESS).scalar() or 0
    completed = db.query(func.count(RepairRequest.id)).filter(RepairRequest.status == RepairStatus.COMPLETED).scalar() or 0

    # Total repair payments (money collected for repairs)
    total_repair_payments: Decimal = (
        db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.repair_id.isnot(None)).scalar() or Decimal("0")
    )

    return {
        "total_repairs": total_repairs,
        "today_repairs": today_repairs,
        "month_repairs": month_repairs,
        "pending": pending,
        "in_progress": in_progress,
        "completed": completed,
        "total_repair_payments": float(total_repair_payments),
    }


@router.get("/repairs/status-breakdown")
def get_repairs_status_breakdown(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Breakdown of repairs by status."""
    rows = db.query(
        RepairRequest.status,
        func.count(RepairRequest.id)
    ).group_by(RepairRequest.status).all()

    return { (status.value if hasattr(status, 'value') else str(status)): count for status, count in rows }


@router.get("/repairs/recent")
def get_recent_repairs(
    limit: int = Query(5, ge=1, le=20),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Recent repair requests for list widgets."""
    rows = (
        db.query(
            RepairRequest.id,
            RepairRequest.phone_brand,
            RepairRequest.phone_model,
            RepairRequest.status,
            RepairRequest.request_date,
        )
        .order_by(RepairRequest.request_date.desc())
        .limit(limit)
        .all()
    )

    def status_value(s):
        return s.value if hasattr(s, 'value') else str(s)

    return [
        {
            "id": rid,
            "brand": brand,
            "model": model,
            "status": status_value(status),
            "request_date": (rd.isoformat() if hasattr(rd, 'isoformat') else str(rd)),
        }
        for rid, brand, model, status, rd in rows
    ]


