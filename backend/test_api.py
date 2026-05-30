import requests
import json
from decimal import Decimal

# Base URL for the API
BASE_URL = "http://localhost:8000/api/sales-inventory"

def test_products_api():
    """Test the products API endpoints"""
    print("=== Testing Products API ===")
    
    # Test data
    product_data = {
        "name": "Test Product",
        "brand": "Test Brand",
        "model": "Test Model",
        "price": "99.99",
        "stock_quantity": 50,
        "description": "A test product for API testing",
        "image": "test-image.jpg"
    }
    
    # Create product
    print("1. Creating product...")
    response = requests.post(f"{BASE_URL}/products", json=product_data)
    if response.status_code == 201:
        product = response.json()
        product_id = product["id"]
        print(f"   ✓ Product created with ID: {product_id}")
    else:
        print(f"   ✗ Failed to create product: {response.text}")
        return
    
    # Get product
    print("2. Getting product...")
    response = requests.get(f"{BASE_URL}/products/{product_id}")
    if response.status_code == 200:
        print(f"   ✓ Product retrieved: {response.json()['name']}")
    else:
        print(f"   ✗ Failed to get product: {response.text}")
    
    # List products with search
    print("3. Listing products with search...")
    response = requests.get(f"{BASE_URL}/products", params={"search": "Test", "page": 1, "size": 10})
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Found {data['total']} products")
    else:
        print(f"   ✗ Failed to list products: {response.text}")
    
    # Update product
    print("4. Updating product...")
    update_data = {"price": "149.99", "stock_quantity": 75}
    response = requests.put(f"{BASE_URL}/products/{product_id}", json=update_data)
    if response.status_code == 200:
        print(f"   ✓ Product updated: {response.json()['price']}")
    else:
        print(f"   ✗ Failed to update product: {response.text}")
    
    # Delete product
    print("5. Deleting product...")
    response = requests.delete(f"{BASE_URL}/products/{product_id}")
    if response.status_code == 204:
        print("   ✓ Product deleted")
    else:
        print(f"   ✗ Failed to delete product: {response.text}")

def test_sales_api():
    """Test the sales API endpoints"""
    print("\n=== Testing Sales API ===")
    
    # First, create a product and customer for testing
    print("1. Creating test product and customer...")
    
    # Create product
    product_data = {
        "name": "Sale Test Product",
        "brand": "Test Brand",
        "model": "Sale Model",
        "price": "199.99",
        "stock_quantity": 100,
        "description": "Product for sale testing"
    }
    
    product_response = requests.post(f"{BASE_URL}/products", json=product_data)
    if product_response.status_code != 201:
        print("   ✗ Failed to create test product")
        return
    
    product_id = product_response.json()["id"]
    
    # Note: Customer creation would need to be done through the access control API
    # For this test, we'll assume customer ID 1 exists
    customer_id = 1
    
    # Create sale
    print("2. Creating sale...")
    sale_data = {
        "customer_id": customer_id,
        "product_id": product_id,
        "quantity": 2,
        "total_price": "399.98"
    }
    
    response = requests.post(f"{BASE_URL}/sales", json=sale_data)
    if response.status_code == 201:
        sale = response.json()
        sale_id = sale["id"]
        print(f"   ✓ Sale created with ID: {sale_id}")
    else:
        print(f"   ✗ Failed to create sale: {response.text}")
        return
    
    # Get sale
    print("3. Getting sale...")
    response = requests.get(f"{BASE_URL}/sales/{sale_id}")
    if response.status_code == 200:
        print(f"   ✓ Sale retrieved: {response.json()['total_price']}")
    else:
        print(f"   ✗ Failed to get sale: {response.text}")
    
    # List sales
    print("4. Listing sales...")
    response = requests.get(f"{BASE_URL}/sales", params={"page": 1, "size": 10})
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Found {data['total']} sales")
    else:
        print(f"   ✗ Failed to list sales: {response.text}")
    
    # Update sale
    print("5. Updating sale...")
    update_data = {"quantity": 3, "total_price": "599.97"}
    response = requests.put(f"{BASE_URL}/sales/{sale_id}", json=update_data)
    if response.status_code == 200:
        print(f"   ✓ Sale updated: {response.json()['quantity']} items")
    else:
        print(f"   ✗ Failed to update sale: {response.text}")
    
    # Delete sale
    print("6. Deleting sale...")
    response = requests.delete(f"{BASE_URL}/sales/{sale_id}")
    if response.status_code == 204:
        print("   ✓ Sale deleted")
    else:
        print(f"   ✗ Failed to delete sale: {response.text}")
    
    # Clean up test product
    requests.delete(f"{BASE_URL}/products/{product_id}")

def test_analytics_api():
    """Test the analytics API endpoints"""
    print("\n=== Testing Analytics API ===")
    
    # Test low stock products
    print("1. Testing low stock products...")
    response = requests.get(f"{BASE_URL}/analytics/products/low-stock", params={"threshold": 10})
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Found {data['count']} products with low stock")
    else:
        print(f"   ✗ Failed to get low stock products: {response.text}")
    
    # Test sales summary
    print("2. Testing sales summary...")
    response = requests.get(f"{BASE_URL}/analytics/sales/summary")
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Sales summary: {data['total_sales']} sales, ${data['total_revenue']} revenue")
    else:
        print(f"   ✗ Failed to get sales summary: {response.text}")
    
    # Test top selling products
    print("3. Testing top selling products...")
    response = requests.get(f"{BASE_URL}/analytics/products/top-selling", params={"limit": 5})
    if response.status_code == 200:
        data = response.json()
        print(f"   ✓ Found {len(data['products'])} top selling products")
    else:
        print(f"   ✗ Failed to get top selling products: {response.text}")

if __name__ == "__main__":
    print("Starting API Tests...")
    print("Make sure the FastAPI server is running on http://localhost:8000")
    print()
    
    try:
        test_products_api()
        test_sales_api()
        test_analytics_api()
        print("\n=== All tests completed ===")
    except requests.exceptions.ConnectionError:
        print("Error: Could not connect to the API server.")
        print("Make sure the FastAPI server is running on http://localhost:8000")
    except Exception as e:
        print(f"Error during testing: {e}") 