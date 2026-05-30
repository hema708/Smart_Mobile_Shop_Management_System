# Import all models to ensure they are registered with SQLAlchemy
from .accesscontol import User, Role, Customer
from .sales_and_inventory import Product, Sale
from .repair import RepairRequest, RepairUpdate, RepairStatus

__all__ = [
    "User", "Role", "Customer",
    "Product", "Sale", 
    "RepairRequest", "RepairUpdate", "RepairStatus"
] 