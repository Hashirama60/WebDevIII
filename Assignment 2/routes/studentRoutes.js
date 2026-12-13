const express = require("express");
const students = require("../data/students");

const router = express.Router();

let nextId =
  students.length > 0 ? Math.max(...students.map((student) => student.id)) + 1 : 1;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Parses and validates a route :id parameter as a positive integer.
 * Returns the numeric ID or null if invalid.
 */
function parseStudentId(rawId) {
  if (!/^\d+$/.test(rawId)) {
    return null;
  }
  const id = Number(rawId);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

/**
 * Validates and normalizes student request payload for create (POST) or update (PUT).
 * Returns { error } on validation failure, or { data } with sanitized fields.
 */
function validateStudentPayload(body, { isUpdate = false, excludeId = null } = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Request body must be a valid JSON object." };
  }

  const allowedFields = ["name", "email", "age", "course", "year"];
  const providedFields = allowedFields.filter((field) => body[field] !== undefined);

  if (isUpdate && providedFields.length === 0) {
    return {
      error:
        "Provide at least one field to update (name, email, age, course, or year).",
    };
  }

  const errors = [];
  const data = {};

  // Validate name (required on POST)
  if (body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim().length === 0) {
      errors.push("Field 'name' must be a non-empty string.");
    } else {
      data.name = body.name.trim();
    }
  } else if (!isUpdate) {
    errors.push("Field 'name' is required.");
  }

  // Validate course (required on POST)
  if (body.course !== undefined) {
    if (typeof body.course !== "string" || body.course.trim().length === 0) {
      errors.push("Field 'course' must be a non-empty string.");
    } else {
      data.course = body.course.trim();
    }
  } else if (!isUpdate) {
    errors.push("Field 'course' is required.");
  }

  // Validate age (required on POST)
  if (body.age !== undefined) {
    if (
      typeof body.age !== "number" ||
      !Number.isInteger(body.age) ||
      body.age < 1 ||
      body.age > 120
    ) {
      errors.push("Field 'age' must be an integer between 1 and 120.");
    } else {
      data.age = body.age;
    }
  } else if (!isUpdate) {
    errors.push("Field 'age' is required.");
  }

  // Validate email (optional on POST/PUT unless provided, must be valid & unique)
  if (body.email !== undefined) {
    if (typeof body.email !== "string" || !EMAIL_REGEX.test(body.email.trim())) {
      errors.push("Field 'email' must be a valid email address.");
    } else {
      const normalizedEmail = body.email.trim().toLowerCase();
      const duplicate = students.find(
        (student) =>
          student.id !== excludeId &&
          student.email &&
          student.email.toLowerCase() === normalizedEmail
      );
      if (duplicate) {
        errors.push(`A student with email '${normalizedEmail}' already exists.`);
      } else {
        data.email = normalizedEmail;
      }
    }
  }

  // Validate year (optional, integer 1-10)
  if (body.year !== undefined) {
    if (
      typeof body.year !== "number" ||
      !Number.isInteger(body.year) ||
      body.year < 1 ||
      body.year > 10
    ) {
      errors.push("Field 'year' must be an integer between 1 and 10.");
    } else {
      data.year = body.year;
    }
  }

  if (errors.length > 0) {
    return { error: errors.join(" ") };
  }

  return { data };
}

// GET /students - Retrieve all students
router.get("/", (req, res) => {
  res.status(200).json({
    success: true,
    count: students.length,
    data: students,
  });
});

// GET /students/:id - Retrieve a single student by ID
router.get("/:id", (req, res) => {
  const id = parseStudentId(req.params.id);
  if (id === null) {
    return res.status(400).json({
      success: false,
      message: "Invalid student ID. ID must be a positive integer.",
    });
  }

  const student = students.find((item) => item.id === id);
  if (!student) {
    return res.status(404).json({
      success: false,
      message: `Student with ID ${id} not found.`,
    });
  }

  res.status(200).json({
    success: true,
    data: student,
  });
});

// POST /students - Create a new student
router.post("/", (req, res) => {
  const { error, data } = validateStudentPayload(req.body, { isUpdate: false });
  if (error) {
    return res.status(400).json({
      success: false,
      message: error,
    });
  }

  const newStudent = {
    id: nextId++,
    name: data.name,
    ...(data.email !== undefined && { email: data.email }),
    age: data.age,
    course: data.course,
    ...(data.year !== undefined && { year: data.year }),
  };

  students.push(newStudent);

  res.status(201).json({
    success: true,
    message: "Student created successfully.",
    data: newStudent,
  });
});

// PUT /students/:id - Update an existing student by ID
router.put("/:id", (req, res) => {
  const id = parseStudentId(req.params.id);
  if (id === null) {
    return res.status(400).json({
      success: false,
      message: "Invalid student ID. ID must be a positive integer.",
    });
  }

  const studentIndex = students.findIndex((item) => item.id === id);
  if (studentIndex === -1) {
    return res.status(404).json({
      success: false,
      message: `Student with ID ${id} not found.`,
    });
  }

  const { error, data } = validateStudentPayload(req.body, {
    isUpdate: true,
    excludeId: id,
  });
  if (error) {
    return res.status(400).json({
      success: false,
      message: error,
    });
  }

  const updatedStudent = {
    ...students[studentIndex],
    ...data,
  };
  students[studentIndex] = updatedStudent;

  res.status(200).json({
    success: true,
    message: "Student updated successfully.",
    data: updatedStudent,
  });
});

// DELETE /students/:id - Delete a student by ID
router.delete("/:id", (req, res) => {
  const id = parseStudentId(req.params.id);
  if (id === null) {
    return res.status(400).json({
      success: false,
      message: "Invalid student ID. ID must be a positive integer.",
    });
  }

  const studentIndex = students.findIndex((item) => item.id === id);
  if (studentIndex === -1) {
    return res.status(404).json({
      success: false,
      message: `Student with ID ${id} not found.`,
    });
  }

  const [deletedStudent] = students.splice(studentIndex, 1);

  res.status(200).json({
    success: true,
    message: "Student deleted successfully.",
    data: deletedStudent,
  });
});

module.exports = router;
