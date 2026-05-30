# Repair Management API Documentation

This document describes the Repair Management API endpoints for the PSMS (Phone Sales Management System).

## Base URL
```
/api/repair
```

## Authentication
All endpoints require authentication. Include the JWT token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## Endpoints Overview

### Repair Requests
- `POST /requests` - Create a new repair request
- `GET /requests` - List repair requests with pagination and filters
- `GET /requests/{repair_id}` - Get a specific repair request with updates
- `PUT /requests/{repair_id}` - Update a repair request
- `DELETE /requests/{repair_id}` - Delete a repair request

### Repair Updates
- `POST /updates` - Create a repair status update
- `GET /requests/{repair_id}/updates` - Get all updates for a repair request

### Repair Payments
- `POST /payments` - Create a payment for a repair request
- `GET /payments` - List repair payments with filters

### Analytics
- `GET /analytics/summary` - Get repair analytics summary
- `GET /analytics/top-brands` - Get top repair brands by frequency
- `GET /analytics/monthly-trends` - Get monthly repair trends

---

## Detailed Endpoint Documentation

### 1. Create Repair Request
**POST** `/api/repair/requests`

Creates a new repair request for a customer.

**Request Body:**
```json
{
  "customer_id": 1,
  "phone_brand": "Samsung",
  "phone_model": "Galaxy S21",
  "issue_description": "Screen cracked, needs replacement",
  "estimated_cost": 150.00
}
```

**Response (201):**
```json
{
  "id": 1,
  "customer_id": 1,
  "phone_brand": "Samsung",
  "phone_model": "Galaxy S21",
  "issue_description": "Screen cracked, needs replacement",
  "estimated_cost": 150.00,
  "request_date": "2024-01-15T10:30:00Z",
  "status": "Pending",
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": null
}
```

### 2. List Repair Requests
**GET** `/api/repair/requests`

Lists repair requests with pagination and filtering options.

**Query Parameters:**
- `page` (int, default: 1) - Page number
- `size` (int, default: 10, max: 100) - Items per page
- `customer_id` (int, optional) - Filter by customer ID
- `status` (string, optional) - Filter by status (Pending, In Progress, Completed)
- `phone_brand` (string, optional) - Filter by phone brand
- `phone_model` (string, optional) - Filter by phone model
- `start_date` (datetime, optional) - Filter by start date
- `end_date` (datetime, optional) - Filter by end date
- `min_cost` (decimal, optional) - Minimum estimated cost
- `max_cost` (decimal, optional) - Maximum estimated cost

**Response:**
```json
{
  "items": [
    {
      "id": 1,
      "customer_id": 1,
      "phone_brand": "Samsung",
      "phone_model": "Galaxy S21",
      "issue_description": "Screen cracked, needs replacement",
      "estimated_cost": 150.00,
      "request_date": "2024-01-15T10:30:00Z",
      "status": "Pending",
      "created_at": "2024-01-15T10:30:00Z",
      "updated_at": null
    }
  ],
  "total": 1,
  "page": 1,
  "size": 10,
  "pages": 1
}
```

### 3. Get Repair Request with Updates
**GET** `/api/repair/requests/{repair_id}`

Gets a specific repair request with all its status updates.

**Response:**
```json
{
  "id": 1,
  "customer_id": 1,
  "phone_brand": "Samsung",
  "phone_model": "Galaxy S21",
  "issue_description": "Screen cracked, needs replacement",
  "estimated_cost": 150.00,
  "request_date": "2024-01-15T10:30:00Z",
  "status": "In Progress",
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T11:00:00Z",
  "updates": [
    {
      "id": 1,
      "repair_id": 1,
      "status": "In Progress",
      "update_note": "Started working on the repair",
      "updated_at": "2024-01-15T11:00:00Z",
      "created_at": "2024-01-15T11:00:00Z"
    }
  ]
}
```

### 4. Update Repair Request
**PUT** `/api/repair/requests/{repair_id}`

Updates a repair request. Only provided fields will be updated.

**Request Body:**
```json
{
  "status": "In Progress",
  "estimated_cost": 175.00
}
```

**Response:**
```json
{
  "id": 1,
  "customer_id": 1,
  "phone_brand": "Samsung",
  "phone_model": "Galaxy S21",
  "issue_description": "Screen cracked, needs replacement",
  "estimated_cost": 175.00,
  "request_date": "2024-01-15T10:30:00Z",
  "status": "In Progress",
  "created_at": "2024-01-15T10:30:00Z",
  "updated_at": "2024-01-15T12:00:00Z"
}
```

### 5. Create Repair Update
**POST** `/api/repair/updates`

Creates a status update for a repair request and automatically updates the repair status.

**Request Body:**
```json
{
  "repair_id": 1,
  "status": "Completed",
  "update_note": "Repair completed successfully. Phone is ready for pickup."
}
```

**Response (201):**
```json
{
  "id": 2,
  "repair_id": 1,
  "status": "Completed",
  "update_note": "Repair completed successfully. Phone is ready for pickup.",
  "updated_at": "2024-01-15T14:00:00Z",
  "created_at": "2024-01-15T14:00:00Z"
}
```

### 6. Get Repair Updates
**GET** `/api/repair/requests/{repair_id}/updates`

Gets all status updates for a specific repair request.

**Response:**
```json
[
  {
    "id": 1,
    "repair_id": 1,
    "status": "In Progress",
    "update_note": "Started working on the repair",
    "updated_at": "2024-01-15T11:00:00Z",
    "created_at": "2024-01-15T11:00:00Z"
  },
  {
    "id": 2,
    "repair_id": 1,
    "status": "Completed",
    "update_note": "Repair completed successfully. Phone is ready for pickup.",
    "updated_at": "2024-01-15T14:00:00Z",
    "created_at": "2024-01-15T14:00:00Z"
  }
]
```

