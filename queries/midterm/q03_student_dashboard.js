// Op 1 — Student dashboard.
// Business question: what are the active courses of student STU-2023-00101 with
// their progress, current grade and two latest grades? One find on enrollments
// (no $lookup): the course title and the grades are already stored in the row.
db.enrollments.find(
  { "student._id": ObjectId("6718a1c2d4e5f60102000000"), status: "active" },
  { _id: 0, "course.code": 1, "course.title": 1, progressPct: 1, currentGrade: 1,
    recentGrades: { $slice: 2 } }
).sort({ currentGrade: -1 })
 .forEach(d => print(EJSON.stringify(d, { relaxed: true })));
