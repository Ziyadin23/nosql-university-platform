// Op 6 — Course catalogue search.
// Business question: which published, rated courses of Computer Science or
// Mathematics (or any course worth more than 5 credits) have at least 4 credits?
// Uses $and, $or, $in, $ne, $nor, $not together; sorted by rating, top 8.
db.courses.find({
  $and: [
    { $or: [ { department: { $in: ["Computer Science", "Mathematics"] } }, { credits: { $gt: 5 } } ] },
    { status: { $ne: "draft" } },
    { $nor: [ { status: "archived" }, { ratingCount: 0 } ] },
    { credits: { $not: { $lt: 4 } } }
  ]
}, { _id: 0, code: 1, title: 1, department: 1, credits: 1, ratingAvg: 1 })
  .sort({ ratingAvg: -1, code: 1 }).limit(8)
  .forEach(d => print(EJSON.stringify(d, { relaxed: true })));
