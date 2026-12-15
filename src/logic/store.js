/* store.js — the data and every action a user can take. Plain objects in,
   plain objects out; the React layer saves the result to localStorage. */
import { classSets, evaluate, sequenceOf } from './discrete.js';

const KEY = 'present-app-v1';
export const LATE_AFTER_MIN = 10; // checking in later than this counts as Late

let n = 0;
export const uid = (p) => `${p}${Date.now().toString(36)}${(n++).toString(36)}`;
const code4 = () => String(Math.floor(1000 + Math.random() * 9000));
export const today = () => new Date().toISOString().slice(0, 10);
const daysAgo = (d) => { const t = new Date(); t.setDate(t.getDate() - d); return t.toISOString().slice(0, 10); };

/* ---------- seed ---------- */
const STUDENTS = [
  ['s1', '2023-CS-01', 'Ayesha Khan'],
  ['s2', '2023-CS-02', 'Ali Raza'],
  ['s3', '2023-CS-03', 'Hamza Ali'],
  ['s4', '2023-CS-04', 'Sana Javed'],
  ['s5', '2023-CS-05', 'Usman Tariq'],
  ['s6', '2023-CS-06', 'Zainab Noor'],
  ['s7', '2023-CS-07', 'Kamran Shah'],
  ['s8', '2023-CS-08', 'Hira Malik'],
];

/* One string per student, one letter per past class (oldest first). Chosen so
   every rule shows up on first load: star, streak bonus, late penalty,
   3-absence warning, compensation candidate and short attendance. */
const PATTERNS = {
  c1: {
    s1: 'PPPPPPPPPPPP', // 100%, star, 2 bonus credits
    s2: 'PPPPPLPPPPPP', // star
    s3: 'PPLPPAPPLPPP', // good
    s4: 'PAPPLPPAPPLP', // good, lates cost half a class
    s5: 'PPPPPPPPPAAA', // fine on %, but warned for 3 absences in a row
    s6: 'PPPLAPPAPLPA', // ~67%: short, but good marks → can request compensation
    s7: 'PAAPLAAPAAPA', // short, no compensation (attendance below 65%)
    s8: 'PPAPPPPPLPAP', // good
  },
  c2: {
    s1: 'PPPPPPPP', s2: 'PPLPPPAP', s3: 'PPPPPPPP', s4: 'APPAPPLA',
    s5: 'PPPLPPPP', s6: 'PPAPPPPP', s7: 'PAPAPPPA', s8: 'LLPPAPPP',
  },
};
const SCORES = {
  c1: { s1: 92, s2: 88, s3: 74, s4: 69, s5: 81, s6: 86, s7: 58, s8: 77 },
  c2: { s1: 90, s2: 79, s3: 85, s4: 62, s5: 70, s6: 83, s7: 66, s8: 72 },
};

export function seed() {
  const courses = [
    { id: 'c1', code: 'CS-201', name: 'Discrete Structures' },
    { id: 'c2', code: 'CS-215', name: 'Database Systems' },
  ];
  const sessions = [];
  for (const c of courses) {
    const pat = PATTERNS[c.id];
    const len = Object.values(pat)[0].length;
    for (let i = 0; i < len; i++) {
      const marks = {};
      for (const [sid, str] of Object.entries(pat)) marks[sid] = str[i];
      sessions.push({ id: `${c.id}-k${String(i).padStart(2, '0')}`, courseId: c.id, date: daysAgo((len - i) * 3), open: false, marks });
    }
  }
  return {
    instructor: { name: 'Dr. Sara Ahmed' },
    courses,
    students: STUDENTS.map(([id, roll, name]) => ({ id, roll, name })),
    enrolled: { c1: STUDENTS.map((s) => s[0]), c2: STUDENTS.map((s) => s[0]) },
    sessions,
    scores: SCORES,
    requests: [],
  };
}

export function load() {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw); } catch { /* fall through */ }
  return seed();
}
export const save = (db) => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* full or blocked */ } };
export const reset = () => { const db = seed(); save(db); return db; };

/* ---------- reads ---------- */
export const sessionsOf = (db, courseId) => db.sessions.filter((s) => s.courseId === courseId);
export const openSession = (db, courseId) => db.sessions.find((s) => s.courseId === courseId && s.open) || null;
export const studentById = (db, id) => db.students.find((s) => s.id === id);
export const requestOf = (db, courseId, studentId) =>
  [...db.requests].reverse().find((r) => r.courseId === courseId && r.studentId === studentId) || null;

export function report(db, courseId, studentId) {
  const seq = sequenceOf(studentId, sessionsOf(db, courseId));
  const req = requestOf(db, courseId, studentId);
  const score = db.scores[courseId]?.[studentId] ?? null;
  return { seq, score, request: req, ...evaluate({ seq, score, approved: req?.status === 'approved' }) };
}

