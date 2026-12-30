// Op 8 — Drop a course (delete).
// Business question: student STU-2025-00101 drops PHYS-109 (Mathematical
// Physics): the enrollment document is deleted and the course's active-student
// counter is decremented. Previous submissions stay in submissions as history.
const enrollment = db.enrollments.findOneAndDelete(
  { _id: ObjectId("6718a1c2d4e5f60105000002"), status: "active" },
  { projection: { _id: 1, "student.studentNo": 1, "course.code": 1, "course.title": 1 } }
);
print(EJSON.stringify(enrollment, { relaxed: true }));
print(EJSON.stringify(db.courses.updateOne(
  { _id: ObjectId("6718a1c2d4e5f60103000026") },
  { $inc: { enrolledCount: -1 } }
), { relaxed: true }));