### 7. Create Repair Payment
**POST** `/api/repair/payments`

Creates a payment record for a repair request.

**Request Body:**
```json
{
  "customer_id": 1,
  "repair_id": 1,
  "amount": 175.00,
  "payment_method": "cash"
}
```

**Response (201):**
```json
{
  "id": 1,
  "customer_id": 1,
  "repair_id": 1,
  "amount": 175.00,
  "payment_method": "cash",
  "invoice_number": "REP-A1B2C3D4",
  "paid_at": "2024-01-15T15:00:00Z",
  "created_at": "2024-01-15T15:00:00Z",
  "updated_at": "2024-01-15T15:00:00Z"
}
```

### 8. List Repair Payments
**GET** `/api/repair/payments`

Lists repair payments with filtering options.

**Query Parameters:**
- `page` (int, default: 1) - Page number
- `size` (int, default: 10, max: 100) - Items per page
- `customer_id` (int, optional) - Filter by customer ID
- `repair_id` (int, optional) - Filter by repair ID
- `payment_method` (string, optional) - Filter by payment method (cash/online)
- `start_date` (datetime, optional) - Filter by start date
- `end_date` (datetime, optional) - Filter by end date

**Response:**
```json
{
  "items": [
    {
      "id": 1,
      "customer_id": 1,
      "repair_id": 1,
      "amount": 175.00,
      "payment_method": "cash",
      "invoice_number": "REP-A1B2C3D4",
      "paid_at": "2024-01-15T15:00:00Z",
      "created_at": "2024-01-15T15:00:00Z",
      "updated_at": "2024-01-15T15:00:00Z"
    }
  ],
  "total": 1,
  "page": 1,
  "size": 10,
  "pages": 1
}
```

### 9. Repair Analytics Summary
**GET** `/api/repair/analytics/summary`

Gets comprehensive repair analytics.

**Query Parameters:**
- `start_date` (datetime, optional) - Start date for analysis
- `end_date` (datetime, optional) - End date for analysis

**Response:**
```json
{
  "total_repairs": 25,
  "status_breakdown": {
    "Pending": 5,
    "In Progress": 8,
    "Completed": 12
  },
  "total_estimated_cost": 3750.00,
  "total_payments": 3200.00,
  "pending_amount": 550.00
}
```

### 10. Top Repair Brands
**GET** `/api/repair/analytics/top-brands`

Gets the most frequently repaired phone brands.

**Query Parameters:**
- `limit` (int, default: 10, max: 50) - Number of brands to return

**Response:**
```json
[
  {
    "brand": "Samsung",
    "count": 12
  },
  {
    "brand": "iPhone",
    "count": 8
  },
  {
    "brand": "Xiaomi",
    "count": 5
  }
]
```

### 11. Monthly Repair Trends
**GET** `/api/repair/analytics/monthly-trends`

Gets monthly repair trends for a specific year.

**Query Parameters:**
- `year` (int, default: 2024) - Year for analysis

**Response:**
```json
[
  {
    "month": 1,
    "count": 15
  },
  {
    "month": 2,
    "count": 12
  },
  {
    "month": 3,
    "count": 18
  }
  // ... continues for all 12 months
]
```

---

## Error Responses

### 404 Not Found
```json
{
  "detail": "Repair request not found"
}
```

### 400 Bad Request
```json
{
  "detail": "Cannot delete repair request with 2 associated payments"
}
```

### 422 Validation Error
```json
{
  "detail": [
    {
      "loc": ["body", "customer_id"],
      "msg": "field required",
      "type": "value_error.missing"
    }
  ]
}
```

---

## Data Models

### Repair Status Enum
- `Pending` - Initial status when repair is requested
- `In Progress` - Repair work has started
- `Completed` - Repair work is finished

### Payment Methods
- `cash` - Cash payment
- `online` - Online payment (card, digital wallet, etc.)

---

## Integration with Payment System

The repair API is fully integrated with the payment system:

1. **Payment Model**: The `Payment` model includes a `repair_id` field to link payments to repair requests
2. **Invoice Numbers**: Repair payments get unique invoice numbers with "REP-" prefix
3. **Analytics**: Payment data is included in repair analytics for financial reporting
4. **Validation**: Cannot delete repair requests that have associated payments

---

## Usage Examples

### Complete Repair Workflow

1. **Create Repair Request**
```bash
curl -X POST "http://localhost:8000/api/repair/requests" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": 1,
    "phone_brand": "Samsung",
    "phone_model": "Galaxy S21",
    "issue_description": "Screen cracked, needs replacement",
    "estimated_cost": 150.00
  }'
```

2. **Update Status to In Progress**
```bash
curl -X POST "http://localhost:8000/api/repair/updates" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "repair_id": 1,
    "status": "In Progress",
    "update_note": "Started working on the repair"
  }'
```

3. **Complete the Repair**
```bash
curl -X POST "http://localhost:8000/api/repair/updates" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "repair_id": 1,
    "status": "Completed",
    "update_note": "Repair completed successfully"
  }'
```

4. **Process Payment**
```bash
curl -X POST "http://localhost:8000/api/repair/payments" \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "customer_id": 1,
    "repair_id": 1,
    "amount": 150.00,
    "payment_method": "cash"
  }'
```

This API provides a complete repair management system with status tracking, payment processing, and comprehensive analytics for phone repair businesses. 