from sqlalchemy import Column, String, Integer, DateTime, Boolean, ForeignKey, Numeric, Text, Enum
from sqlalchemy.sql import func
from models.sales_and_inventory import Base
from sqlalchemy.orm import relationship
import enum

class BaseModel(Base):
    __abstract__ = True
    active = Column(Boolean, default=True)
    created_by = Column(Integer, nullable=True)
    updated_by = Column(Integer, nullable=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())
    updated_at = Column(DateTime(timezone=True), onupdate=func.now())


class RepairStatus(enum.Enum):
    PENDING = "Pending"
    IN_PROGRESS = "In Progress"
    COMPLETED = "Completed"

class RepairRequest(BaseModel):
    __tablename__ = "repair_requests"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    phone_brand = Column(String(50), nullable=False)
    phone_model = Column(String(50), nullable=False)
    issue_description = Column(Text, nullable=False)
    request_date = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(Enum(RepairStatus), default=RepairStatus.PENDING, nullable=False)
    estimated_cost = Column(Numeric(10, 2), nullable=True)
    
    # Relationships
    customer = relationship("Customer", back_populates="repair_requests")
    updates = relationship("RepairUpdate", back_populates="repair_request", cascade="all, delete-orphan")

class RepairUpdate(BaseModel):
    __tablename__ = "repair_updates"
    id = Column(Integer, primary_key=True, index=True)
    repair_id = Column(Integer, ForeignKey("repair_requests.id"), nullable=False)
    status = Column(Enum(RepairStatus), nullable=False)
    update_note = Column(Text, nullable=False)
    updated_at = Column(DateTime(timezone=True), server_default=func.now())
    
    # Relationships
    repair_request = relationship("RepairRequest", back_populates="updates")
