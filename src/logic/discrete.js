/* discrete.js — every rule of the system written as a discrete-structures idea.
   Pure functions only: they take plain data and return plain data, so they are
   easy to test and easy to explain in a viva.

   1. SETS        enrolled E, present P, late L, absent A = E − P
   2. RELATION    R ⊆ Students × Classes, shown as a 0 / ½ / 1 matrix
   3. FUNCTIONS   f : {P, L, A} → {1, 0.5, 0}, attendance %, step function for marks
   4. LOGIC       Eligible ≡ p ∨ (q ∧ r ∧ a), rewards and penalties as propositions */

/* ---------- 1. Sets ---------- */
export const union = (A, B) => new Set([...A, ...B]);
export const intersection = (A, B) => new Set([...A].filter((x) => B.has(x)));
export const difference = (A, B) => new Set([...A].filter((x) => !B.has(x)));
export const isSubset = (A, B) => [...A].every((x) => B.has(x));

/* The sets of one class meeting. Unmarked students are not absent until the
   class closes, so A is only E − P once the class is closed. */
export function classSets(enrolled, session) {
  const E = new Set(enrolled);
  const marks = session.marks || {};
  const P = new Set(Object.keys(marks).filter((id) => E.has(id) && (marks[id] === 'P' || marks[id] === 'L')));
  const L = new Set([...P].filter((id) => marks[id] === 'L'));
  const unmarked = difference(E, new Set(Object.keys(marks)));
  const A = session.open ? difference(difference(E, P), unmarked) : difference(E, P);
  return { E, P, L, A, unmarked };
}

/* Students present in EVERY closed class: the intersection P1 ∩ P2 ∩ … ∩ Pn. */
export function alwaysPresent(enrolled, sessions) {
  const closed = sessions.filter((s) => !s.open);
  if (!closed.length) return new Set();
  return closed.map((s) => classSets(enrolled, s).P).reduce(intersection);
}

/* ---------- 2. Relation ---------- */
/* R = {(student, class) | student attended class}. Returned as a matrix:
   rows are students, columns are closed classes, cells are f(mark). */
export function relationMatrix(students, sessions) {
  const closed = sessions.filter((s) => !s.open);
  return {
    cols: closed.map((s) => s.date),
    rows: students.map((st) => ({
      student: st,
      cells: closed.map((s) => weight(s.marks?.[st.id] || 'A')),
    })),
  };
}

/* Once a class closes, R gives every enrolled student exactly one mark, so the
   marking is a total FUNCTION E × Classes → {P, L, A}. This checks that. */
export function isTotalFunction(enrolled, sessions) {
  return sessions.filter((s) => !s.open).every((s) =>
    enrolled.every((id) => ['P', 'L', 'A'].includes(s.marks?.[id])));
}

/* ---------- 3. Functions ---------- */
export const WEIGHT = { P: 1, L: 0.5, A: 0 };
export const weight = (mark) => WEIGHT[mark] ?? 0;

/* The student's marks over closed classes, oldest first: a sequence like P P L A P. */
export function sequenceOf(studentId, sessions) {
  return sessions
    .filter((s) => !s.open)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id))
    .map((s) => s.marks?.[studentId] || 'A');
}

/* Runs of consecutive P (late breaks a streak, it does not end one with a bonus). */
export function runs(seq, mark) {
  const out = [];
  let n = 0;
  for (const m of seq) {
    if (m === mark) n++;
    else { if (n) out.push(n); n = 0; }
  }
  if (n) out.push(n);
  return out;
}

export const currentRun = (seq, mark) => {
  let n = 0;
  for (let i = seq.length - 1; i >= 0 && seq[i] === mark; i--) n++;
  return n;
};

export const STREAK = 5;      // present classes in a row for one bonus credit
export const MAX_BONUS = 2;   // bonus credits are capped

/* bonus = min(2, Σ ⌊run / 5⌋) over runs of P */
export const bonusCredits = (seq) =>
  Math.min(MAX_BONUS, runs(seq, 'P').reduce((a, n) => a + Math.floor(n / STREAK), 0));

/* attendance % = 100 · min(n, Σ f(mark) + bonus) / n */
export function attendance(seq) {
  const n = seq.length;
  if (!n) return { n: 0, points: 0, bonus: 0, raw: null, pct: null };
  const points = seq.reduce((a, m) => a + weight(m), 0);
  const bonus = bonusCredits(seq);
  return {
    n,
    points,
    bonus,
    raw: (points / n) * 100,
    pct: (Math.min(n, points + bonus) / n) * 100,
  };
}

/* Step function g : [0, 100] → {0, 2, 3, 4, 5} for attendance marks out of 5. */
export function attendanceMarks(pct) {
  if (pct == null) return 0;
  if (pct >= 90) return 5;
  if (pct >= 85) return 4;
  if (pct >= 80) return 3;
  if (pct >= 75) return 2;
  return 0;
}

/* ---------- 4. Logic ---------- */
export const RULES = { threshold: 75, goodMarks: 80, floor: 65, star: 90, warnAbsences: 3 };

