# Defense notes — University Learning Platform (SE-2501)

Ziyadinkhan Kudaibergenuly · Ramazan Utegen · Topic #3 · Advanced Databases (NoSQL), RBDNoSQL 2217

## 1. Rebuild in 60 seconds (from the README)

```bash
# MongoDB 9.0.9 running on 127.0.0.1:27017
cp .env.example .env && set -a; source .env; set +a
mongosh "$MONGODB_URI" --quiet --eval 'db.dropDatabase()'
mongosh "$MONGODB_URI" --quiet --file schema/create_collections.js
node data/generate_data.js
for c in instructors students courses assignments announcements enrollments; do
  mongoimport --uri "$MONGODB_URI" --collection "$c" --file "data/import/$c.json" --jsonArray
done
mongosh "$MONGODB_URI" --quiet --file data/load_submissions_insert_many.js
mongosh "$MONGODB_URI" --quiet --file data/check_references.js      # TOTAL ORPHANS: 0
for f in queries/midterm/q*.js; do mongosh "$MONGODB_URI" --quiet --file "$f"; done
mongosh "$MONGODB_URI" --quiet --file docs/midterm/evidence/rejected_insert.js
cd app && npm install && npm run dashboard && npm run submit
```

Expected counts: instructors 40, students 250, courses 80 (72 published), assignments 644, announcements 388, enrollments 1,624, submissions 7,844. Generator is seeded (20261210) → byte-identical files on every run.

## 2. Model in one minute

- **Top-3 operations:** (1) student dashboard 150/s, (2) submit an assignment 80/s durable, (3) instructor grading queue 30/s.
- **`enrollments`** — N:M link, embedded `student {_id, studentNo, fullName}` and `course {_id, code, title}` (Extended Reference), computed `currentGrade`, `progressPct`, `completedAssignments`, subset `recentGrades[≤5]`. One indexed `find` serves the dashboard (`q03`).
- **`submissions`** — unbounded separate collection (+360k/yr), embeds snapshots of `assignment {_id, title, maxPoints, dueAt}`, `course {_id, code, title}`, `student {_id, studentNo, fullName}`. Grading queue (`q04`) and history (`q10`) are single queries, no `$lookup`.
- **`assignments`** — own collection (queried by deadline/status, grows every semester), embedded `course` copy, computed `stats {submissionCount, avgScore}`.
- **`courses`** — embeds `instructor {_id, fullName, title}` and **last 5** announcements (Subset; full history in `announcements`), computed `enrolledCount`, `ratingAvg`, `ratingCount`.
- **`announcements`** — full history done by reference; `pinned` flag.
- **`students` / `instructors`** — source of truth, small bounded collections.
- **Patterns:** Extended Reference (submission/assignment/enrollment copies), Subset (announcements ≤5, recentGrades ≤5), Computed (`assignments.stats`, enrollment progress/grade, course counters).

### Defend any relationship (3 questions)
1. Is the data read together with the parent? 2. Is it queried by its own fields? 3. Does it change often/independently?
- **instructor → course (embedded):** read with every course card (op 6), one instructor per course, changes rarely → embed copy, keep `instructors` as source of truth.
- **student ↔ course (referenced):** queried from both sides (dashboard/roster), 40k+ rows growing every semester, changes independently → separate `enrollments`.
- **course → assignments (referenced):** opened/updated on their own, cross-course deadline queries, grow every semester → separate collection + embedded course copy.
- **assignment → submissions (referenced):** unbounded, written alone, graded days later → separate collection, never embedded.
- **course → announcements (reference + subset):** history grows; only latest 5 read with course → `announcements` collection + 5 embedded.
- **assignment → student (references inside submission):** read in lists, not with profile → `_id` ref + name/no copy.
- **recentGrades (subset in enrollment):** dashboard needs latest grades, full history stays in submissions → ≤5 embedded.

### "Instructor changes one assumption" — how the model adapts
- **Dashboard 100× more often (15,000 rps):** the read is already one indexed document; add read replicas/sharding on `enrollments` by `student._id`, cache enrollment cards; no schema change.
- **`recentGrades` can reach 100,000:** never embed; already bounded at 5 — keep `recentGrades[≤5]` as preview and read all from `submissions` with `{student._id, submittedAt:-1}`. The validator already blocks larger arrays.
- **`announcements` can reach 100,000 per course:** already solved by Subset (history in `announcements`); add bucket/monthly grouping if history reads become hot.
- **Grading queue 100× more often:** index `{"assignment._id":1, status:1, score:-1}` already exists; if still hot, shard `submissions` by `course._id` or archive closed semesters.
- **Submissions 100× (36M/yr):** shard `submissions` by `course._id` (all queries carry `course._id`/`assignment._id`); keep snapshots because a submission is self-contained.
- **Rename course 1000×/day (copies expensive):** Extended Reference copies become a liability → switch hot copy to reference + `$lookup`, or update asynchronously; today it is 5/day and `q08` updates 8 + 163 + 805 docs in one script.
- **Computed counters drift:** rebuild from source (`assignments.stats` from `submissions`, `enrolledCount` from active enrollments) — nightly job; reads stay single-document.
- **Course title must never change (audit):** snapshots in submissions already keep `title/maxPoints/dueAt` as graded; remove `course.title` from the rename sync if frozen titles are required.

## 3. Validators (be ready to explain any collection)

