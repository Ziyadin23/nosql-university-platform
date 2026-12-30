// =============================================================================
// University Learning Platform — realistic data generator (Midterm)
// No external dependencies; deterministic (seeded PRNG) so every rebuild gives
// the same dataset.
//
// Run:   node data/generate_data.js
// Output:
//   data/import/{instructors,students,courses,assignments,enrollments,announcements}.json
//        -> loaded with mongoimport (Extended JSON, JSON array)
//   data/import/submissions.json
//        -> loaded with insertMany by data/load_submissions_insert_many.js
//
// Scale: 40 instructors, 250 students, 80 courses, ~640 assignments,
//        ~1,250 enrollments, ~6,000 submissions, ~390 announcements.
// Dates span September–December 2026 (the 2026-Fall semester).
// =============================================================================

'use strict';
const fs = require('fs');
const path = require('path');

const OUT_DIR = path.join(__dirname, 'import');
fs.mkdirSync(OUT_DIR, { recursive: true });

// ---------------------------------------------------------------------------
// Seeded PRNG (mulberry32)
// ---------------------------------------------------------------------------
let seed = 20261210;
function rand() {
  seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
// Weighted choice: pickWeighted([['a', 0.7], ['b', 0.3]])
function pickWeighted(pairs) {
  let r = rand();
  for (const [value, weight] of pairs) { r -= weight; if (r <= 0) return value; }
  return pairs[pairs.length - 1][0];
}
const round1 = (x) => Math.round(x * 10) / 10;
const DAY = 24 * 60 * 60 * 1000;
const REF = new Date('2026-12-10T12:00:00Z'); // "today" of the dataset

function makeId(tag, n) {
  // 16-char base + 2-char collection tag + 6-char counter = 24 hex chars
  return '6718a1c2d4e5f601' + tag + n.toString(16).padStart(6, '0');
}

function addDays(date, days) {
  return new Date(date.getTime() + Math.round(days * DAY));
}
function iso(d) { return d.toISOString(); }

// ---------------------------------------------------------------------------
// Reference data
// ---------------------------------------------------------------------------
const DEPARTMENTS = ['Computer Science', 'Mathematics', 'Physics', 'Economics', 'Humanities', 'Engineering'];
const DEPT_PREFIX = { 'Computer Science': 'CS', 'Mathematics': 'MATH', 'Physics': 'PHYS', 'Economics': 'ECON', 'Humanities': 'HUM', 'Engineering': 'ENG' };
// Share of students per program and per year of study (first years are the largest).
const PROGRAM_WEIGHTS = [['Software Engineering', 0.40], ['Computer Science', 0.25], ['Information Systems', 0.20], ['Data Science', 0.15]];
const YEAR_WEIGHTS = [[1, 0.32], [2, 0.28], [3, 0.22], [4, 0.18]];
const PROGRAM_CODE = { 'Software Engineering': 'SE', 'Computer Science': 'CS', 'Data Science': 'DS', 'Information Systems': 'IS' };
const SEMESTER = '2026-Fall';
const T0 = new Date('2026-09-01T08:00:00Z');

const FEMALE = new Set(['Aigerim', 'Aruzhan', 'Aidana', 'Kamila', 'Madina', 'Zhansaya', 'Dinara', 'Amina', 'Tomiris',
  'Arailym', 'Zhanar', 'Saule', 'Meruyert', 'Ainur', 'Zarina', 'Gulnara', 'Aizhan', 'Dana', 'Asel', 'Togzhan']);
const FIRST = ['Aigerim', 'Dias', 'Alikhan', 'Aruzhan', 'Daniyar', 'Aidana', 'Nursultan', 'Kamila', 'Yerlan', 'Madina',
  'Temirlan', 'Zhansaya', 'Askar', 'Dinara', 'Bekzat', 'Amina', 'Madiyar', 'Tomiris', 'Ruslan', 'Arailym',
  'Sanzhar', 'Asel', 'Nurlan', 'Zhanar', 'Arman', 'Saule', 'Yerzhan', 'Meruyert', 'Bauyrzhan', 'Ainur',
  'Nurbek', 'Zarina', 'Kairat', 'Gulnara', 'Serik', 'Togzhan', 'Talant', 'Aizhan', 'Kuanysh', 'Dana'];
const LAST = ['Sarsenov', 'Nurgaliyev', 'Beketov', 'Amangeldi', 'Tulegenov', 'Kassenov', 'Iskakov', 'Zhumatov',
  'Omarov', 'Abishev', 'Kairatov', 'Sadykov', 'Yermekov', 'Dautov', 'Mukhamedov', 'Baimukhanov',
  'Tolegenov', 'Suleimenov', 'Akhmetov', 'Zhaksylykov', 'Nurpeisov', 'Seitov', 'Kaliyev', 'Rakhimov'];
// Surname in the form that matches the first name: Kassenov / Kassenova.
const surname = (first, last) => (FEMALE.has(first) && /[oe]v$/.test(last) ? last + 'a' : last);

const COURSE_TITLES = {
  'Computer Science': ['Database Systems', 'Algorithms and Data Structures', 'Operating Systems', 'Computer Networks',
    'Software Engineering', 'Machine Learning', 'Web Application Development', 'Distributed Systems',
    'Programming Fundamentals', 'Information Security', 'Cloud Computing', 'Human-Computer Interaction',
    'Data Mining', 'Compilers', 'Computer Architecture'],
  'Mathematics': ['Calculus I', 'Linear Algebra', 'Probability and Statistics', 'Discrete Mathematics',
    'Mathematical Analysis', 'Differential Equations', 'Numerical Methods', 'Abstract Algebra',
    'Graph Theory', 'Optimization Methods', 'Calculus II', 'Complex Analysis', 'Number Theory',
    'Actuarial Mathematics', 'Mathematical Logic'],
  'Physics': ['Mechanics', 'Electromagnetism', 'Thermodynamics', 'Quantum Mechanics', 'Optics',
    'Solid State Physics', 'Nuclear Physics', 'Astrophysics', 'Mathematical Physics',
    'Analog Electronics', 'Experimental Physics', 'Statistical Physics', 'Fluid Dynamics'],
  'Economics': ['Microeconomics', 'Macroeconomics', 'Econometrics', 'International Trade', 'Corporate Finance',
    'Game Theory', 'Development Economics', 'Financial Markets', 'Public Economics', 'Behavioral Economics',
    'Accounting Fundamentals', 'Monetary Policy', 'Industrial Organization'],
  'Humanities': ['Academic Writing', 'History of Kazakhstan', 'Philosophy', 'Ethics in Technology',
    'Sociology', 'Psychology', 'World History', 'Cultural Studies', 'Linguistics', 'Political Science',
    'Critical Thinking', 'Media Studies'],
  'Engineering': ['Engineering Mechanics', 'Materials Science', 'Circuit Analysis', 'CAD Fundamentals',
    'Control Systems', 'Signals and Systems', 'Robotics', 'Manufacturing Processes', 'Engineering Graphics',
    'Thermal Engineering', 'Embedded Systems', 'Project Management'],
};

// ---------------------------------------------------------------------------
// 1. Instructors (40)
// ---------------------------------------------------------------------------
const instructors = [];
const usedInstructorEmails = new Set();
const titlePlan = [
  ...Array(8).fill('Professor'), ...Array(12).fill('Associate Professor'), ...Array(8).fill('Senior Lecturer'),
  ...Array(8).fill('Lecturer'), ...Array(4).fill('Assistant'),
];
for (let i = 0; i < 40; i++) {
  const first = FIRST[(i * 3 + 1) % FIRST.length];
  const last = surname(first, LAST[(i * 5 + 2) % LAST.length]);
  let email = `${first.toLowerCase()}.${last.toLowerCase()}@univ.edu.kz`;
  let suffix = 1;
  while (usedInstructorEmails.has(email)) { email = `${first.toLowerCase()}.${last.toLowerCase()}${suffix++}@univ.edu.kz`; }
  usedInstructorEmails.add(email);
  const dept = DEPARTMENTS[i % DEPARTMENTS.length];
  const title = titlePlan[i];
  const fullName = (title === 'Professor' || title === 'Associate Professor') ? `Dr. ${first} ${last}` : `${first} ${last}`;
  const start = randInt(10, 16);
  instructors.push({
    _id: makeId('01', i),
    employeeId: `EMP-${1001 + i}`,
    fullName,
    email,
    department: dept,
    title,
    officeHours: `${pick(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])} ${start}:00-${start + randInt(1, 2)}:00, room ${randInt(200, 520)}`,
  });
}

// ---------------------------------------------------------------------------
// 2. Students (250)
// ---------------------------------------------------------------------------
const students = [];
const usedStudentEmails = new Set();
for (let i = 0; i < 250; i++) {
  const first = FIRST[(i * 7 + 3) % FIRST.length];
  // The extra shift every 120 students avoids repeating the same name pairs.
  const last = surname(first, LAST[(i * 11 + 5 + Math.floor(i / 120) * 7) % LAST.length]);
  const program = pickWeighted(PROGRAM_WEIGHTS);
  const year = pickWeighted(YEAR_WEIGHTS);
  let email = `${first[0].toLowerCase()}${last.toLowerCase()}${101 + i}@univ.edu.kz`;
  while (usedStudentEmails.has(email)) email = `${first[0].toLowerCase()}${last.toLowerCase()}${900 + i}@univ.edu.kz`;
  usedStudentEmails.add(email);
  const intake = 2027 - year; // first-year students entered in autumn 2026
  students.push({
    _id: makeId('02', i),
    studentNo: `STU-${intake}-${String(101 + i).padStart(5, '0')}`,
    fullName: `${first} ${last}`,
    email,
    program,
    year,
    group: `${PROGRAM_CODE[program]}-${intake % 100}0${randInt(1, 3)}`, // e.g. SE-2501: program, intake year, group number
    createdAt: new Date(Date.UTC(intake, 7, 25, 6, 10, 0)),
  });
}

// ---------------------------------------------------------------------------
// 3. Courses (80)
// ---------------------------------------------------------------------------
let courseCount = 0;
const courses = [];
const coursesByDept = {};
for (const dept of DEPARTMENTS) {
  coursesByDept[dept] = [];
  const titles = COURSE_TITLES[dept];
  titles.forEach((title, j) => {
    const i = courseCount++;
    const code = `${DEPT_PREFIX[dept]}-${101 + j}`;
    const r = rand();
    const status = r < 0.05 ? 'draft' : r < 0.10 ? 'archived' : 'published';
    const deptInstructors = instructors.filter((ins) => ins.department === dept);
    const ins = deptInstructors[j % deptInstructors.length];
    const course = {
      _id: makeId('03', i),
      code,
      title,
      department: dept,
      semester: SEMESTER,
      credits: pick([3, 4, 4, 5, 5, 6]),
      description: `A ${SEMESTER} course for ${dept} students covering the core concepts, weekly practice and a final project.`,
      status,
      instructor: { _id: ins._id, fullName: ins.fullName, title: ins.title },
      announcements: [],
      enrolledCount: 0,
      ratingAvg: 0,
      ratingCount: 0,
      updatedAt: new Date(T0.getTime()),
      schemaVersion: 1,
    };
    courses.push(course);
    coursesByDept[dept].push(course);
  });
}

// ---------------------------------------------------------------------------
// 4. Assignments (6–10 per course, 6–9 for draft/archived)
// ---------------------------------------------------------------------------
const ASSIGNMENT_PATTERNS = [
  ['quiz', 'Quiz 1: Core Concepts', 20], ['homework', 'Homework 1: Fundamentals', 100],
  ['lab', 'Lab 1: Guided Practice', 50], ['quiz', 'Quiz 2: Intermediate Topics', 20],
  ['homework', 'Homework 2: Applied Problems', 100], ['lab', 'Lab 2: Build and Test', 50],
  ['exam', 'Midterm Exam', 100], ['project', 'Course Project: Proposal', 100],
  ['homework', 'Homework 3: Advanced Problems', 100], ['essay', 'Reflection Essay', 50],
  ['project', 'Course Project: Final Delivery', 150], ['exam', 'Final Exam', 100],
];
const assignments = [];
const assignmentsByCourse = new Map();
let assignmentCount = 0;
for (const course of courses) {
  const count = course.status === 'published' ? randInt(6, 10) : randInt(4, 6);
  const offset = randInt(0, 2);
  const list = [];
  for (let k = 0; k < count; k++) {
    const [type, baseTitle, maxPoints] = ASSIGNMENT_PATTERNS[Math.min(k + offset, ASSIGNMENT_PATTERNS.length - 1)];
    const titleBase = baseTitle.replace(/^(Quiz|Homework|Lab|Project) \d+/, `$1 ${k + 1}`)
      .replace('Course Project:', 'Course Project:');
    const title = `${titleBase} — ${course.code}`;
    const dueAt = addDays(T0, 20 + ((k + 1) * 105) / count + randInt(-3, 3));
    const createdAt = new Date(Math.max(T0.getTime(), addDays(dueAt, -randInt(14, 25)).getTime()));
    const status = dueAt.getTime() < REF.getTime() ? 'closed' : 'published';
    const a = {
      _id: makeId('04', assignmentCount++),
      course: { _id: course._id, code: course.code, title: course.title },
      title,
      description: `${type.charAt(0).toUpperCase() + type.slice(1)} for ${course.code}. Submit your work in the LMS before the deadline.`,
      type,
      maxPoints,
      dueAt,
      publishedAt: addDays(createdAt, 1),
      status,
      allowLate: type !== 'exam' ? rand() < 0.7 : false,
      stats: { submissionCount: 0 },
      createdAt,
      schemaVersion: 1,
    };
    assignments.push(a);
    list.push(a);
  }
  assignmentsByCourse.set(course._id, list);
}

// ---------------------------------------------------------------------------
// 5. Announcements (~2–8 per course, full history)
// ---------------------------------------------------------------------------
const announcementTitles = [
  ['Welcome to the course', 'Welcome to {title}! The syllabus, grading policy and lab schedule are published in the LMS.'],
  ['Week 1 materials are online', 'Lecture slides and the practice notebook for Week 1 are available in the course folder.'],
  ['Lab room change', 'This week\'s lab for {code} is moved to room 305 at the usual time.'],
  ['Deadline reminder', 'Reminder: the upcoming assignment of {code} is due at 23:59 on the due date.'],
  ['Midterm schedule', 'The midterm of {title} covers Weeks 1-7. Bring your student ID and arrive 10 minutes early.'],
  ['Extra office hours', 'Additional office hours are scheduled before the final project deadline.'],
  ['Project teams formed', 'Project teams for {code} are formed; check your team channel for the first meeting.'],
  ['Grades published', 'Grades for the latest assignment have been published; check the feedback in the LMS.'],
  ['Final week information', 'Final week schedule for {code}: consultation on Monday, final exam on Thursday.'],
  ['Course evaluation', 'Please complete the anonymous course evaluation before the end of the semester.'],
];
const announcements = [];
let announcementCount = 0;
for (const course of courses) {
  const count = randInt(2, 8);
  const list = [];
  for (let k = 0; k < count; k++) {
    const t = announcementTitles[k % announcementTitles.length];
    const ins = instructors.find((x) => x._id === course.instructor._id);
    const publishedAt = addDays(T0, 3 + ((k + 1) * 95) / count + randInt(-2, 2));
    const a = {
      _id: makeId('07', announcementCount++),
      course: { _id: course._id, code: course.code },
      title: t[0],
      body: t[1].replace('{title}', course.title).replace('{code}', course.code),
      author: { _id: ins._id, fullName: ins.fullName },
      publishedAt,
      pinned: k === count - 1 ? rand() < 0.3 : false,
    };
    announcements.push(a);
    list.push(a);
  }
  course.announcements = list
    .slice()
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 5)
    .map((a) => ({ _id: a._id, title: a.title, body: a.body, publishedAt: a.publishedAt }));
}

