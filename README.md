# University Learning Platform — Advanced Databases (NoSQL) project

Course: **Advanced Databases (NoSQL) — RBDNoSQL 2217**, Astana IT University
Team: **Ziyadinkhan Kudaibergenuly**, **Ramazan Utegen** — group **SE-2501**
Topic: **#3 University Learning Platform**

This repository contains the Assignment 3 data model and the Midterm working MongoDB database: schema validators, a reproducible data generator, 10 CRUD queries tied to the workload, a Node.js driver script, UML diagrams, both reports and the slides.

## Repository structure

```
.
├── README.md
├── .env.example                 placeholder connection string (copy to .env)
├── .gitignore
├── A3_Kudaibergenuly_Ziyadinkhan_SE-2501.pdf
├── Midterm_Kudaibergenuly_Utegen_SE-2501.pdf
├── docs/
│   ├── a3/                      ERD, CRD (draw.io + PNG), report source + PDF
│   ├── midterm/                 final CRD, use-case and sequence diagrams (draw.io + PNG),
│   │                            report source + PDF, slides (PPTX + PDF),
│   │                            evidence/ (recorded outputs), screenshots/ (terminal)
│   ├── build_reports.py         builds both PDF reports from the HTML templates
│   └── defense_notes.md         short defense cheat sheet
├── data/
│   ├── generate_data.js         deterministic generator (no dependencies)
│   ├── load_submissions_insert_many.js   loads submissions with insertMany
│   ├── check_references.js      $lookup orphan check for every reference
│   ├── repair_course_copies.js  finds and fixes copied course titles after a failed rename
│   ├── import/*.json            Extended JSON generated dataset (mongoimport + insertMany)
│   └── samples/*.json           one sample document per collection (A3 / final schema)
├── schema/
│   └── create_collections.js    collections, $jsonSchema validators (strict/error), indexes
├── queries/midterm/
│   └── q01_….js … q10_….js      ten queries, one per file, each tied to a workload operation
└── app/
    ├── package.json, package-lock.json
    ├── db.js                    shared connection helper (reads MONGODB_URI from env)
    ├── dashboard.js             read query  — workload op 1 (student dashboard)
    └── submit_assignment.js     write query — workload op 2 (submit an assignment)
```

## Prerequisites

Tested with:

| Tool | Version |
|---|---|
| MongoDB Community Server (`mongod`) | 9.0.9 (requirements: 8.x or newer) |
| `mongosh` | 2.14.3 |
| `mongoimport` | 100.20.1 |
| Node.js | v26.15.0 (18+ works) |
| npm | 11.21.3 |

No other packages are needed for the database. The data generator uses only Node.js built-ins. (Python 3 and Google Chrome are used only to rebuild the PDF reports.)

## Rebuild the database from scratch (empty MongoDB)

All commands are run from the repository root in **bash** (in fish, type `bash` first: `set -a` and the `for` loops below are bash syntax). **Order matters**; a full rebuild takes about 20 seconds.

### 1. Clone and start MongoDB

```bash
git clone https://github.com/Ziyadin23/nosql-university-platform.git
cd nosql-university-platform

mkdir -p /tmp/mongodata
mongod --dbpath /tmp/mongodata --port 27017 --bind_ip 127.0.0.1 --fork --logpath /tmp/mongod.log
```

(If MongoDB already runs as a service on `127.0.0.1:27017`, skip the `mongod` line.)

### 2. Configure the connection string

```bash
cp .env.example .env          # never commit .env
set -a; source .env; set +a   # exports MONGODB_URI for mongosh / mongoimport
echo "$MONGODB_URI"           # mongodb://127.0.0.1:27017/university_platform
```

### 3. Create collections, validators and indexes

```bash
mongosh "$MONGODB_URI" --quiet --file schema/create_collections.js
```

The script drops and recreates the seven collections of the database, attaches a `$jsonSchema` validator (`validationLevel: "strict"`, `validationAction: "error"`) to each one and creates the planned indexes.

### 4. Generate the dataset

```bash
node data/generate_data.js
```

Writes `data/import/*.json` in MongoDB Extended JSON (`$oid`, `$date`). The generator is seeded, so every run produces exactly the same 40 instructors, 250 students, 80 courses, 607 assignments, 392 announcements, 1,263 enrollments and 5,870 submissions (dates from September to December 2026).

### 5. Load six collections with mongoimport

```bash
for c in instructors students courses assignments announcements enrollments; do
  mongoimport --uri "$MONGODB_URI" --collection "$c" --file "data/import/$c.json" --jsonArray
done
```

Do **not** pass `--drop` to `mongoimport`: it would drop the collection together with its validator. The collections are already empty after step 3.

### 6. Load submissions with insertMany

```bash
mongosh "$MONGODB_URI" --quiet --file data/load_submissions_insert_many.js
```

### 7. Check that every reference is valid

```bash
mongosh "$MONGODB_URI" --quiet --file data/check_references.js
```

Expected: `TOTAL ORPHANS: 0` and the collection counts (submissions 5,870; enrollments 1,263; assignments 607; announcements 392; students 250; courses 80; instructors 40).

### 8. Run the ten queries (in order)

