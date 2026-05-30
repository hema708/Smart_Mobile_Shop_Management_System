from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from api.accesscontrol import router as accesscontrol_router
from api.sales_and_inventory import router as sales_inventory_router
from api.repair import router as repair_router
from api.dashboard import router as dashboard_router
from api.reports import router as reports_router
from db import SessionLocal
from models.accesscontol import Role, User
from constant.constant import get_password_hash
import json
import os

app = FastAPI()

# Add CORS middleware to allow all origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def load_initial_data():
    db = SessionLocal()
    try:
       
        initial_data_path = os.path.join(os.path.dirname(__file__), "constant", "initial_data.json")
        with open(initial_data_path, "r") as f:
            data = json.load(f)
        # Load roles
        role_map = {}
        for role in data.get("roles", []):
            db_role = db.query(Role).filter_by(name=role["name"]).first()
            if not db_role:
                db_role = Role(name=role["name"])
                db.add(db_role)
                db.commit()
                db.refresh(db_role)
            role_map[role["name"]] = db_role.id
        # Load users
        for user in data.get("users", []):
            if not db.query(User).filter_by(username=user["username"]).first():
                print(user["password"])
                db.add(User(
                    username=user["username"],
                    email=user["email"],
                    phone_number=user["phone_number"],
                    password=get_password_hash(user["password"]),
                    role_id=role_map[user["role"]],
                    active=True
                ))
        db.commit()
    finally:
        db.close()

app.include_router(accesscontrol_router)
app.include_router(sales_inventory_router)
app.include_router(repair_router)
app.include_router(dashboard_router)
app.include_router(reports_router)

@app.get("/")
def install_check():
    return {"status": "API is up and running!"} 