// ---------------------------------------------------------------------------
// 6. Enrollments (4–6 per student, Zipf-weighted popular courses)
// ---------------------------------------------------------------------------
const publishedCourses = courses.filter((c) => c.status === 'published');
// Popularity weights: a few popular courses, many rare (Zipf-like 1/rank^0.8)
const weighted = publishedCourses.map((c, idx) => ({ c, w: 1 / Math.pow(idx + 1, 0.8) }));
const totalW = weighted.reduce((s, x) => s + x.w, 0);
function pickCourse() {
  let r = rand() * totalW;
  for (const x of weighted) { r -= x.w; if (r <= 0) return x.c; }
  return weighted[weighted.length - 1].c;
}

const enrollments = [];
const enrollmentByKey = new Map();
const usedPairs = new Set();
let enrollmentCount = 0;
for (const student of students) {
  const target = randInt(4, 6);
  const chosen = new Set();
  let guard = 0;
  while (chosen.size < target && guard++ < 200) chosen.add(pickCourse());
  for (const course of chosen) {
    const key = `${student._id}|${course._id}`;
    if (usedPairs.has(key)) continue;
    usedPairs.add(key);
    const r = rand();
    const status = r < 0.03 ? 'dropped' : r < 0.10 ? 'completed' : 'active';
    const enrolledAt = addDays(T0, randInt(0, 12) + rand() * 0.8);
    const e = {
      _id: makeId('05', enrollmentCount++),
      student: { _id: student._id, studentNo: student.studentNo, fullName: student.fullName },
      course: { _id: course._id, code: course.code, title: course.title },
      semester: SEMESTER,
      status,
      currentGrade: 0,
      progressPct: 0,
      completedAssignments: 0,
      recentGrades: [],
      enrolledAt,
    };
    enrollments.push(e);
    enrollmentByKey.set(key, e);
  }
}

