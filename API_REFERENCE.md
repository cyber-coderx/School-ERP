# Student Admission API - Quick Reference

## Overview
Complete REST API for student admission with comprehensive parent, guardian, emergency contact, and health information.

## Base URL
```
http://localhost:3000/api/students
```

## Authentication
All endpoints require Bearer token authentication:
```
Authorization: Bearer YOUR_JWT_TOKEN
```

---

## 1. Create Student (Full Admission)

### Request
```http
POST /api/students
Content-Type: application/json
Authorization: Bearer YOUR_TOKEN

{
  "first_name": "string",
  "last_name": "string",
  "date_of_birth": "YYYY-MM-DD",
  "gender": "male|female|other",
  "email": "email@example.com",
  "phone": "+233XXXXXXXXX",
  "address": "string",
  "class_id": number,
  
  "father_name": "string",
  "father_phone": "+233XXXXXXXXX",
  "father_email": "email@example.com",
  "father_occupation": "string",
  "father_address": "string",
  
  "mother_name": "string",
  "mother_phone": "+233XXXXXXXXX",
  "mother_email": "email@example.com",
  "mother_occupation": "string",
  "mother_address": "string",
  
  "guardian_name": "string",
  "guardian_relationship": "string",
  "guardian_phone": "+233XXXXXXXXX",
  "guardian_email": "email@example.com",
  
  "emergency_contact_name": "string",
  "emergency_contact_relationship": "string",
  "emergency_contact_address": "string",
  "emergency_phone": "+233XXXXXXXXX",
  
  "blood_group": "A+|A-|B+|B-|AB+|AB-|O+|O-",
  "allergies": "string",
  "chronic_conditions": "string",
  "medications": "string",
  "health_insurance_provider": "string",
  "health_insurance_number": "string",
  "medical_info": "string"
}
```

### Response (201 Created)
```json
{
  "id": 1,
  "student_id": "STU0001",
  "message": "Student admitted successfully with all parent and health information"
}
```

### Error Response (400)
```json
{
  "error": "First name and last name are required"
}
```

---

## 2. Get All Students

### Request
```http
GET /api/students
Authorization: Bearer YOUR_TOKEN
```

### Response (200)
```json
[
  {
    "id": 1,
    "student_id": "STU0001",
    "first_name": "John",
    "last_name": "Doe",
    "email": "john@example.com",
    "phone": "+233XXXXXXXXX",
    "class_id": 1,
    "class_name": "Basic 1",
    "father_name": "James Doe",
    "mother_name": "Mary Doe",
    "blood_group": "O+",
    "allergies": "Peanuts",
    "created_at": "2026-05-03T10:30:00Z"
  }
]
```

---

## 3. Get Student by ID

### Request
```http
GET /api/students/{id}
Authorization: Bearer YOUR_TOKEN
```

### Response (200)
```json
{
  "id": 1,
  "student_id": "STU0001",
  "first_name": "John",
  "last_name": "Doe",
  "date_of_birth": "2010-05-15",
  "gender": "male",
  "email": "john@example.com",
  "phone": "+233XXXXXXXXX",
  "address": "123 Main Street",
  "class_id": 1,
  "class_name": "Basic 1",
  "father_name": "James Doe",
  "father_phone": "+233XXXXXXXXX",
  "father_email": "james@example.com",
  "mother_name": "Mary Doe",
  "mother_phone": "+233XXXXXXXXX",
  "blood_group": "O+",
  "allergies": "Peanuts",
  "chronic_conditions": "Asthma",
  "medications": "Inhaler daily",
  "health_insurance_provider": "NHIS",
  "health_insurance_number": "NHS12345678",
  "emergency_contact_name": "Aunt Susan",
  "emergency_phone": "+233XXXXXXXXX",
  "status": "active",
  "created_at": "2026-05-03T10:30:00Z"
}
```

---

## 4. Update Student

### Request
```http
PUT /api/students/{id}
Content-Type: application/json
Authorization: Bearer YOUR_TOKEN

{
  "blood_group": "AB+",
  "allergies": "Peanuts, Shellfish",
  "medications": "Insulin twice daily",
  "class_id": 2
}
```

### Response (200)
```json
{
  "message": "Student updated successfully"
}
```

---

## 5. Delete Student

### Request
```http
DELETE /api/students/{id}
Authorization: Bearer YOUR_TOKEN
```

### Response (200)
```json
{
  "message": "Student deleted successfully"
}
```

