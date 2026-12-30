// Op 8 — Enrol in a course (insertMany + $inc).
// Business question: three students enrol in HUM-102 (History of Kazakhstan);
// all three enrollments are inserted in one bulk write and the course's
// active-student counter grows by three.
const enrolledAt = new Date("2026-12-10T12:00:00Z");
const course = { _id: ObjectId("6718a1c2d4e5f60103000039"), code: "HUM-102", title: "History of Kazakhstan" };
const students = [
  { _id: ObjectId("6718a1c2d4e5f60102000000"), studentNo: "STU-2025-00101", fullName: "Aruzhan Kassenov" },
  { _id: ObjectId("6718a1c2d4e5f60102000001"), studentNo: "STU-2024-00102", fullName: "Temirlan Tolegenov" },
  { _id: ObjectId("6718a1c2d4e5f60102000002"), studentNo: "STU-2023-00103", fullName: "Tomiris Amangeldi" }
];

const result = db.enrollments.insertMany(students.map((student, i) => ({
  _id: ObjectId("6718a1c2d4e5f60105ff000" + (i + 1)),
  student,
  course,
  semester: "2026-Fall",
  status: "active",
  currentGrade: 0,
  progressPct: 0,
  completedAssignments: 0,
  recentGrades: [],
  enrolledAt
})));
print(EJSON.stringify({ acknowledged: result.acknowledged, insertedCount: Object.keys(result.insertedIds).length }, { relaxed: true }));
print(EJSON.stringify(db.courses.updateOne({ _id: course._id }, { $inc: { enrolledCount: 3 } }), { relaxed: true }));
db.enrollments.find({ "course._id": course._id }, { _id: 0, "student.studentNo": 1, "student.fullName": 1 })
  .sort({ "student.studentNo": 1 }).limit(4)
  .forEach(d => print(EJSON.stringify(d, { relaxed: true })));