All in `schema/create_collections.js`, `validationLevel: "strict"`, `validationAction: "error"`, `additionalProperties: false`, numeric → `bsonType: "number"`.

- **courses:** required code/title/department/semester/credits/status/instructor/enrolledCount/ratingAvg/ratingCount/updatedAt/schemaVersion; `announcements` array `maxItems: 5` with typed items; credits 2–8; ratingAvg 0–5; schemaVersion 1.
- **students:** studentNo `^STU-\d{4}-\d{5}$`, email pattern, program enum, year 1–5, group `^[A-Z]{2}-\d{4}$`.
- **instructors:** employeeId `^EMP-\d{4}$`, department/title enums, email pattern, officeHours ≤120.
- **assignments:** embedded course object; type/status enums; maxPoints 1–200; `stats {submissionCount ≥0, avgScore 0–200}` (avgScore optional); schemaVersion 1.
- **enrollments:** embedded student/course; status enum; currentGrade/progressPct 0–100; `recentGrades maxItems 5` with item fields; semester pattern.
- **submissions:** embedded assignment/course/student; status enum; content 1–5000; `attachments maxItems 5` + `^https://`; score 0–200; attempt 1–3; schemaVersion 1.
- **announcements:** embedded course {_id, code} and author {_id, fullName}; title/body lengths; pinned bool required.

**Rejected insert:** courses insert with 6 announcements → `Document failed validation` → `errInfo`: `propertyName: "announcements"`, `operatorName: "maxItems"`, `specifiedAs: {maxItems: 5}`. Second: enrollment with `currentGrade: 120` + `status: "enrolled"` → maximum 100 and status enum. Evidence: `docs/midterm/evidence/rejected_insert.txt`.

## 4. Ten queries — what each one shows and live edits

| File | Op | Key operators | Live change to try |
|---|---|---|---|
| q01 | 2 | `insertOne`, `$inc` | change `maxPoints: 50`→`100`? must update assignment snapshot; or insert with 6 attachments → rejected (`maxItems 5`) |
| q02 | 8 | `insertMany`, `$inc` | add a 4th student / change `$inc: 3`→`4` |
| q03 | 1 | `$match`, `$project`, `$slice`, `$map`, sort | change `status: "active"`→`"dropped"` or `$slice: [.., 2]`→`3` |
| q04 | 3 | embedded filter, `$gt`, `$lte`, sort+limit | change `$gt: 35`→`45` or sort `{score: 1}` |
| q05 | 6 | `$and`, `$or`, `$in`, `$ne`, `$nor`, `$not`, sort+limit | change departments or `$lt: 4`→`5` |
| q06 | 7 | `$lookup`, `$unwind`, `$project` | change course `_id`, or `$limit: 8`→`3` |
| q07 | 5 | `$set`, `$inc` | change score `47`→`50`, or `$inc` to `1`→`2` |
| q08 | 11 | `updateOne`, `updateMany` copies | change `newTitle`; or run the repair compare: find docs where `course.title != newTitle` |
| q09 | 8 | `findOneAndDelete`, `$inc -1` | delete another enrollment `_id`, or use `deleteMany({status:"dropped"})` |
| q10 | 10 | ref read, projection, sort+limit | change `limit(10)`→`5`, or sort `{submittedAt: 1}` oldest first |

Live modification tips:
- Add a condition: put another field into the filter object, e.g. q04 add `"course.code": "CS-101"` or q03 add `currentGrade: { $gte: 80 }`.
- Change sort: q10 `.sort({ submittedAt: 1 })` or q04 `.sort({ score: 1 })`.
- Projection: remove `_id: 0` to show ids; add `"student.fullName": 1` to q04.
- Reference: q06 `$lookup` from `students`; change `localField`/`foreignField` to another pair (e.g. `instructors` not linked directly in enrollments).

## 5. Changes since Assignment 3 (one-liners)

1. `schemaVersion: 1` on courses/assignments/submissions — per-document migrations.
2. `students.group` — cohort filtering/rosters (ops 1, 7).
3. `assignments.stats.avgScore` — Computed average for analytics (op 12).
4. `announcements.pinned` — highlight announcement (ops 6, 9).
5. `maxItems: 5` enforced in validators for announcements/recentGrades/attachments — bounded documents.
6. Unique indexes (`enrollments {student._id, course._id}`, codes, studentNo/email, employeeId/email) — no duplicates under concurrency.
7. Validator tightening: enums, URL pattern, length/range limits.

## 6. Data facts (if asked)

- Generated by own Node.js code, seeded mulberry32; deterministic md5 on rebuild.
- 7,844 submissions: graded 6,659, submitted 1,102, late 83; monthly Sep 629 / Oct 3,328 / Nov 3,069 / Dec 818; graded scores mean 78 %, sd 12 %, 35–100 %.
- Zipf popularity: CS-101 805 submissions, rarest published courses 20.
- Enrollments 1,624: active 1,572, dropped 52; recentGrades 0–5 (10 empty).
- mongoimport for six collections (Extended JSON `$oid`/`$date`), insertMany for submissions; `check_references.js` → `TOTAL ORPHANS: 0`.
- App: `app/dashboard.js` (read op 1) and `app/submit_assignment.js` (write op 2); `.env` ignored, `.env.example` committed.
- Reports: A3 10 body pages; Midterm 11 body pages; `docs/midterm/report.html` source (AI usage intentionally left empty for the team).
