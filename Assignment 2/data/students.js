/**
 * In-memory student records store (JSON array).
 * No external database is used per assignment requirements.
 */
const students = [
  {
    id: 1,
    name: "Aarav Sharma",
    email: "aarav.sharma@example.com",
    age: 20,
    course: "Computer Science",
    year: 2,
  },
  {
    id: 2,
    name: "Priya Patel",
    email: "priya.patel@example.com",
    age: 21,
    course: "Information Technology",
    year: 3,
  },
  {
    id: 3,
    name: "Rohan Verma",
    email: "rohan.verma@example.com",
    age: 19,
    course: "Electronics Engineering",
    year: 1,
  },
];

module.exports = students;
