from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict

class UserCreate(BaseModel):
    username: str
    email: str
    phone_number: str
    password: str
    role_id: int

class UserOut(BaseModel):
    id: int
    username: str
    email: str
    phone_number: str
    role_id: int
    active: bool

    class Config:
        from_attributes = True

class UserListResponse(BaseModel):
    data: List[UserOut]
    status: str
    details: Optional[str] = None
    total_records: int

class UserUpdate(BaseModel):
    username: Optional[str] = None
    email: Optional[str] = None
    phone_number: Optional[str] = None
    role_id: Optional[int] = None
    active: Optional[bool] = None

class AdminUpdatePassword(BaseModel):
    password: str

# Customer Schemas
class CustomerCreate(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    address: Optional[str] = None

class CustomerUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    address: Optional[str] = None

class CustomerOut(BaseModel):
    id: int
    user_id: int
    name: str
    email: str
    phone: Optional[str] = None
    address: Optional[str] = None
    active: bool
    created_at: datetime
    updated_at: Optional[datetime] = None

    class Config:
        from_attributes = True

class CustomerListResponse(BaseModel):
    data: List[CustomerOut]
    status: str
    details: Optional[str] = None
    total_records: int

class CustomerRegistrationRequest(BaseModel):
    # User fields
    username: str
    password: str
    email: str
    phone_number: str
    # Customer fields
    name: str
    address: Optional[str] = None

class CustomerRegistrationResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: dict
    customer: dict
