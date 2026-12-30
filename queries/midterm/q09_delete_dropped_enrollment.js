// Op 8 — Drop a course (delete).
// Business question: student STU-2023-00101 cancels the HUM-105 enrollment made
// earlier the same day (q02). Nothing was submitted yet, so the document is deleted
// and the course's active-student counter goes down by one. A student who leaves
// later keeps the row with status "dropped", so the grade history is not lost.
const studentId = ObjectId("6718a1c2d4e5f60102000000");
const courseId = ObjectId("6718a1c2d4e5f6010300003c");
const enrollment = db.enrollments.findOneAndDelete(
  { "student._id": studentId, "course._id": courseId, status: "active", completedAssignments: 0 },
  { projection: { _id: 1, "student.studentNo": 1, "course.code": 1, "course.title": 1 } }
);
print(EJSON.stringify(enrollment, { relaxed: true }));
if (enrollment) {
  print(EJSON.stringify(db.courses.updateOne({ _id: courseId }, { $inc: { enrolledCount: -1 } }), { relaxed: true }));
}
