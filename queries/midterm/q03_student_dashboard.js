// Op 1 — Student dashboard.
// Business question: what are the active courses of student STU-2025-00101 with
// their progress, current grade and latest two grades? One read on enrollments
// (no $lookup): the course title and the grades are already stored in the row.
// $slice + $map keep only the two newest grades and only the fields a card shows.
db.enrollments.aggregate([
  { $match: { "student._id": ObjectId("6718a1c2d4e5f60102000000"), status: "active" } },
  { $project: {
      _id: 0, course: 1, progressPct: 1, currentGrade: 1,
      recentGrades: { $slice: [ { $map: {
        input: "$recentGrades", as: "g",
        in: { title: "$$g.title", score: "$$g.score", maxPoints: "$$g.maxPoints" } } }, 2 ] }
  } },
  { $sort: { currentGrade: -1 } }
]).forEach(d => print(EJSON.stringify(d, { relaxed: true })));
