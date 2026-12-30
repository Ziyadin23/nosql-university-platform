// Op 11 — Rename a course and keep every copied title consistent (Extended Reference).
// Business question: the department renames CS-101 to "Introduction to Database
// Systems"; the course document and every copy in assignments, enrollments and
// submissions must show the new title.
// If a later updateMany fails, copies disagree: re-run the failed update (or a
// repair job comparing course._id with courses.title) until it succeeds.
const courseId = ObjectId("6718a1c2d4e5f60103000000");
const newTitle = "Introduction to Database Systems";
print(EJSON.stringify(db.courses.updateOne({ _id: courseId },
  { $set: { title: newTitle, updatedAt: new Date("2026-12-10T12:00:00Z") } }), { relaxed: true }));
print(EJSON.stringify(db.assignments.updateMany({ "course._id": courseId }, { $set: { "course.title": newTitle } }), { relaxed: true }));
print(EJSON.stringify(db.enrollments.updateMany({ "course._id": courseId }, { $set: { "course.title": newTitle } }), { relaxed: true }));
print(EJSON.stringify(db.submissions.updateMany({ "course._id": courseId }, { $set: { "course.title": newTitle } }), { relaxed: true }));
print(EJSON.stringify(db.courses.findOne({ _id: courseId }, { _id: 0, code: 1, title: 1 }), { relaxed: true }));
