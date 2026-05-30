from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal

# Product Schemas
class ProductBase(BaseModel):
    name: str = Field(..., min_length=1, max_length=100)
    brand: Optional[str] = Field(None, max_length=50)
    model: Optional[str] = Field(None, max_length=50)
    price: Decimal = Field(..., ge=0)
    stock_quantity: int = Field(..., ge=0)
    description: Optional[str] = None
    image: Optional[str] = None

class ProductCreate(ProductBase):
    pass

class ProductUpdate(BaseModel):
    name: Optional[str] = Field(None, min_length=1, max_length=100)
    brand: Optional[str] = Field(None, max_length=50)
    model: Optional[str] = Field(None, max_length=50)
    price: Optional[Decimal] = Field(None, ge=0)
    stock_quantity: Optional[int] = Field(None, ge=0)
    description: Optional[str] = None
    image: Optional[str] = None

class ProductResponse(ProductBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Sale Schemas
class SaleBase(BaseModel):
    customer_id: int = Field(..., gt=0)
    product_id: int = Field(..., gt=0)
    quantity: int = Field(..., gt=0)
    total_price: Decimal = Field(..., ge=0)
    status: str = Field("pending", pattern="^(pending|delivered|cancelled)$")

class SaleCreate(SaleBase):
    pass

class SaleUpdate(BaseModel):
    customer_id: Optional[int] = Field(None, gt=0)
    product_id: Optional[int] = Field(None, gt=0)
    quantity: Optional[int] = Field(None, gt=0)
    total_price: Optional[Decimal] = Field(None, ge=0)
    status: Optional[str] = Field(None, pattern="^(pending|delivered|cancelled)$")

class SaleResponse(SaleBase):
    id: int
    sale_date: datetime
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Search Schemas
class ProductSearch(BaseModel):
    name: Optional[str] = None
    brand: Optional[str] = None
    model: Optional[str] = None
    min_price: Optional[Decimal] = None
    max_price: Optional[Decimal] = None
    min_stock: Optional[int] = None
    max_stock: Optional[int] = None

class SaleSearch(BaseModel):
    customer_id: Optional[int] = None
    product_id: Optional[int] = None
    status: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    min_total: Optional[Decimal] = None
    max_total: Optional[Decimal] = None

# Pagination Schema
class PaginationParams(BaseModel):
    page: int = Field(1, ge=1)
    size: int = Field(10, ge=1, le=100)

# Response Schemas
class PaginatedResponse(BaseModel):
    items: List
    total: int
    page: int
    size: int
    pages: int

# Payment Schemas
class PaymentBase(BaseModel):
    customer_id: int
    sale_id: Optional[int] = None
    repair_id: Optional[int] = None
    amount: Decimal
    payment_method: str  # 'cash' or 'online'
    invoice_number: str
    paid_at: Optional[datetime] = None

class PaymentCreate(BaseModel):
    customer_id: int
    sale_id: Optional[int] = None
    repair_id: Optional[int] = None
    amount: Decimal
    payment_method: str  # 'cash' or 'online'

class PaymentResponse(PaymentBase):
    id: int
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    # Additional fields for better display
    payment_type: Optional[str] = None  # 'sales' or 'repair'
    reference_info: Optional[str] = None  # Product name for sales, phone info for repairs
    customer_name: Optional[str] = None  # Customer name for display
    customer_email: Optional[str] = None  # Customer email for display
    customer_address: Optional[str] = None  # Customer address for display

    class Config:
        from_attributes = True
