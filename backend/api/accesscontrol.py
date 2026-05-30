from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.security import OAuth2PasswordRequestForm
from passlib.context import CryptContext
from datetime import datetime, timedelta
import jwt
from jwt.exceptions import InvalidTokenError as JWTError
from sqlalchemy.orm import Session
from db import SessionLocal
from models import User, Role, Customer
from schemas.accesscontorl import LoginRequest, LoginResponse, UserCreate, UserOut, UserListResponse, UserUpdate, AdminUpdatePassword, CustomerCreate, CustomerOut, CustomerListResponse, CustomerUpdate, CustomerRegistrationRequest, CustomerRegistrationResponse
from fastapi import status
from constant.constant import verify_password,get_password_hash,create_access_token,get_db,authenticate_user, get_current_user
import os
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "2b1e7c8e-4f3a-4e2b-9c1d-7a8e6f5b2c3a4d5e6f7a8b9c0d1e2f3a")

ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60

router = APIRouter()




@router.post("/login", response_model=LoginResponse)
def login(form_data: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    if not form_data.username:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Username is required")
    if not form_data.password:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Password is required")
    user = authenticate_user(db, form_data.username, form_data.password)
    if not user:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect username or password")
    access_token = create_access_token(data={"sub": user.username})
    user_data = {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "phone_number": user.phone_number,
        "role_id": user.role_id,
        "active": user.active
    }
    return LoginResponse(access_token=access_token, user=user_data)


@router.post("/register/customer", response_model=CustomerRegistrationResponse, status_code=status.HTTP_201_CREATED)
def register_customer(customer_reg: CustomerRegistrationRequest, db: Session = Depends(get_db)):
    # Check if user with same username, email, or phone already exists
    if db.query(User).filter((User.username == customer_reg.username) | (User.email == customer_reg.email) | (User.phone_number == customer_reg.phone_number)).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User with given username, email, or phone already exists")
    
    # Check if customer with same email already exists
    if db.query(Customer).filter(Customer.email == customer_reg.email).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Customer with this email already exists")
    
    # Get customer role (assuming role_id 2 is for customers, adjust as needed)
    customer_role = db.query(Role).filter(Role.name == "customer").first()
    if not customer_role:
        # Create customer role if it doesn't exist
        customer_role = Role(name="customer")
        db.add(customer_role)
        db.commit()
        db.refresh(customer_role)
    
    # Create user account
    user = User(
        username=customer_reg.username,
        email=customer_reg.email,
        phone_number=customer_reg.phone_number,
        password=get_password_hash(customer_reg.password),
        role_id=customer_role.id,
        active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    
    # Create customer profile
    customer = Customer(
        user_id=user.id,
        name=customer_reg.name,
        email=customer_reg.email,
        phone=customer_reg.phone_number,
        address=customer_reg.address,
        active=True
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    
    # Create access token
    access_token = create_access_token(data={"sub": user.username})
    
    # Prepare response data
    user_data = {
        "id": user.id,
        "username": user.username,
        "email": user.email,
        "phone_number": user.phone_number,
        "role_id": user.role_id,
        "active": user.active
    }
    
    customer_data = {
        "id": customer.id,
        "user_id": customer.user_id,
        "name": customer.name,
        "email": customer.email,
        "phone": customer.phone,
        "address": customer.address,
        "active": customer.active,
        "created_at": customer.created_at,
        "updated_at": customer.updated_at
    }
    
    return CustomerRegistrationResponse(access_token=access_token, user=user_data, customer=customer_data)


@router.post("/users", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(user_in: UserCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    # Only admin can create users
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    if db.query(User).filter((User.username == user_in.username) | (User.email == user_in.email) | (User.phone_number == user_in.phone_number)).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="User with given username, email, or phone already exists")
    user = User(
        username=user_in.username,
        email=user_in.email,
        phone_number=user_in.phone_number,
        password=get_password_hash(user_in.password),
        role_id=user_in.role_id,
        active=True
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    # Convert SQLAlchemy model to Pydantic model
    return UserOut.model_validate(user)


@router.get("/users", response_model=UserListResponse)
def list_users(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    search: str = Query(None, description="Search by username, email, or phone number"),
    sort_by: str = Query("id", description="Sort by field: id, username, email, phone_number, role_id, active"),
    sort_order: str = Query("asc", description="Sort order: asc or desc"),
    limit: int = Query(10, ge=1, le=100, description="Limit number of results"),
    skip: int = Query(0, ge=0, description="Number of records to skip")
):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    query = db.query(User)
    if search:
        query = query.filter(
            (User.username.ilike(f"%{search}%")) |
            (User.email.ilike(f"%{search}%")) |
            (User.phone_number.ilike(f"%{search}%"))
        )
    
    # Get total count before applying pagination
    total_records = query.count()
    
    # Sorting
    sort_column = getattr(User, sort_by, None)
    if not sort_column:
        return UserListResponse(data=[], status="error", details=f"Invalid sort_by field: {sort_by}", total_records=0)
    if sort_order == "desc":
        sort_column = sort_column.desc()
    else:
        sort_column = sort_column.asc()
    query = query.order_by(sort_column)
    users = query.offset(skip).limit(limit).all()
    # Convert SQLAlchemy models to Pydantic models
    user_out_list = [UserOut.model_validate(user) for user in users]
    return UserListResponse(data=user_out_list, status="success", details=f"Returned {len(users)} users.", total_records=total_records)


@router.put("/users/{user_id}", response_model=UserListResponse)
def update_user(user_id: int, user_in: UserUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return UserListResponse(data=[], status="error", details="User not found", total_records=0)
    for field, value in user_in.model_dump(exclude_unset=True).items():
        setattr(user, field, value)
    db.commit()
    db.refresh(user)
    # Convert SQLAlchemy model to Pydantic model
    user_out = UserOut.model_validate(user)
    return UserListResponse(data=[user_out], status="success", details="User updated successfully.", total_records=1)


@router.put("/users/{user_id}/password", response_model=UserListResponse)
def admin_update_password(user_id: int, password_in: AdminUpdatePassword, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return UserListResponse(data=[], status="error", details="User not found", total_records=0)
    user.password = get_password_hash(password_in.password)
    db.commit()
    db.refresh(user)
    # Convert SQLAlchemy model to Pydantic model
    user_out = UserOut.model_validate(user)
    return UserListResponse(data=[user_out], status="success", details="Password updated successfully.", total_records=1)


@router.delete("/users/{user_id}", response_model=UserListResponse)
def delete_user(user_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    if current_user["role"] != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    
    # Prevent admin from deleting themselves
    if user_id == current_user["id"]:
        return UserListResponse(data=[], status="error", details="Cannot delete your own account", total_records=0)
    
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        return UserListResponse(data=[], status="error", details="User not found", total_records=0)
    
    # Soft delete by setting active to False
    user.active = False
    db.commit()
    db.refresh(user)
    
    # Convert SQLAlchemy model to Pydantic model
    user_out = UserOut.model_validate(user)
    return UserListResponse(data=[user_out], status="success", details="User deleted successfully.", total_records=1)


# Customer Management Endpoints

@router.post("/customers", response_model=CustomerOut, status_code=status.HTTP_201_CREATED)
def create_customer(customer_in: CustomerCreate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    # Check if customer with same email already exists
    if db.query(Customer).filter(Customer.email == customer_in.email).first():
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Customer with this email already exists")
    
    customer = Customer(
        user_id=current_user["id"],
        name=customer_in.name,
        email=customer_in.email,
        phone=customer_in.phone,
        address=customer_in.address,
        active=True
    )
    db.add(customer)
    db.commit()
    db.refresh(customer)
    return CustomerOut.model_validate(customer)


@router.get("/customers", response_model=CustomerListResponse)
def list_customers(
    db: Session = Depends(get_db),
    current_user=Depends(get_current_user),
    search: str = Query(None, description="Search by name, email, or phone"),
    sort_by: str = Query("id", description="Sort by field: id, name, email, phone, created_at"),
    sort_order: str = Query("asc", description="Sort order: asc or desc"),
    limit: int = Query(10, ge=1, le=100, description="Limit number of results"),
    skip: int = Query(0, ge=0, description="Number of records to skip")
):
    # Users can only see their own customers, admins can see all
    query = db.query(Customer)
    if current_user["role"] != "admin":
        query = query.filter(Customer.user_id == current_user["id"])
    
    if search:
        query = query.filter(
            (Customer.name.ilike(f"%{search}%")) |
            (Customer.email.ilike(f"%{search}%")) |
            (Customer.phone.ilike(f"%{search}%"))
        )
    
    # Get total count before applying pagination
    total_records = query.count()
    
    # Sorting
    sort_column = getattr(Customer, sort_by, None)
    if not sort_column:
        return CustomerListResponse(data=[], status="error", details=f"Invalid sort_by field: {sort_by}", total_records=0)
    if sort_order == "desc":
        sort_column = sort_column.desc()
    else:
        sort_column = sort_column.asc()
    query = query.order_by(sort_column)
    customers = query.offset(skip).limit(limit).all()
    
    # Convert SQLAlchemy models to Pydantic models
    customer_out_list = [CustomerOut.model_validate(customer) for customer in customers]
    return CustomerListResponse(data=customer_out_list, status="success", details=f"Returned {len(customers)} customers.", total_records=total_records)


@router.get("/customers/{customer_id}", response_model=CustomerOut)
def get_customer(customer_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    
    # Users can only access their own customers, admins can access all
    if current_user["role"] != "admin" and customer.user_id != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    
    return CustomerOut.model_validate(customer)

@router.get("/my-profile", response_model=CustomerOut)
def get_my_customer_profile(db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    """Get the customer profile for the current user"""
    customer = db.query(Customer).filter(Customer.user_id == current_user["id"]).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer profile not found")
    
    return CustomerOut.model_validate(customer)


@router.put("/customers/{customer_id}", response_model=CustomerOut)
def update_customer(customer_id: int, customer_in: CustomerUpdate, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Customer not found")
    
    # Users can only update their own customers, admins can update all
    if current_user["role"] != "admin" and customer.user_id != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    
    # Check if email is being updated and if it already exists
    if customer_in.email and customer_in.email != customer.email:
        if db.query(Customer).filter(Customer.email == customer_in.email).first():
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Customer with this email already exists")
    
    for field, value in customer_in.model_dump(exclude_unset=True).items():
        setattr(customer, field, value)
    
    db.commit()
    db.refresh(customer)
    return CustomerOut.model_validate(customer)


@router.delete("/customers/{customer_id}", response_model=CustomerListResponse)
def delete_customer(customer_id: int, db: Session = Depends(get_db), current_user=Depends(get_current_user)):
    customer = db.query(Customer).filter(Customer.id == customer_id).first()
    if not customer:
        return CustomerListResponse(data=[], status="error", details="Customer not found", total_records=0)
    
    # Users can only delete their own customers, admins can delete all
    if current_user["role"] != "admin" and customer.user_id != current_user["id"]:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not enough permissions")
    
    # Soft delete by setting active to False
    customer.active = False
    db.commit()
    db.refresh(customer)
    
    customer_out = CustomerOut.model_validate(customer)
    return CustomerListResponse(data=[customer_out], status="success", details="Customer deleted successfully.", total_records=1)
