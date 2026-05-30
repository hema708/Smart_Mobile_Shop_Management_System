from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session
from sqlalchemy import and_, or_, func
from typing import List, Optional
from datetime import datetime
from decimal import Decimal

from constant.constant import get_db
from models.sales_and_inventory import Product, Sale
from models.accesscontol import Customer, User
from models.payment import Payment
from schemas.sales_and_inventory import (
    ProductCreate, ProductUpdate, ProductResponse, ProductSearch,
    SaleCreate, SaleUpdate, SaleResponse, SaleSearch,
    PaginationParams, PaginatedResponse, PaymentCreate, PaymentResponse
)
from constant.constant import get_current_user
import uuid

router = APIRouter(prefix="/api/sales-inventory", tags=["Sales & Inventory"])

# ==================== CUSTOMER ENDPOINTS ====================

@router.get("/customers")
def get_customers(db: Session = Depends(get_db)):
    """Get all customers for dropdown selection"""
    customers = db.query(Customer).all()
    return [
        {
            "id": customer.id,
            "name": customer.name,
            "email": customer.email,
            "phone": customer.phone,
            "address": customer.address,
            "user_id": customer.user_id
        }
        for customer in customers
    ]

# ==================== PRODUCT ENDPOINTS ====================

@router.post("/products", response_model=ProductResponse, status_code=201)
def create_product(product: ProductCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Create a new product"""
    db_product = Product(**product.dict())
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return ProductResponse.from_orm(db_product)

@router.get("/products", response_model=PaginatedResponse)
def list_products(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    search: Optional[str] = Query(None),
    name: Optional[str] = Query(None),
    brand: Optional[str] = Query(None),
    model: Optional[str] = Query(None),
    min_price: Optional[Decimal] = Query(None),
    max_price: Optional[Decimal] = Query(None),
    min_stock: Optional[int] = Query(None),
    max_stock: Optional[int] = Query(None),
    db: Session = Depends(get_db)
):
    """List products with search and pagination"""
    query = db.query(Product)
    
    # Apply search filters
    if search:
        search_filter = or_(
            Product.name.ilike(f"%{search}%"),
            Product.brand.ilike(f"%{search}%"),
            Product.model.ilike(f"%{search}%"),
            Product.description.ilike(f"%{search}%")
        )
        query = query.filter(search_filter)
    
    if name:
        query = query.filter(Product.name.ilike(f"%{name}%"))
    if brand:
        query = query.filter(Product.brand.ilike(f"%{brand}%"))
    if model:
        query = query.filter(Product.model.ilike(f"%{model}%"))
    if min_price is not None:
        query = query.filter(Product.price >= min_price)
    if max_price is not None:
        query = query.filter(Product.price <= max_price)
    if min_stock is not None:
        query = query.filter(Product.stock_quantity >= min_stock)
    if max_stock is not None:
        query = query.filter(Product.stock_quantity <= max_stock)
    
    # Get total count
    total = query.count()
    
    # Apply pagination
    offset = (page - 1) * size
    products = query.offset(offset).limit(size).all()
    
    pages = (total + size - 1) // size
    
    # Convert SQLAlchemy models to Pydantic models
    product_responses = [ProductResponse.from_orm(product) for product in products]
    
    return PaginatedResponse(
        items=product_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/products/{product_id}", response_model=ProductResponse)
def get_product(product_id: int, db: Session = Depends(get_db)):
    """Get a specific product by ID"""
    product = db.query(Product).filter(Product.id == product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return ProductResponse.from_orm(product)

@router.put("/products/{product_id}", response_model=ProductResponse)
def update_product(product_id: int, product_update: ProductUpdate, db: Session = Depends(get_db),current_user=Depends(get_current_user)):
    """Update a product"""
    db_product = db.query(Product).filter(Product.id == product_id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    update_data = product_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_product, field, value)
    
    db.commit()
    db.refresh(db_product)
    return ProductResponse.from_orm(db_product)

@router.delete("/products/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_db),current_user=Depends(get_current_user)):
    """Delete a product"""
    db_product = db.query(Product).filter(Product.id == product_id).first()
    if not db_product:
        raise HTTPException(status_code=404, detail="Product not found")
    
    # Check if product has associated sales
    sales_count = db.query(Sale).filter(Sale.product_id == product_id).count()
    if sales_count > 0:
        raise HTTPException(
            status_code=400, 
            detail=f"Cannot delete product with {sales_count} associated sales"
        )
    
    db.delete(db_product)
    db.commit()
    return None

# ==================== PAYMENT ENDPOINTS ====================

@router.get("/payments", response_model=PaginatedResponse)
def list_payments(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    customer_id: Optional[int] = Query(None),
    sale_id: Optional[int] = Query(None),
    repair_id: Optional[int] = Query(None),
    payment_method: Optional[str] = Query(None),
    payment_type: Optional[str] = Query(None),  # 'sales' or 'repair'
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    query = db.query(Payment)
    
    # Apply filters
    if customer_id is not None and customer_id != '':
        query = query.filter(Payment.customer_id == customer_id)
    if sale_id is not None and sale_id != '':
        query = query.filter(Payment.sale_id == sale_id)
    if repair_id is not None and repair_id != '':
        query = query.filter(Payment.repair_id == repair_id)
    if payment_method is not None and payment_method != '':
        query = query.filter(Payment.payment_method == payment_method)
    if payment_type == 'sales':
        query = query.filter(Payment.sale_id.isnot(None))
    elif payment_type == 'repair':
        query = query.filter(Payment.repair_id.isnot(None))
    if start_date:
        query = query.filter(Payment.paid_at >= start_date)
    if end_date:
        query = query.filter(Payment.paid_at <= end_date)
    
    total = query.count()
    offset = (page - 1) * size
    payments = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size
    
    # Convert to response models with additional info
    payment_responses = []
    for payment in payments:
        payment_dict = PaymentResponse.from_orm(payment).dict()
        
        # Add customer display fields
        if payment.customer:
            payment_dict["customer_name"] = payment.customer.name
            payment_dict["customer_email"] = payment.customer.email
            payment_dict["customer_address"] = payment.customer.address
        
        # Determine payment type and reference info
        if payment.sale_id:
            payment_dict['payment_type'] = 'sales'
            if payment.sale and payment.sale.product:
                payment_dict['reference_info'] = f"{payment.sale.product.name} (Qty: {payment.sale.quantity})"
            else:
                payment_dict['reference_info'] = f"Sale #{payment.sale_id}"
        elif payment.repair_id:
            payment_dict['payment_type'] = 'repair'
            if payment.repair:
                payment_dict['reference_info'] = f"{payment.repair.phone_brand} {payment.repair.phone_model}"
            else:
                payment_dict['reference_info'] = f"Repair #{payment.repair_id}"
        
        payment_responses.append(PaymentResponse(**payment_dict))
    
    return PaginatedResponse(
        items=payment_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/my-payments", response_model=PaginatedResponse)
def list_my_payments(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    payment_method: Optional[str] = Query(None),
    payment_type: Optional[str] = Query(None),  # 'sales' or 'repair'
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """List payments for the current customer user"""
    # Find the customer record for the current user
    customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found")
    
    query = db.query(Payment).filter(Payment.customer_id == customer.id)
    
    # Apply filters
    if payment_method:
        query = query.filter(Payment.payment_method == payment_method)
    if payment_type:
        if payment_type == 'sales':
            query = query.filter(Payment.sale_id.isnot(None))
        elif payment_type == 'repair':
            query = query.filter(Payment.repair_id.isnot(None))
    if start_date:
        query = query.filter(Payment.paid_at >= start_date)
    if end_date:
        query = query.filter(Payment.paid_at <= end_date)
    
    # Get total count
    total = query.count()
    
    # Apply pagination
    offset = (page - 1) * size
    payments = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size
    
    # Convert to response models with additional info
    payment_responses = []
    for payment in payments:
        payment_dict = PaymentResponse.from_orm(payment).dict()
        
        # Add customer display fields
        if payment.customer:
            payment_dict["customer_name"] = payment.customer.name
            payment_dict["customer_email"] = payment.customer.email
            payment_dict["customer_address"] = payment.customer.address
        
        # Determine payment type and reference info
        if payment.sale_id:
            payment_dict['payment_type'] = 'sales'
            if payment.sale and payment.sale.product:
                payment_dict['reference_info'] = f"{payment.sale.product.name} (Qty: {payment.sale.quantity})"
            else:
                payment_dict['reference_info'] = f"Sale #{payment.sale_id}"
        elif payment.repair_id:
            payment_dict['payment_type'] = 'repair'
            if payment.repair:
                payment_dict['reference_info'] = f"{payment.repair.phone_brand} {payment.repair.phone_model}"
            else:
                payment_dict['reference_info'] = f"Repair #{payment.repair_id}"
        
        payment_responses.append(PaymentResponse(**payment_dict))
    return PaginatedResponse(
        items=payment_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/my-sales", response_model=PaginatedResponse)
def list_my_sales(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    product_id: Optional[int] = Query(None),
    status: Optional[str] = Query("delivered,cancelled"),  # Only show delivered and cancelled by default
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    min_total: Optional[Decimal] = Query(None),
    max_total: Optional[Decimal] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Get sales for the current customer"""
    # Get customer profile for current user
    customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found")
    
    query = db.query(Sale).filter(Sale.customer_id == customer.id)
    
    # Apply filters
    if product_id is not None and product_id != '':
        query = query.filter(Sale.product_id == product_id)
    if status:
        # Handle comma-separated status values
        status_list = [s.strip() for s in status.split(',')]
        query = query.filter(Sale.status.in_(status_list))
    if start_date:
        query = query.filter(Sale.sale_date >= start_date)
    if end_date:
        query = query.filter(Sale.sale_date <= end_date)
    if min_total is not None:
        query = query.filter(Sale.total_price >= min_total)
    if max_total is not None:
        query = query.filter(Sale.total_price <= max_total)
    
    total = query.count()
    offset = (page - 1) * size
    sales = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size
    
    # Convert to response models
    sale_responses = [SaleResponse.from_orm(sale) for sale in sales]
    
    return PaginatedResponse(
        items=sale_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/my-orders", response_model=PaginatedResponse)
def list_my_orders(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    product_id: Optional[int] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    min_total: Optional[Decimal] = Query(None),
    max_total: Optional[Decimal] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Get pending orders for the current customer"""
    # Get customer profile for current user
    customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        raise HTTPException(status_code=404, detail="Customer profile not found")
    
    query = db.query(Sale).filter(Sale.customer_id == customer.id, Sale.status == "pending")
    
    # Apply filters
    if product_id is not None and product_id != '':
        query = query.filter(Sale.product_id == product_id)
    if start_date:
        query = query.filter(Sale.sale_date >= start_date)
    if end_date:
        query = query.filter(Sale.sale_date <= end_date)
    if min_total is not None:
        query = query.filter(Sale.total_price >= min_total)
    if max_total is not None:
        query = query.filter(Sale.total_price <= max_total)
    
    total = query.count()
    offset = (page - 1) * size
    sales = query.offset(offset).limit(size).all()
    pages = (total + size - 1) // size
    
    # Convert to response models
    sale_responses = [SaleResponse.from_orm(sale) for sale in sales]
    
    return PaginatedResponse(
        items=sale_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/orders", response_model=PaginatedResponse)
def list_orders(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    customer_id: Optional[int] = Query(None),
    product_id: Optional[int] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    min_total: Optional[Decimal] = Query(None),
    max_total: Optional[Decimal] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """List pending orders for admin management"""
    query = db.query(Sale).filter(Sale.status == "pending")
    
    # Apply filters
    if customer_id:
        query = query.filter(Sale.customer_id == customer_id)
    if product_id:
        query = query.filter(Sale.product_id == product_id)
    if start_date:
        query = query.filter(Sale.sale_date >= start_date)
    if end_date:
        query = query.filter(Sale.sale_date <= end_date)
    if min_total is not None:
        query = query.filter(Sale.total_price >= min_total)
    if max_total is not None:
        query = query.filter(Sale.total_price <= max_total)
    
    # Get total count
    total = query.count()
    
    # Apply pagination
    offset = (page - 1) * size
    sales = query.offset(offset).limit(size).all()
    
    pages = (total + size - 1) // size
    
    # Convert SQLAlchemy models to Pydantic models
    sale_responses = [SaleResponse.from_orm(sale) for sale in sales]
    
    return PaginatedResponse(
        items=sale_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.post("/payments", response_model=PaymentResponse, status_code=201)
def create_payment(
    payment: PaymentCreate, 
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """Create a payment record"""
    # Resolve or create customer for current user if not provided or not found
    customer = None
    if payment.customer_id:
        customer = db.query(Customer).filter(Customer.id == payment.customer_id).first()
    if not customer:
        customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        # Auto-create a minimal customer profile from user data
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
    
    # Validate sale exists if sale_id is provided
    if payment.sale_id:
        sale = db.query(Sale).filter(Sale.id == payment.sale_id).first()
        if not sale:
            raise HTTPException(status_code=404, detail="Sale not found")
        # Ensure ownership
        if sale.customer_id != customer.id:
            raise HTTPException(status_code=403, detail="Payment does not match your sale")
    
    # Generate unique invoice number
    invoice_number = f"SAL-{uuid.uuid4().hex[:8].upper()}"
    
    # Create payment record
    db_payment = Payment(
        customer_id=customer.id,
        sale_id=payment.sale_id,
        repair_id=payment.repair_id,
        amount=payment.amount,
        payment_method=payment.payment_method,
        invoice_number=invoice_number
    )
    
    db.add(db_payment)
    db.commit()
    db.refresh(db_payment)
    return PaymentResponse.from_orm(db_payment)

# ==================== SALE ENDPOINTS ====================

@router.post("/sales", response_model=SaleResponse, status_code=201)
def create_sale(sale: SaleCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Create a new sale and payment record"""
    # Resolve or create customer for current user if not provided or missing
    customer = None
    if getattr(sale, 'customer_id', None):
        customer = db.query(Customer).filter(Customer.id == sale.customer_id).first()
    if not customer:
        customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        # Auto-create from user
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
    # Ensure sale is assigned to resolved customer
    sale.customer_id = customer.id
    # Validate product exists and has sufficient stock
    product = db.query(Product).filter(Product.id == sale.product_id).first()
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    if product.stock_quantity < sale.quantity:
        raise HTTPException(
            status_code=400, 
            detail=f"Insufficient stock. Available: {product.stock_quantity}, Requested: {sale.quantity}"
        )
    # Create sale
    db_sale = Sale(**sale.dict())
    db.add(db_sale)
    # Update product stock
    product.stock_quantity -= sale.quantity
    db.commit()
    db.refresh(db_sale)
    # Create payment record (default to cash on delivery, can be updated later)
    invoice_number = f"INV-{uuid.uuid4().hex[:10].upper()}"
    payment = Payment(
        customer_id=sale.customer_id,
        sale_id=db_sale.id,
        amount=db_sale.total_price,
        payment_method='cash',
        invoice_number=invoice_number
    )
    db.add(payment)
    db.commit()
    return SaleResponse.from_orm(db_sale)

@router.get("/sales", response_model=PaginatedResponse)
def list_sales(
    page: int = Query(1, ge=1),
    size: int = Query(10, ge=1, le=100),
    customer_id: Optional[int] = Query(None),
    product_id: Optional[int] = Query(None),
    status: Optional[str] = Query(None),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    min_total: Optional[Decimal] = Query(None),
    max_total: Optional[Decimal] = Query(None),
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user)
):
    """List sales with search and pagination"""
    query = db.query(Sale)
    
    # Default to only show delivered and cancelled sales (not pending orders)
    if not status:
        query = query.filter(Sale.status.in_(["delivered", "cancelled"]))
    
    # Apply filters
    if customer_id:
        query = query.filter(Sale.customer_id == customer_id)
    if product_id:
        query = query.filter(Sale.product_id == product_id)
    if status:
        query = query.filter(Sale.status == status)
    if start_date:
        query = query.filter(Sale.sale_date >= start_date)
    if end_date:
        query = query.filter(Sale.sale_date <= end_date)
    if min_total is not None:
        query = query.filter(Sale.total_price >= min_total)
    if max_total is not None:
        query = query.filter(Sale.total_price <= max_total)
    
    # Get total count
    total = query.count()
    
    # Apply pagination
    offset = (page - 1) * size
    sales = query.offset(offset).limit(size).all()
    
    pages = (total + size - 1) // size
    
    # Convert SQLAlchemy models to Pydantic models
    sale_responses = [SaleResponse.from_orm(sale) for sale in sales]
    
    return PaginatedResponse(
        items=sale_responses,
        total=total,
        page=page,
        size=size,
        pages=pages
    )

@router.get("/sales/{sale_id}", response_model=SaleResponse)
def get_sale(sale_id: int, db: Session = Depends(get_db),current_user=Depends(get_current_user)):
    """Get a specific sale by ID"""
    sale = db.query(Sale).filter(Sale.id == sale_id).first()
    if not sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    return SaleResponse.from_orm(sale)

@router.put("/sales/{sale_id}", response_model=SaleResponse)
def update_sale(sale_id: int, sale_update: SaleUpdate, db: Session = Depends(get_db),current_user=Depends(get_current_user)):
    """Update a sale"""
    db_sale = db.query(Sale).filter(Sale.id == sale_id).first()
    if not db_sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    
    # Validate customer if being updated
    if sale_update.customer_id is not None:
        customer = db.query(Customer).filter(Customer.id == sale_update.customer_id).first()
        if not customer:
            raise HTTPException(status_code=404, detail="Customer not found")
    
    # Handle status changes - restore stock if cancelled
    if sale_update.status is not None:
        if sale_update.status == "cancelled" and db_sale.status != "cancelled":
            # Restore stock when order is cancelled
            product = db.query(Product).filter(Product.id == db_sale.product_id).first()
            if product:
                product.stock_quantity += db_sale.quantity
        elif db_sale.status == "cancelled" and sale_update.status != "cancelled":
            # Reduce stock when order is uncancelled (moved back to pending/delivered)
            product = db.query(Product).filter(Product.id == db_sale.product_id).first()
            if product:
                if product.stock_quantity < db_sale.quantity:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Insufficient stock to uncancel order. Available: {product.stock_quantity}, Needed: {db_sale.quantity}"
                    )
                product.stock_quantity -= db_sale.quantity

    # Handle product and quantity changes
    if sale_update.product_id is not None or sale_update.quantity is not None:
        new_product_id = sale_update.product_id or db_sale.product_id
        new_quantity = sale_update.quantity or db_sale.quantity
        
        # Validate new product exists
        product = db.query(Product).filter(Product.id == new_product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="Product not found")
        
        # Calculate stock adjustment
        old_quantity = db_sale.quantity
        stock_adjustment = new_quantity - old_quantity
        
        # Check if we have enough stock for the adjustment
        if stock_adjustment > 0 and product.stock_quantity < stock_adjustment:
            raise HTTPException(
                status_code=400,
                detail=f"Insufficient stock for adjustment. Available: {product.stock_quantity}, Needed: {stock_adjustment}"
            )
        
        # Update stock
        product.stock_quantity -= stock_adjustment
    
    update_data = sale_update.dict(exclude_unset=True)
    for field, value in update_data.items():
        setattr(db_sale, field, value)
    
    db.commit()
    db.refresh(db_sale)
    return SaleResponse.from_orm(db_sale)

@router.delete("/sales/{sale_id}", status_code=204)
def delete_sale(sale_id: int, db: Session = Depends(get_db),current_user=Depends(get_current_user)):
    """Delete a sale and restore stock"""
    db_sale = db.query(Sale).filter(Sale.id == sale_id).first()
    if not db_sale:
        raise HTTPException(status_code=404, detail="Sale not found")
    
    # Restore product stock
    product = db.query(Product).filter(Product.id == db_sale.product_id).first()
    if product:
        product.stock_quantity += db_sale.quantity
    
    db.delete(db_sale)
    db.commit()
    return None

# ==================== ANALYTICS ENDPOINTS ====================

@router.get("/analytics/products/low-stock")
def get_low_stock_products(
    threshold: int = Query(10, ge=0),
    db: Session = Depends(get_db)
):
    """Get products with low stock"""
    products = db.query(Product).filter(Product.stock_quantity <= threshold).all()
    return {
        "threshold": threshold,
        "count": len(products),
        "products": products
    }

@router.get("/analytics/sales/summary")
def get_sales_summary(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    db: Session = Depends(get_db)
):
    """Get sales summary statistics"""
    query = db.query(Sale)
    
    if start_date:
        query = query.filter(Sale.sale_date >= start_date)
    if end_date:
        query = query.filter(Sale.sale_date <= end_date)
    
    total_sales = query.count()
    total_revenue = query.with_entities(func.sum(Sale.total_price)).scalar() or 0
    avg_sale_value = query.with_entities(func.avg(Sale.total_price)).scalar() or 0
    
    return {
        "total_sales": total_sales,
        "total_revenue": float(total_revenue),
        "average_sale_value": float(avg_sale_value),
        "period": {
            "start_date": start_date,
            "end_date": end_date
        }
    }

@router.get("/analytics/products/top-selling")
def get_top_selling_products(
    limit: int = Query(10, ge=1, le=50),
    db: Session = Depends(get_db)
):
    """Get top selling products by quantity"""
    top_products = db.query(
        Product.id,
        Product.name,
        Product.brand,
        func.sum(Sale.quantity).label("total_quantity"),
        func.sum(Sale.total_price).label("total_revenue")
    ).join(Sale, Product.id == Sale.product_id)\
     .group_by(Product.id, Product.name, Product.brand)\
     .order_by(func.sum(Sale.quantity).desc())\
     .limit(limit)\
     .all()
    
    return {
        "limit": limit,
        "products": [
            {
                "id": p.id,
                "name": p.name,
                "brand": p.brand,
                "total_quantity": int(p.total_quantity),
                "total_revenue": float(p.total_revenue)
            }
            for p in top_products
        ]
    }

@router.get("/analytics/sales/monthly-trends")
def get_monthly_sales_trends(
    year: int = Query(2024),
    db: Session = Depends(get_db)
):
    """Get monthly sales trends for a specific year"""
    monthly_sales = db.query(
        func.extract('month', Sale.sale_date).label('month'),
        func.count(Sale.id).label('count'),
        func.sum(Sale.total_price).label('revenue')
    ).filter(
        func.extract('year', Sale.sale_date) == year
    ).group_by(
        func.extract('month', Sale.sale_date)
    ).order_by(
        func.extract('month', Sale.sale_date)
    ).all()
    
    # Create a complete year with 0 for missing months
    monthly_data = {month: {"count": 0, "revenue": 0} for month in range(1, 13)}
    for month, count, revenue in monthly_sales:
        monthly_data[int(month)] = {"count": int(count), "revenue": float(revenue or 0)}
    
    return [
        {"month": month, "count": data["count"], "revenue": data["revenue"]}
        for month, data in monthly_data.items()
    ]

@router.get("/analytics/dashboard/overview")
def get_dashboard_overview(db: Session = Depends(get_db)):
    """Get comprehensive dashboard overview"""
    # Total products
    total_products = db.query(Product).count()
    
    # Low stock products (threshold: 10)
    low_stock_products = db.query(Product).filter(Product.stock_quantity <= 10).count()
    
    # Today's sales
    today = datetime.now().date()
    today_sales = db.query(Sale).filter(
        func.date(Sale.sale_date) == today
    ).count()
    
    today_revenue = db.query(func.sum(Sale.total_price)).filter(
        func.date(Sale.sale_date) == today
    ).scalar() or 0
    
    # This month's sales
    current_month = datetime.now().replace(day=1)
    month_sales = db.query(Sale).filter(
        Sale.sale_date >= current_month
    ).count()
    
    month_revenue = db.query(func.sum(Sale.total_price)).filter(
        Sale.sale_date >= current_month
    ).scalar() or 0
    
    # Total customers
    total_customers = db.query(Customer).count()
    
    # Total payments
    total_payments = db.query(Payment).count()
    
    # Payment methods breakdown
    payment_methods = db.query(
        Payment.payment_method,
        func.count(Payment.id).label('count')
    ).group_by(Payment.payment_method).all()
    
    payment_breakdown = {method: count for method, count in payment_methods}
    
    return {
        "total_products": total_products,
        "low_stock_products": low_stock_products,
        "today_sales": today_sales,
        "today_revenue": float(today_revenue),
        "month_sales": month_sales,
        "month_revenue": float(month_revenue),
        "total_customers": total_customers,
        "total_payments": total_payments,
        "payment_breakdown": payment_breakdown
    }