// ---------------------------------------------------------------------------
// 7. Submissions (one per submitted assignment, ~70–75 % of possible)
// ---------------------------------------------------------------------------
const submissions = [];
const assignmentStats = new Map(); // assignmentId -> {count, graded: [scores]}
let submissionCount = 0;

function gradeScore(maxPoints) {
  // Normal distribution, mean 78 %, sd 12 %, clipped to 35–100 %
  let u = 0, v = 0;
  while (u === 0) u = rand();
  while (v === 0) v = rand();
  const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  const pct = Math.min(100, Math.max(35, 78 + z * 12));
  return round1((pct / 100) * maxPoints);
}

const contentSamples = [
  'Completed all tasks from the assignment sheet and documented the solution approach.',
  'Attached the report with the analysis, screenshots of the working solution and a short conclusion.',
  'Implemented the required functionality, tested edge cases and described the results.',
  'Prepared the answer following the rubric: problem statement, method, results and discussion.',
  'The work covers every question of the assignment; references are included at the end.',
];

for (const enr of enrollments) {
  const course = courses.find((c) => c._id === enr.course._id);
  const list = assignmentsByCourse.get(course._id);
  const pSubmit = enr.status === 'dropped' ? 0.35 : enr.status === 'completed' ? 0.95 : 0.82;
  let gradedCount = 0;
  const gradedWorks = [];
  for (const a of list) {
    let submitProb = pSubmit;
    if (a.status === 'published') submitProb *= 0.35; // early submissions before the deadline
    if (rand() > submitProb) continue;

    const late = a.allowLate && rand() < 0.10; // only where the instructor allows it
    const submittedAt = addDays(a.dueAt, late ? randInt(1, 2) + Math.round(rand() * 10) / 24 : -rand() * 6 - 0.1);
    if (submittedAt.getTime() > REF.getTime()) continue; // not submitted yet

    let status = late ? 'late' : 'submitted';
    const gradedPossible = a.status === 'closed' || rand() < 0.3;
    let score, feedback, gradedBy, gradedAt;
    if (gradedPossible && rand() < 0.86) {
      status = 'graded';
      score = gradeScore(a.maxPoints);
      gradedAt = addDays(new Date(Math.max(submittedAt.getTime(), a.dueAt.getTime())), randInt(1, 9));
      if (gradedAt.getTime() > REF.getTime()) gradedAt = new Date(Math.min(addDays(submittedAt, 2).getTime(), REF.getTime()));
      if (rand() < 0.8) feedback = pick([
        'Good work: the main requirements are met, pay attention to the explanation of the results.',
        'Solid solution. The structure is clear; add more detail to the conclusion next time.',
        'Well done. Edge cases are handled correctly and the report is easy to follow.',
        'Accepted with minor remarks: check the formatting of references and submission files.',
        'The core idea is correct, but part of the analysis is missing; see the comments in the attached rubric.',
      ]);
      const ins = instructors.find((x) => x._id === course.instructor._id);
      gradedBy = { _id: ins._id, fullName: ins.fullName };
      gradedCount++;
      gradedWorks.push({ assignmentId: a._id, title: a.title, score, maxPoints: a.maxPoints, submittedAt });
    }
    const sub = {
      _id: makeId('06', submissionCount++),
      assignment: { _id: a._id, title: a.title, maxPoints: a.maxPoints, dueAt: a.dueAt },
      course: { _id: course._id, code: course.code, title: course.title },
      student: { _id: enr.student._id, studentNo: enr.student.studentNo, fullName: enr.student.fullName },
      submittedAt,
      status,
      content: pick(contentSamples),
      attachments: rand() < 0.65 ? [`https://lms.univ.edu.kz/files/${course.code.toLowerCase()}/${a._id.slice(-6).toLowerCase()}/${enr.student.studentNo.toLowerCase()}-attempt1.pdf`] : [],
      attempt: 1,
      schemaVersion: 1,
    };
    if (status === 'graded') {
      sub.score = score;
      if (feedback) sub.feedback = feedback;
      sub.gradedBy = gradedBy;
      sub.gradedAt = gradedAt;
    }
    submissions.push(sub);

    let st = assignmentStats.get(a._id);
    if (!st) { st = { count: 0, graded: [] }; assignmentStats.set(a._id, st); }
    st.count++;
    if (status === 'graded') st.graded.push(score);
  }

  // Compute the enrollment snapshot: latest 5 graded works, weighted average, progress.
  gradedWorks.sort((x, y) => y.submittedAt - x.submittedAt);
  enr.recentGrades = gradedWorks.slice(0, 5).map((g) => ({
    assignmentId: g.assignmentId, title: g.title, score: g.score, maxPoints: g.maxPoints, submittedAt: g.submittedAt,
  }));
  enr.completedAssignments = gradedCount;
  enr.progressPct = Math.round((gradedCount / list.length) * 100);
  if (gradedCount > 0) {
    const earned = gradedWorks.reduce((s, g) => s + g.score, 0);
    const possible = gradedWorks.reduce((s, g) => s + g.maxPoints, 0);
    enr.currentGrade = round1((earned / possible) * 100);
  } else {
    enr.currentGrade = 0;
  }
  // Keep the status coherent with the derived progress.
  if (enr.status === 'completed' && enr.progressPct < 100) enr.status = 'active';
}

