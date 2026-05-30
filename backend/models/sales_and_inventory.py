from sqlalchemy import Column, String, Integer, DateTime, Boolean, ForeignKey, Numeric, Text
from sqlalchemy.sql import func
from db import Base
from sqlalchemy.orm import relationship
from models.accesscontol import BaseModel,Base




class Product(BaseModel):
    __tablename__ = "products"
    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(100), nullable=False)
    brand = Column(String(50), nullable=True)
    model = Column(String(50), nullable=True)
    price = Column(Numeric(10, 2), nullable=False)
    stock_quantity = Column(Integer, default=0, nullable=False)
    description = Column(Text, nullable=True)
    image = Column(Text, nullable=True)
    # Relationships
    sales = relationship("Sale", back_populates="product")

class Sale(BaseModel):
    __tablename__ = "sales"
    id = Column(Integer, primary_key=True, index=True)
    customer_id = Column(Integer, ForeignKey("customers.id"), nullable=False)
    product_id = Column(Integer, ForeignKey("products.id"), nullable=False)
    quantity = Column(Integer, nullable=False)
    total_price = Column(Numeric(10, 2), nullable=False)
    sale_date = Column(DateTime(timezone=True), server_default=func.now())
    status = Column(String(20), default="pending", nullable=False)  # pending, delivered, cancelled
    
    # Relationships
    customer = relationship("Customer", back_populates="sales")
    product = relationship("Product", back_populates="sales")
