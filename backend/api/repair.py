from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func
from typing import List, Optional
from datetime import datetime
from decimal import Decimal
import uuid

from constant.constant import get_db, get_current_user
from models.repair import RepairRequest, RepairUpdate, RepairStatus
from models.accesscontol import Customer, User
from models.payment import Payment
from schemas.repair import (
    RepairRequestCreate, RepairRequestUpdate, RepairRequestResponse, RepairRequestSearch,
    RepairUpdateCreate, RepairUpdateResponse,
    PaginationParams, PaginatedResponse, RepairRequestWithUpdatesResponse,
    RepairPaymentCreate, RepairPaymentResponse
)

router = APIRouter(prefix="/api/repair", tags=["Repair Management"])

# ==================== REPAIR REQUEST ENDPOINTS ====================

@router.post("/requests", response_model=RepairRequestResponse, status_code=201)
def create_repair_request(
    repair_request: RepairRequestCreate, 
    db: Session = Depends(get_db), 
    current_user=Depends(get_current_user)
):
    """Create a new repair request.
    - Admins can create for any customer_id.
    - Non-admins: auto-attach to their own Customer (create if missing), ignoring provided customer_id.
    """
    is_admin = current_user.get("role_id") == 1 or str(current_user.get("role", "")).lower() == "admin"

    customer: Customer = None
    if is_admin and getattr(repair_request, 'customer_id', None):
        customer = db.query(Customer).filter(Customer.id == repair_request.customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
    else:
        # Resolve or create customer for this user
        customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
        if not customer:
            user = db.query(User).filter(User.id == current_user["id"]).first()
            if not user:
                raise HTTPException(status_code=404, detail="User not found for customer creation")
            customer = Customer(
                user_id=user.id,
                name=user.username,
                email=user.email,
                phone=user.phone_number,
                address="",
                active=True
            )
            db.add(customer)
            db.commit()
            db.refresh(customer)

    # Build record, forcing customer_id to resolved customer
    payload = repair_request.dict()
    payload["customer_id"] = customer.id
    db_repair_request = RepairRequest(**payload)
    db_repair_request.created_by = current_user.get("id")
    db.add(db_repair_request)
    db.commit()
    db.refresh(db_repair_request)
    return RepairRequestResponse.from_orm(db_repair_request)

@router.get("/requests", response_model=PaginatedResponse)
def list_repair_requests(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    customer_id: Optional[int] = Query(None),
    status: Optional[RepairStatus] = Query(None),
    phone_brand: Optional[str] = Query(None),
    phone_model: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    min_cost: Optional[Decimal] = Query(None),
    max_cost: Optional[Decimal] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """List repair requests with search and pagination"""
    query = db.query(RepairRequest)
    
    # Apply search filters
    if customer_id is not None and customer_id != '':
        query = query.filter(RepairRequest.customer_id == customer_id)
    if status is not None and status != '':
        if isinstance(status, str):
            status_map = {
                "Pending": RepairStatus.PENDING,
                "In Progress": RepairStatus.IN_PROGRESS,
                "Completed": RepairStatus.COMPLETED
            }
            status_enum = status_map.get(status)
            if status_enum:
                query = query.filter(RepairRequest.status == status_enum)
        else:
            query = query.filter(RepairRequest.status == status)
    if phone_brand is not None and phone_brand != '':
        query = query.filter(RepairRequest.phone_brand.ilike(f"%{phone_brand}%"))
    if phone_model is not None and phone_model != '':
        query = query.filter(RepairRequest.phone_model.ilike(f"%{phone_model}%"))
    if start_date:
        query = query.filter(RepairRequest.request_date >= start_date)
    if end_date:
        query = query.filter(RepairRequest.request_date <= end_date)
    if min_cost is not None:
        query = query.filter(RepairRequest.estimated_cost >= min_cost)
    if max_cost is not None:
        query = query.filter(RepairRequest.estimated_cost <= max_cost)
    
    # Get total count
    total = query.count()
    
    # Apply pagination
    offset = (page - 1) * size
    repair_requests = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size
    
    # Convert SQLAlchemy models to Pydantic models and add customer info
    repair_responses = []
    for repair in repair_requests:
        repair_dict = RepairRequestResponse.from_orm(repair).dict()
        if repair.customer:
            repair_dict["customer_name"] = repair.customer.name
            repair_dict["customer_email"] = repair.customer.email
            repair_dict["customer_address"] = repair.customer.address
        repair_responses.append(RepairRequestResponse(**repair_dict))
    
    return PaginatedResponse(
        items=repair_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/my-requests", response_model=PaginatedResponse)
def list_my_repair_requests(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    status: Optional[RepairStatus] = Query(None),
    phone_brand: Optional[str] = Query(None),
    phone_model: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """List repair requests for the current customer user"""
    customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found")
    
    query = db.query(RepairRequest).filter(RepairRequest.customer_id == customer.id)
    
    # Apply search filters
    if status is not None and status != '':
        # Convert string to enum for filtering
        if isinstance(status, str):
            status_map = {
                "Pending": RepairStatus.PENDING,
                "In Progress": RepairStatus.IN_PROGRESS,
                "Completed": RepairStatus.COMPLETED
            }
            status_enum = status_map.get(status)
            if status_enum:
                query = query.filter(RepairRequest.status == status_enum)
        else:
            query = query.filter(RepairRequest.status == status)
    if phone_brand is not None and phone_brand != '':
        query = query.filter(RepairRequest.phone_brand.ilike(f"%{phone_brand}%"))
    if phone_model is not None and phone_model != '':
        query = query.filter(RepairRequest.phone_model.ilike(f"%{phone_model}%"))
    if start_date:
        query = query.filter(RepairRequest.request_date >= start_date)
    if end_date:
        query = query.filter(RepairRequest.request_date <= end_date)
    
    # Get total count
    total = query.count()
    offset = (page - 1) * size
    repair_requests = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size

    # Add customer info to each response
    repair_responses = []
    for repair in repair_requests:
        repair_dict = RepairRequestResponse.from_orm(repair).dict()
        if repair.customer:
            repair_dict["customer_name"] = repair.customer.name
            repair_dict["customer_email"] = repair.customer.email
            repair_dict["customer_address"] = repair.customer.address
        repair_responses.append(RepairRequestResponse(**repair_dict))
    
    return PaginatedResponse(
        items=repair_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/requests/{repair_id}", response_model=RepairRequestWithUpdatesResponse)
def get_repair_request(repair_id: int, db: Session = Depends(get_db)):
    """Get a specific repair request with updates"""
    repair_request = db.query(RepairRequest).filter(RepairRequest.id == repair_id).first()
    if not repair_request:
        raise HTTPException(status_code=404, detail="Repair request not found")
    return RepairRequestWithUpdatesResponse.from_orm(repair_request)

@router.put("/requests/{repair_id}", response_model=RepairRequestResponse)
def update_repair_request(
    repair_id: int, 
    repair_update: RepairRequestUpdate, 
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Update a repair request"""
    db_repair_request = db.query(RepairRequest).filter(RepairRequest.id == repair_id).first()
    if not db_repair_request:
        raise HTTPException(status_code=404, detail="Repair request not found")
    
    update_data = repair_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_repair_request, field, value)
    
    db_repair_request.updated_by = current_user.get("id")
    db.commit()
    db.refresh(db_repair_request)
    return RepairRequestResponse.from_orm(db_repair_request)

@router.delete("/requests/{repair_id}", status_code=204)
def delete_repair_request(
    repair_id: int, 
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Delete a repair request"""
    db_repair_request = db.query(RepairRequest).filter(RepairRequest.id == repair_id).first()
    if not db_repair_request:
        raise HTTPException(status_code=404, detail="Repair request not found")
    
    # Check if repair has associated payments
    payments_count = db.query(Payment).filter(Payment.repair_id == repair_id).count()
    if payments_count > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot delete repair request with {payments_count} associated payments"
        )
    
    db.delete(db_repair_request)
    db.commit()
    return None

# ==================== REPAIR UPDATE ENDPOINTS ====================

@router.post("/updates", response_model=RepairUpdateResponse, status_code=201)
def create_repair_update(
    repair_update: RepairUpdateCreate, 
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Create a new repair update"""
    # Validate repair request exists
    repair_request = db.query(RepairRequest).filter(RepairRequest.id == repair_update.repair_id).first()
    if not repair_request:
        raise HTTPException(status_code=404, detail="Repair request not found")
    
    # Create the update - convert string status to enum
    update_data = repair_update.dict()
    if isinstance(update_data['status'], str):
        status_map = {
            "Pending": RepairStatus.PENDING,
            "In Progress": RepairStatus.IN_PROGRESS,
            "Completed": RepairStatus.COMPLETED
        }
        update_data['status'] = status_map.get(update_data['status'], RepairStatus.PENDING)
    
    db_repair_update = RepairUpdate(**update_data)
    db_repair_update.created_by = current_user.get("id")
    db.add(db_repair_update)
    
    # Update the repair request status - convert string to enum
    if isinstance(repair_update.status, str):
        # Map string values to enum
        status_map = {
            "Pending": RepairStatus.PENDING,
            "In Progress": RepairStatus.IN_PROGRESS,
            "Completed": RepairStatus.COMPLETED
        }
        repair_request.status = status_map.get(repair_update.status, RepairStatus.PENDING)
    else:
        repair_request.status = repair_update.status
    repair_request.updated_by = current_user.get("id")
    
    db.commit()
    db.refresh(db_repair_update)
    return RepairUpdateResponse.from_orm(db_repair_update)

@router.get("/requests/{repair_id}/updates", response_model=List[RepairUpdateResponse])
def get_repair_updates(repair_id: int, db: Session = Depends(get_db)):
    """Get all updates for a specific repair request"""
    repair_request = db.query(RepairRequest).filter(RepairRequest.id == repair_id).first()
    if not repair_request:
        raise HTTPException(status_code=404, detail="Repair request not found")
    
    updates = db.query(RepairUpdate).filter(RepairUpdate.repair_id == repair_id).order_by(RepairUpdate.updated_at.desc()).all()
    return [RepairUpdateResponse.from_orm(update) for update in updates]

# ==================== REPAIR PAYMENT ENDPOINTS ====================

@router.post("/payments", response_model=RepairPaymentResponse, status_code=201)
def create_repair_payment(
    payment: RepairPaymentCreate, 
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Create a payment for a repair request"""
    # Validate customer exists
    customer = db.query(Customer).filter(Customer.id == payment.customer_id).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer not found")
    
    # Validate repair request exists
    repair_request = db.query(RepairRequest).filter(RepairRequest.id == payment.repair_id).first()
    if not repair_request:
        raise HTTPException(status_code=404, detail="Repair request not found")
    
    # Generate unique invoice number
    invoice_number = f"REP-{uuid.uuid4().hex[:8].upper()}"
    
    # Create payment record
    db_payment = Payment(
        customer_id=payment.customer_id,
        repair_id=payment.repair_id,
        amount=payment.amount,
        payment_method=payment.payment_method,
        invoice_number=invoice_number
    )
    
    db.add(db_payment)
    db.commit()
    db.refresh(db_payment)
    return RepairPaymentResponse.from_orm(db_payment)

@router.get("/payments", response_model=PaginatedResponse)
def list_repair_payments(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    customer_id: Optional[int] = Query(None),
    repair_id: Optional[int] = Query(None),
    payment_method: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """List repair payments with filters"""
    query = db.query(Payment).filter(Payment.repair_id.isnot(None))
    
    if customer_id is not None and customer_id != '':
        query = query.filter(Payment.customer_id == customer_id)
    if repair_id is not None and repair_id != '':
        query = query.filter(Payment.repair_id == repair_id)
    if payment_method is not None and payment_method != '':
        query = query.filter(Payment.payment_method == payment_method)
    if start_date:
        query = query.filter(Payment.paid_at >= start_date)
    if end_date:
        query = query.filter(Payment.paid_at <= end_date)
    
    total = query.count()
    offset = (page - 1) * size
    payments = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size
    
    payment_responses = [RepairPaymentResponse.from_orm(payment) for payment in payments]
    return PaginatedResponse(
        items=payment_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

# ==================== ANALYTICS ENDPOINTS ====================

@router.get("/analytics/summary")
def get_repair_summary(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    db: Session = Depends(get_db)
):
    """Get repair analytics summary"""
    query = db.query(RepairRequest)
    
    if start_date:
        query = query.filter(RepairRequest.request_date >= start_date)
    if end_date:
        query = query.filter(RepairRequest.request_date <= end_date)
    
    total_repairs = query.count()
    
    # Status breakdown
    status_counts = db.query(
        RepairRequest.status,
        func.count(RepairRequest.id).label('count')
    ).group_by(RepairRequest.status)
    
    if start_date:
        status_counts = status_counts.filter(RepairRequest.request_date >= start_date)
    if end_date:
        status_counts = status_counts.filter(RepairRequest.request_date <= end_date)
    
    status_breakdown = {status: count for status, count in status_counts.all()}
    
    # Total estimated cost
    cost_query = query.with_entities(func.sum(RepairRequest.estimated_cost))
    total_estimated_cost = cost_query.scalar() or Decimal('0')
    
    # Total payments
    payment_query = db.query(func.sum(Payment.amount)).filter(Payment.repair_id.isnot(None))
    if start_date:
        payment_query = payment_query.filter(Payment.paid_at >= start_date)
    if end_date:
        payment_query = payment_query.filter(Payment.paid_at <= end_date)
    
    total_payments = payment_query.scalar() or Decimal('0')
    
    return {
        "total_repairs": total_repairs,
        "status_breakdown": status_breakdown,
        "total_estimated_cost": float(total_estimated_cost),
        "total_payments": float(total_payments),
        "pending_amount": float(total_estimated_cost - total_payments)
    }

@router.get("/analytics/top-brands")
def get_top_repair_brands(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db)
):
    """Get top repair brands by frequency"""
    brand_counts = db.query(
        RepairRequest.phone_brand,
        func.count(RepairRequest.id).label('count')
    ).group_by(RepairRequest.phone_brand)\
     .order_by(func.count(RepairRequest.id).desc())\
     .limit(limit)\
     .all()
    
    return [
        {"brand": brand, "count": count}
        for brand, count in brand_counts
    ]

@router.get("/analytics/monthly-trends")
def get_monthly_repair_trends(
    year: int = Query(2024),
    db: Session = Depends(get_db)
):
    """Get monthly repair trends for a specific year"""
    monthly_counts = db.query(
        func.extract('month', RepairRequest.request_date).label('month'),
        func.count(RepairRequest.id).label('count')
    ).filter(
        func.extract('year', RepairRequest.request_date) == year
    ).group_by(
        func.extract('month', RepairRequest.request_date)
    ).order_by(
        func.extract('month', RepairRequest.request_date)
    ).all()
    
    # Create a complete year with 0 for missing months
    monthly_data = {month: 0 for month in range(1, 13)}
    for month, count in monthly_counts:
        monthly_data[int(month)] = count
    
    return [
        {"month": month, "count": count}
        for month, count in monthly_data.items()
    ]

@router.get("/analytics/dashboard/overview")
def get_repair_dashboard_overview(db: Session = Depends(get_db)):
    """Get comprehensive repair dashboard overview"""
    # Today's repairs
    today = datetime.now().date()
    today_repairs = db.query(RepairRequest).filter(
        func.date(RepairRequest.request_date) == today
    ).count()
    
    # This month's repairs
    current_month = datetime.now().replace(day=1)
    month_repairs = db.query(RepairRequest).filter(
        RepairRequest.request_date >= current_month
    ).count()
    
    # Status breakdown
    status_counts = db.query(
        RepairRequest.status,
        func.count(RepairRequest.id).label('count')
    ).group_by(RepairRequest.status).all()
    
    status_breakdown = {status.value: count for status, count in status_counts}
    
    # Total estimated cost
    total_estimated_cost = db.query(func.sum(RepairRequest.estimated_cost)).scalar() or Decimal('0')
    
    # Total payments
    total_payments = db.query(func.sum(Payment.amount)).filter(Payment.repair_id.isnot(None)).scalar() or Decimal('0')
    
    # Pending repairs
    pending_repairs = db.query(RepairRequest).filter(RepairRequest.status == RepairStatus.PENDING).count()
    
    # In progress repairs
    in_progress_repairs = db.query(RepairRequest).filter(RepairRequest.status == RepairStatus.IN_PROGRESS).count()
    
    # Completed repairs
    completed_repairs = db.query(RepairRequest).filter(RepairRequest.status == RepairStatus.COMPLETED).count()
    
    return {
        "today_repairs": today_repairs,
        "month_repairs": month_repairs,
        "status_breakdown": status_breakdown,
        "total_estimated_cost": float(total_estimated_cost),
        "total_payments": float(total_payments),
        "pending_amount": float(total_estimated_cost - total_payments),
        "pending_repairs": pending_repairs,
        "in_progress_repairs": in_progress_repairs,
        "completed_repairs": completed_repairs
    }