// ---------------------------------------------------------------------------
// 8. Derived course fields
// ---------------------------------------------------------------------------
for (const course of courses) {
  const list = assignmentsByCourse.get(course._id);
  for (const a of list) {
    const st = assignmentStats.get(a._id);
    if (st) {
      a.stats.submissionCount = st.count;
      if (st.graded.length > 0) {
        a.stats.avgScore = round1(st.graded.reduce((s, x) => s + x, 0) / st.graded.length);
      }
    }
  }
  course.enrolledCount = enrollments.filter((e) => e.course._id === course._id && e.status === 'active').length;
  if (course.status === 'published') {
    course.ratingCount = randInt(8, 60);
    course.ratingAvg = round1(3.2 + rand() * 1.8);
    if (course.ratingAvg > 5) course.ratingAvg = 5;
  }
  const latest = course.announcements.length
    ? Math.max(...course.announcements.map((a) => a.publishedAt.getTime()))
    : T0.getTime();
  course.updatedAt = new Date(latest);
}

// ---------------------------------------------------------------------------
// 9. Export as MongoDB Extended JSON (arrays for mongoimport / EJSON.parse)
// ---------------------------------------------------------------------------
function toEJSON(v) {
  if (v instanceof Date) return { $date: v.toISOString() };
  if (Array.isArray(v)) return v.map(toEJSON);
  if (v && typeof v === 'object') {
    const out = {};
    for (const [k, val] of Object.entries(v)) {
      if ((k === '_id' || k === 'assignmentId') && typeof val === 'string') {
        out[k] = { $oid: val };
      } else {
        out[k] = toEJSON(val);
      }
    }
    return out;
  }
  return v;
}

