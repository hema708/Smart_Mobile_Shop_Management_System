#!/usr/bin/env python3
"""
Test script for Repair API
"""

def test_imports():
    """Test if all modules can be imported successfully"""
    try:
        from api.repair import router
        print("✓ Repair API router imported successfully")
        
        from models.repair import RepairRequest, RepairUpdate, RepairStatus
        print("✓ Repair models imported successfully")
        
        from models.payment import Payment
        print("✓ Payment model imported successfully")
        
        from schemas.repair import (
            RepairRequestCreate, RepairRequestResponse, 
            RepairUpdateCreate, RepairUpdateResponse,
            RepairPaymentCreate, RepairPaymentResponse
        )
        print("✓ Repair schemas imported successfully")
        
        print("\n🎉 All imports successful! The repair API is ready to use.")
        return True
        
    except ImportError as e:
        print(f"❌ Import error: {e}")
        return False
    except Exception as e:
        print(f"❌ Unexpected error: {e}")
        return False

def test_schema_validation():
    """Test schema validation"""
    try:
        from schemas.repair import RepairRequestCreate, RepairStatusEnum
        from decimal import Decimal
        
        # Test valid repair request creation
        repair_data = {
            "customer_id": 1,
            "phone_brand": "Samsung",
            "phone_model": "Galaxy S21",
            "issue_description": "Screen cracked, needs replacement",
            "estimated_cost": Decimal("150.00")
        }
        
        repair_request = RepairRequestCreate(**repair_data)
        print("✓ Repair request schema validation successful")
        
        # Test status enum
        status = RepairStatusEnum.PENDING
        print(f"✓ Status enum working: {status}")
        
        return True
        
    except Exception as e:
        print(f"❌ Schema validation error: {e}")
        return False

if __name__ == "__main__":
    print("Testing Repair API Setup...\n")
    
    imports_ok = test_imports()
    if imports_ok:
        schema_ok = test_schema_validation()
        if schema_ok:
            print("\n✅ All tests passed! The repair API is properly configured.")
        else:
            print("\n❌ Schema validation failed.")
    else:
        print("\n❌ Import tests failed.") 