/* Every verdict is a proposition built from four atoms:
     p : attendance ≥ 75%            q : assessment marks ≥ 80
     r : attendance ≥ 65%            a : instructor approved compensation
   Eligible ≡ p ∨ (q ∧ r ∧ a)
   CanRequest ≡ ¬p ∧ q ∧ r ∧ ¬a
   Warning ≡ ¬p ∨ w     (w : last 3 classes were all absent)
   Star ≡ attendance ≥ 90% ∧ no absences in the last 5 classes */
export function evaluate({ seq, score = null, approved = false, rules = RULES }) {
  const att = attendance(seq);
  const pct = att.pct;
  const has = pct != null;
  const p = has && pct >= rules.threshold;
  const q = score != null && score >= rules.goodMarks;
  const r = has && pct >= rules.floor;
  const a = Boolean(approved);
  const w = currentRun(seq, 'A') >= rules.warnAbsences;
  const eligible = p || (q && r && a);
  return {
    ...att,
    atoms: { p, q, r, a, w },
    eligible: has ? eligible : null,
    compensated: !p && eligible,
    canRequest: !p && q && r && !a,
    warning: has && (!p || w),
    absentStreak: currentRun(seq, 'A'),
    star: has && pct >= rules.star && !seq.slice(-5).includes('A'),
    marks: attendanceMarks(pct),
    status: !has ? 'new' : !eligible ? 'short' : !p ? 'compensated' : w ? 'warning' : pct >= rules.star ? 'great' : 'good',
  };
}

/* Truth table for Eligible ≡ p ∨ (q ∧ r ∧ a): 2⁴ = 16 rows. */
export function truthTable() {
  const rows = [];
  for (let i = 15; i >= 0; i--) {
    const p = Boolean(i & 8), q = Boolean(i & 4), r = Boolean(i & 2), a = Boolean(i & 1);
    rows.push({ p, q, r, a, value: p || (q && r && a) });
  }
  return rows;
}

/* ---------- 5. Predicates and quantifiers ---------- */
/* A predicate is a statement with a blank: Short(x) is true or false once you
   put a student in for x. A quantifier asks the question for a whole domain.
     ∀x P(x)  "for all":    true when no x fails. Shows the counterexamples.
     ∃x P(x)  "there exists": true when at least one x passes. Shows the witnesses. */
export function forAll(domain, P) {
  const counterexamples = domain.filter((x) => !P(x));
  return { value: counterexamples.length === 0, counterexamples };
}
export function exists(domain, P) {
  const witnesses = domain.filter((x) => P(x));
  return { value: witnesses.length > 0, witnesses };
}

/* Attended(s, k): student s was present or late in closed class k. */
export const attended = (s, k) => !k.open && (k.marks?.[s] === 'P' || k.marks?.[s] === 'L');

/* The five class-wide questions. E is the enrolled students, K the closed
   classes, ev(s) the evaluate() result for student s. */
export function classQuestions(E, sessions, ev) {
  const K = sessions.filter((k) => !k.open);
  const eligible = (s) => ev(s).eligible === true;
  const short = (s) => ev(s).eligible === false;
  return [
    {
      id: 'allEligible',
      formula: '∀s ∈ E : Eligible(s)',
      plain: 'Can every student sit the final exam?',
      kind: 'forall',
      ...forAll(E, eligible),
    },
    {
      id: 'someShort',
      formula: '∃s ∈ E : Short(s)',
      plain: 'Is at least one student short of attendance?',
      kind: 'exists',
      ...exists(E, short),
    },
    {
      id: 'perfect',
      formula: '∃s ∈ E ∀k ∈ K : Attended(s, k)',
      plain: 'Did someone come to every single class?',
      kind: 'exists',
      ...exists(E, (s) => K.length > 0 && forAll(K, (k) => attended(s, k)).value),
    },
    {
      id: 'everyoneOnce',
      formula: '∀s ∈ E ∃k ∈ K : Attended(s, k)',
      plain: 'Did every student come at least once?',
      kind: 'forall',
      ...forAll(E, (s) => exists(K, (k) => attended(s, k)).value),
    },
    {
      id: 'fullHouse',
      formula: '∃k ∈ K ∀s ∈ E : Attended(s, k)',
      plain: 'Was there a class where everyone showed up?',
      kind: 'exists',
      classes: true,
      ...exists(K, (k) => forAll(E, (s) => attended(s, k)).value),
    },
  ];
}

/* Properties of the attendance relation R ⊆ E × K, read straight off the data. */
export function relationFacts(E, sessions) {
  const K = sessions.filter((k) => !k.open);
  const pairs = [];
  for (const k of K) for (const s of E) if (attended(s, k)) pairs.push([s, k.id]);
  const perStudent = E.map((s) => pairs.filter((p) => p[0] === s).length);
  const perClass = K.map((k) => pairs.filter((p) => p[1] === k.id).length);
  return {
    pairs,
    size: pairs.length,
    possible: E.length * K.length,
    manyClassesPerStudent: perStudent.some((n) => n > 1),
    manyStudentsPerClass: perClass.some((n) => n > 1),
  };
}