---

## 6. Promote Student

### Request
```http
POST /api/students/{id}/promote
Authorization: Bearer YOUR_TOKEN
```

### Response (200)
```json
{
  "message": "Student promoted to Basic 2"
}
```

---

## Field Specifications

### Required Fields
- `first_name` (2-50 chars)
- `last_name` (2-50 chars)

### Optional Fields
- All others are optional

### Validation Rules

| Field | Type | Format | Example |
|-------|------|--------|---------|
| email | string | Email | user@example.com |
| phone | string | 10+ digits | +233245678901 |
| blood_group | enum | A+,A-,B+,B-,AB+,AB-,O+,O- | O+ |
| date_of_birth | date | YYYY-MM-DD | 2010-05-15 |
| gender | enum | male,female,other | male |
| class_id | number | Integer | 1 |

### Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict (Email duplicate) |
| 500 | Server Error |

---

## Error Messages

### Validation Errors
```json
{
  "error": "First name and last name are required"
}
```

```json
{
  "error": "Invalid email format"
}
```

```json
{
  "error": "Invalid phone format"
}
```

```json
{
  "error": "Invalid blood group"
}
```

### Conflict Errors
```json
{
  "error": "Email already in use"
}
```

### Authorization Errors
```json
{
  "error": "Authentication required"
}
```

```json
{
  "error": "Forbidden - insufficient role"
}
```

---

## Code Examples

### JavaScript (Fetch)
```javascript
async function admitStudent() {
  const data = {
    first_name: 'John',
    last_name: 'Doe',
    father_name: 'James Doe',
    mother_name: 'Mary Doe',
    blood_group: 'O+',
    email: 'john@example.com'
  };

  const response = await fetch('/api/students', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${localStorage.getItem('token')}`
    },
    body: JSON.stringify(data)
  });

  const result = await response.json();
  if (response.ok) {
    console.log('Student admitted:', result.student_id);
  } else {
    console.error('Error:', result.error);
  }
}
```

### JavaScript (Utils)
```javascript
async function admitStudent() {
  try {
    const response = await Utils.apiRequest('/students', {
      method: 'POST',
      body: JSON.stringify({
        first_name: 'John',
        last_name: 'Doe',
        blood_group: 'O+'
      })
    });
    console.log('Student ID:', response.student_id);
  } catch (error) {
    console.error('Error:', error);
  }
}
```

### cURL
```bash
curl -X POST http://localhost:3000/api/students \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -d '{
    "first_name": "John",
    "last_name": "Doe",
    "father_name": "James Doe",
    "blood_group": "O+"
  }'
```

### Python
```python
import requests

headers = {
    'Authorization': f'Bearer {token}',
    'Content-Type': 'application/json'
}

data = {
    'first_name': 'John',
    'last_name': 'Doe',
    'father_name': 'James Doe',
    'blood_group': 'O+'
}

response = requests.post(
    'http://localhost:3000/api/students',
    headers=headers,
    json=data
)

result = response.json()
print(f"Student ID: {result['student_id']}")
```

---

## Form Access

### Comprehensive Admission Form
**URL:** `GET /admin/admission`  
**Access:** Admin only (requires authentication)  
**Description:** Full-featured web form for student admission

---

## Limits & Constraints

- **Max 1000 students** per request (list)
- **Field length limits**: Names (50 chars), Email (100 chars), Phone (20 chars)
- **Rate limiting**: 100 requests per minute per IP
- **Timeout**: 30 seconds per request

---

## Tips & Best Practices

1. **Always validate input** before sending
2. **Use Bearer tokens** for authentication
3. **Handle errors gracefully** in client
4. **Implement retry logic** for transient failures
5. **Cache class list** to avoid repeated requests
6. **Log all admissions** for audit trail
7. **Use HTTPS** in production
8. **Never expose tokens** in logs or UI

---

## Troubleshooting

### Issue: 401 Unauthorized
- Verify token is valid
- Check token hasn't expired
- Ensure Authorization header format: `Bearer TOKEN`

### Issue: 403 Forbidden
- Verify user is admin role
- Check authentication middleware

### Issue: 400 Bad Request
- Validate all required fields are present
- Check field formats (email, phone, blood group)
- Ensure JSON is valid

### Issue: 409 Conflict
- Email already exists
- Use different email or update existing student

---

**Version:** 1.0.0  
**Last Updated:** May 3, 2026  
**Status:** Production Ready
