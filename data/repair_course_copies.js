// Finds and fixes copied course titles that differ from the course document.
// Needed when a rename (q08) stops halfway: courses.title is the source of truth,
// the copies live in assignments, enrollments and submissions.
// Run:  mongosh "$MONGODB_URI" --quiet --file data/repair_course_copies.js
// Safe to run at any time: with consistent data it reports 0 and changes nothing.

const appDb = process.env.MONGODB_DB ? db.getSiblingDB(process.env.MONGODB_DB) : db;

let total = 0;
for (const name of ["assignments", "enrollments", "submissions"]) {
  // One row per (course, copied title), compared with the real title.
  const lagging = appDb.getCollection(name).aggregate([
    { $group: { _id: { course: "$course._id", title: "$course.title" }, n: { $sum: 1 } } },
    { $lookup: { from: "courses", localField: "_id.course", foreignField: "_id", as: "source" } },
    { $unwind: "$source" },
    { $match: { $expr: { $ne: ["$_id.title", "$source.title"] } } }
  ]).toArray();
  let fixed = 0;
  for (const row of lagging) {
    fixed += appDb.getCollection(name).updateMany(
      { "course._id": row._id.course, "course.title": row._id.title },
      { $set: { "course.title": row.source.title } }
    ).modifiedCount;
  }
  total += fixed;
  print("  " + name + ": " + fixed + " lagging copies fixed");
}
print("TOTAL FIXED: " + total);
