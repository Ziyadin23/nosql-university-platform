// Op 7 — Course roster with a followed reference.
// Business question: who is actively enrolled in CS-101, and what are the
// e-mail and program that are not copied into the enrollment? $lookup follows
// enrollment.student._id -> students._id and checks that the copied name matches.
db.enrollments.aggregate([
  { $match: { "course._id": ObjectId("6718a1c2d4e5f60103000000"), status: "active" } },
  { $lookup: { from: "students", localField: "student._id", foreignField: "_id", as: "profile" } },
  { $unwind: "$profile" },
  { $project: { _id: 0, studentNo: "$profile.studentNo", fullName: "$profile.fullName",
      email: "$profile.email", program: "$profile.program", year: "$profile.year",
      copiedNameMatches: { $eq: ["$student.fullName", "$profile.fullName"] }, currentGrade: 1 } },
  { $sort: { fullName: 1 } },
  { $limit: 8 }
]).forEach(d => print(EJSON.stringify(d, { relaxed: true })));