export const courseReport = (db, courseId) =>
  db.enrolled[courseId].map((id) => ({ student: studentById(db, id), ...report(db, courseId, id) }));

/* ---------- instructor actions ---------- */
export function startClass(db, courseId, now = Date.now()) {
  if (openSession(db, courseId)) return { ok: false, error: 'A class is already running.' };
  const s = { id: uid('k'), courseId, date: today(), open: true, startedAt: now, code: code4(), marks: {} };
  db.sessions.push(s);
  return { ok: true, session: s };
}

const CYCLE = { undefined: 'P', P: 'L', L: 'A', A: 'P' };
export function toggleMark(db, sessionId, studentId) {
  const s = db.sessions.find((x) => x.id === sessionId);
  if (!s) return { ok: false };
  s.marks[studentId] = CYCLE[s.marks[studentId]];
  return { ok: true, mark: s.marks[studentId] };
}

export function setMark(db, sessionId, studentId, mark) {
  const s = db.sessions.find((x) => x.id === sessionId);
  if (!s || !['P', 'L', 'A'].includes(mark)) return { ok: false };
  s.marks[studentId] = mark;
  return { ok: true };
}

export function markAll(db, sessionId, mark = 'P') {
  const s = db.sessions.find((x) => x.id === sessionId);
  if (!s) return { ok: false };
  for (const id of db.enrolled[s.courseId]) if (!s.marks[id]) s.marks[id] = mark;
  return { ok: true };
}

/* Closing a class: everyone in E − P who is still unmarked becomes Absent. */
export function closeClass(db, sessionId) {
  const s = db.sessions.find((x) => x.id === sessionId);
  if (!s || !s.open) return { ok: false };
  const { unmarked } = classSets(db.enrolled[s.courseId], s);
  for (const id of unmarked) s.marks[id] = 'A';
  s.open = false;
  delete s.code;
  return { ok: true, markedAbsent: unmarked.size };
}

export function cancelClass(db, sessionId) {
  db.sessions = db.sessions.filter((x) => !(x.id === sessionId && x.open));
  return { ok: true };
}

export function setScore(db, courseId, studentId, value) {
  const v = value === '' || value == null ? null : Math.max(0, Math.min(100, Math.round(Number(value))));
  db.scores[courseId] = { ...(db.scores[courseId] || {}), [studentId]: Number.isNaN(v) ? null : v };
  return { ok: true };
}

export function decide(db, requestId, approve) {
  const r = db.requests.find((x) => x.id === requestId);
  if (!r || r.status !== 'pending') return { ok: false };
  r.status = approve ? 'approved' : 'denied';
  r.decidedAt = Date.now();
  return { ok: true };
}

export function addStudent(db, { name, roll }, courseIds) {
  name = String(name || '').trim(); roll = String(roll || '').trim().toUpperCase();
  if (!name || !roll) return { ok: false, error: 'Name and roll number are both needed.' };
  if (db.students.some((s) => s.roll === roll)) return { ok: false, error: 'That roll number already exists.' };
  const st = { id: uid('s'), name, roll };
  db.students.push(st);
  for (const c of courseIds) db.enrolled[c] = [...db.enrolled[c], st.id];
  return { ok: true, student: st };
}

/* ---------- student actions ---------- */
export function checkIn(db, courseId, studentId, code, now = Date.now()) {
  const s = openSession(db, courseId);
  if (!s) return { ok: false, error: 'No class is running right now.' };
  if (!db.enrolled[courseId].includes(studentId)) return { ok: false, error: 'You are not enrolled in this course.' };
  if (String(code).trim() !== s.code) return { ok: false, error: 'That code is not right. Check the board.' };
  if (s.marks[studentId] === 'P' || s.marks[studentId] === 'L') return { ok: false, error: 'You are already checked in.' };
  const mark = now - s.startedAt > LATE_AFTER_MIN * 60000 ? 'L' : 'P';
  s.marks[studentId] = mark;
  return { ok: true, mark };
}

export function requestCompensation(db, courseId, studentId, note = '') {
  const r = report(db, courseId, studentId);
  if (!r.canRequest) return { ok: false, error: 'You do not meet the compensation rule.' };
  if (r.request?.status === 'pending') return { ok: false, error: 'Your request is already waiting.' };
  if (r.request?.status === 'denied') return { ok: false, error: 'Your last request was declined.' };
  const req = { id: uid('q'), courseId, studentId, status: 'pending', note: String(note).slice(0, 200), at: Date.now() };
  db.requests.push(req);
  return { ok: true, request: req };
}