function writeJSON(name, docs) {
  const file = path.join(OUT_DIR, name);
  fs.writeFileSync(file, JSON.stringify(docs.map(toEJSON), null, 1));
  console.log(`${String(docs.length).padStart(6)}  ${path.relative(process.cwd(), file)}`);
}

writeJSON('instructors.json', instructors);
writeJSON('students.json', students);
writeJSON('courses.json', courses);
writeJSON('assignments.json', assignments);
writeJSON('announcements.json', announcements);
writeJSON('enrollments.json', enrollments);
writeJSON('submissions.json', submissions);

console.log('\nCounts: instructors=%d students=%d courses=%d assignments=%d enrollments=%d submissions=%d announcements=%d',
  instructors.length, students.length, courses.length, assignments.length, enrollments.length, submissions.length, announcements.length);
const graded = submissions.filter((s) => s.status === 'graded').length;
console.log('Submission statuses: graded=%d submitted/late=%d', graded, submissions.length - graded);
console.log('Submissions per course (top 5):');
const perCourse = {};
for (const s of submissions) perCourse[s.course.code] = (perCourse[s.course.code] || 0) + 1;
Object.entries(perCourse).sort((a, b) => b[1] - a[1]).slice(0, 5).forEach(([c, n]) => console.log('  %s: %d', c, n));
const activeEnr = enrollments.filter((e) => e.status === 'active').length;
console.log('Enrollment statuses: active=%d completed=%d dropped=%d', activeEnr,
  enrollments.filter((e) => e.status === 'completed').length, enrollments.filter((e) => e.status === 'dropped').length);
