# Student Management REST API

A RESTful backend API built with **Node.js** and **Express.js** for managing student records using an in-memory JSON array (no database).

## Project Structure

```text
student-management-api/
├── app.js
├── package.json
├── postman_collection.json
├── data/
│   └── students.js
├── middleware/
│   └── logger.js
└── routes/
    └── studentRoutes.js
```

## Getting Started

1. Install dependencies:
   ```bash
   npm install
   ```
2. Start the server:
   ```bash
   npm start
   ```
   The server runs on `http://localhost:3000`.

## API Endpoints

| Method | Endpoint | Description | Status Codes |
| --- | --- | --- | --- |
| `GET` | `/students` | Get all students | `200` |
| `GET` | `/students/:id` | Get a student by ID | `200`, `400`, `404` |
| `POST` | `/students` | Add a new student | `201`, `400` |
| `PUT` | `/students/:id` | Update a student by ID | `200`, `400`, `404` |
| `DELETE` | `/students/:id` | Delete a student by ID | `200`, `400`, `404` |

### Sample `POST /students` Request Body

```json
{
  "name": "Sneha Nair",
  "email": "sneha.nair@example.com",
  "age": 20,
  "course": "Data Science",
  "year": 2
}
```

### Sample `PUT /students/:id` Request Body

```json
{
  "course": "Artificial Intelligence",
  "year": 3
}
```

## Testing in Postman

Import `postman_collection.json` into Postman to test all CRUD endpoints and error cases against `http://localhost:3000`.