```bash
for f in queries/midterm/q*.js; do
  echo "=== $f"
  mongosh "$MONGODB_URI" --quiet --file "$f"
done
```

Run them on a freshly rebuilt database and in numeric order: `q01`, `q02`, `q07`, `q08` and `q09` write data (their fixed `_id`s and counts assume the clean dataset); `q03`–`q06` and `q10` read it. The recorded outputs are in `docs/midterm/evidence/q01.txt … q10.txt`; terminal screenshots of the same run are in `docs/midterm/screenshots/`.

### 9. Rejected insert demo (validators)

```bash
mongosh "$MONGODB_URI" --quiet --file docs/midterm/evidence/rejected_insert.js
```

All three inserts are rejected by the validators (six announcements; grade 120 with a wrong status; 60 points out of 50). The recorded errors are in `docs/midterm/evidence/rejected_insert.txt`.

### Repair check for copied course titles (optional)

```bash
mongosh "$MONGODB_URI" --quiet --file data/repair_course_copies.js
```

`q08` renames a course in four collections without a transaction. If it stops halfway, this script finds the copies with the old title and fixes them. With consistent data it prints `TOTAL FIXED: 0`.

### 10. Run the Node.js application (read + write)

```bash
cd app
npm install
npm run dashboard        # read  — workload op 1, student STU-2023-00101
npm run submit           # write — workload op 2, inserts one submission and $inc the counter
cd ..
```

A submission after the deadline gets the status `late`; after three attempts the script takes the next open assignment. The scripts read `MONGODB_URI` from `../.env` via `node --env-file=../.env`.

### Clean rebuild

```bash
mongosh "$MONGODB_URI" --quiet --eval 'db.dropDatabase()'
# then repeat steps 3–10
```

## Collection overview

| Collection | Documents | Validator highlights | Main indexes |
|---|---:|---|---|
| `instructors` | 40 | unique `employeeId`/`email`, enum department/title | unique `{employeeId}`, unique `{email}` |
| `students` | 250 | `studentNo` pattern, `group` pattern, enum program, year 1–5 | unique `{studentNo}`, unique `{email}` |
| `courses` | 80 | embedded `instructor` object, `announcements` **maxItems 5**, rating 0–5 | unique `{code, semester}`, `{department, semester, status}`, `{"instructor._id"}` |
| `assignments` | 607 | embedded `course` snapshot, `stats` object, maxPoints 1–200 | `{"course._id", dueAt}` |
| `announcements` | 392 | embedded course/author, title/body length limits | `{"course._id", publishedAt:-1}` |
| `enrollments` | 1,263 | embedded student/course snapshots, `recentGrades` **maxItems 5**, grade/progress 0–100 | unique `{"student._id","course._id"}`, `{"student._id",status}`, `{"course._id",status}` |
| `submissions` | 5,870 | embedded assignment/course/student snapshots, `attachments` **maxItems 5**, status enum, score ≤ `assignment.maxPoints` | `{"assignment._id",status,submittedAt}`, `{"student._id",submittedAt:-1}`, `{"course._id",submittedAt:-1}` |

## Queries (`queries/midterm/`)

| File | Workload op | What it demonstrates |
|---|---|---|
| `q01_insert_one_submission.js` | 2 | `insertOne` + `$inc` of the assignment counter |
| `q02_insert_many_enrollments.js` | 8 | `insertMany` + `$inc` of `enrolledCount` |
| `q03_student_dashboard.js` | 1 | one `find` on `enrollments`, projection, `$slice`, sort |
| `q04_grading_queue.js` | 3 | filter on embedded `assignment._id`, `$in`, `$lte`, sort + limit |
| `q05_course_catalog_logic.js` | 6 | `$and`, `$or`, `$in`, `$gt`, `$ne`, `$nor`, `$not`, sort + limit |
| `q06_course_roster_lookup.js` | 7 | `$lookup` following `enrollment.student._id → students._id` |
| `q07_grade_submission_set_inc.js` | 5 | `$set` a grade, `$inc` completed counter, `$push` + `$slice` recent grades, new averages |
| `q08_rename_course_update_copies.js` | 11 | consistent update of Extended Reference copies (4 collections) |
| `q09_delete_dropped_enrollment.js` | 8 | `findOneAndDelete` + `$inc` the course counter |
| `q10_my_submission_history.js` | 10 | reference read by `student._id`, projection, sort, limit |

## Notes

- `.env` is ignored by git; only `.env.example` with a placeholder is committed.
- `data/samples/*.json` hold one document per collection in Extended JSON; they pass the final validators and can be checked with `mongoimport --uri "$MONGODB_URI" --collection courses --file data/samples/courses.json` on an empty database (without `--drop`).
- Data is synthetic; no real personal data is used.
- Reports: `A3_Kudaibergenuly_Ziyadinkhan_SE-2501.pdf` and `Midterm_Kudaibergenuly_Utegen_SE-2501.pdf`. To change a report, edit `docs/a3/report.template.html` or `docs/midterm/report.template.html` and run `python3 docs/build_reports.py`.
- Slides: `docs/midterm/Midterm_Slides_Kudaibergenuly_Utegen_SE-2501.pptx` (and PDF).
