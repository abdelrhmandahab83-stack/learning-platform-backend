const express = require("express");
const router = express.Router();

const {
  getAllCourses,
  createCourse,
  removeCourse,
  enroll,
  myCourses,
} = require("../controllers/course.controller");

const protect = require("../middlewares/auth.middleware");
const authorize = require("../middlewares/role.middleware");

// Public
router.get("/", getAllCourses);

// Admin
router.post("/", protect, authorize("admin"), createCourse);
router.delete("/:id", protect, authorize("admin"), removeCourse);

// Student
router.post("/:id/enroll", protect, enroll);
router.get("/my-courses", protect, myCourses);

module.exports = router;
