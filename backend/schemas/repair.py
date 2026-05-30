from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
from decimal import Decimal
from enum import Enum

# Repair Status Enum
class RepairStatusEnum(str, Enum):
    PENDING = "Pending"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"

# Repair Request Schemas
class RepairRequestBase(BaseModel):
    
    phone_brand: str = Field(..., min_length=1, max_length=50)
    phone_model: str = Field(..., min_length=1, max_length=50)
    issue_description: str = Field(..., min_length=1)
    customer_id: Optional[int] = Field(None, gt=0)
    estimated_cost: Optional[Decimal] = Field(None, ge=0)

class RepairRequestCreate(RepairRequestBase):
    pass

class RepairRequestUpdate(BaseModel):
    phone_brand: Optional[str] = Field(None, min_length=1, max_length=50)
    phone_model: Optional[str] = Field(None, min_length=1, max_length=50)
    issue_description: Optional[str] = Field(None, min_length=1)
    status: Optional[RepairStatusEnum] = None
    estimated_cost: Optional[Decimal] = Field(None, ge=0)

class RepairRequestResponse(RepairRequestBase):
    id: int
    request_date: datetime
    status: RepairStatusEnum
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None
    # Add these fields:
    customer_name: Optional[str] = None
    customer_email: Optional[str] = None
    customer_address: Optional[str] = None

    class Config:
        from_attributes = True

# Repair Update Schemas
class RepairUpdateBase(BaseModel):
    repair_id: int = Field(..., gt=0)
    status: RepairStatusEnum
    update_note: str = Field(..., min_length=1)

class RepairUpdateCreate(RepairUpdateBase):
    pass

class RepairUpdateResponse(RepairUpdateBase):
    id: int
    updated_at: datetime
    created_at: Optional[datetime] = None

    class Config:
        from_attributes = True

# Search Schemas
class RepairRequestSearch(BaseModel):
    customer_id: Optional[int] = None
    status: Optional[RepairStatusEnum] = None
    phone_brand: Optional[str] = None
    phone_model: Optional[str] = None
    start_date: Optional[datetime] = None
    end_date: Optional[datetime] = None
    min_cost: Optional[Decimal] = None
    max_cost: Optional[Decimal] = None

# Pagination Schema (reusing from sales_and_inventory)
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

# Repair with Updates Response
class RepairRequestWithUpdatesResponse(RepairRequestResponse):
    updates: List[RepairUpdateResponse] = []

    class Config:
        from_attributes = True

# Payment for Repair Schemas
class RepairPaymentCreate(BaseModel):
    customer_id: int
    repair_id: int
    amount: Decimal = Field(..., ge=0)
    payment_method: str = Field(..., pattern="^(cash|online)$")

class RepairPaymentResponse(BaseModel):
    id: int
    customer_id: int
    repair_id: int
    amount: Decimal
    payment_method: str
    invoice_number: str
    paid_at: datetime
    created_at: Optional[datetime] = None
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True