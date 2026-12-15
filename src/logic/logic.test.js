import { describe, it, expect } from 'vitest';
import * as D from './discrete.js';
import * as S from './store.js';

describe('sets', () => {
  it('A = E − P once a class closes', () => {
    const { P, A, L } = D.classSets(['a', 'b', 'c', 'd'], { open: false, marks: { a: 'P', b: 'L', c: 'A' } });
    expect([...P].sort()).toEqual(['a', 'b']);
    expect([...L]).toEqual(['b']);
    expect([...A].sort()).toEqual(['c', 'd']);
    expect(D.isSubset(L, P)).toBe(true);
  });
  it('unmarked students are not absent while the class is open', () => {
    const { A, unmarked } = D.classSets(['a', 'b'], { open: true, marks: { a: 'P' } });
    expect(A.size).toBe(0);
    expect([...unmarked]).toEqual(['b']);
  });
  it('always-present is the intersection of every P', () => {
    const ss = [
      { open: false, marks: { a: 'P', b: 'P' } },
      { open: false, marks: { a: 'P', b: 'A' } },
    ];
    expect([...D.alwaysPresent(['a', 'b'], ss)]).toEqual(['a']);
  });
});

describe('functions', () => {
  it('weights P, L, A as 1, ½, 0', () => {
    expect(D.attendance(['P', 'L', 'A', 'P']).raw).toBe(62.5);
  });
  it('gives one bonus credit per 5 present in a row, capped at 2', () => {
    expect(D.bonusCredits(['P', 'P', 'P', 'P'])).toBe(0);
    expect(D.bonusCredits(Array(5).fill('P'))).toBe(1);
    expect(D.bonusCredits(Array(15).fill('P'))).toBe(2);
    expect(D.bonusCredits(['P', 'P', 'P', 'L', 'P', 'P'])).toBe(0);
  });
  it('never lets bonus push attendance over 100%', () => {
    expect(D.attendance(Array(10).fill('P')).pct).toBe(100);
  });
  it('maps attendance to marks with a step function', () => {
    expect([95, 87, 80, 75, 74.9].map(D.attendanceMarks)).toEqual([5, 4, 3, 2, 0]);
  });
});

describe('logic', () => {
  it('truth table of p ∨ (q ∧ r ∧ a) has 16 rows and 9 true', () => {
    const t = D.truthTable();
    expect(t.length).toBe(16);
    expect(t.filter((r) => r.value).length).toBe(9);
  });
  it('compensation needs good marks, the 65% floor and approval', () => {
    const seq = ['P', 'P', 'A', 'P', 'P', 'A', 'P', 'L', 'A', 'P']; // 65%
    expect(D.evaluate({ seq, score: 85 }).canRequest).toBe(true);
    expect(D.evaluate({ seq, score: 85 }).eligible).toBe(false);
    expect(D.evaluate({ seq, score: 85, approved: true }).eligible).toBe(true);
    expect(D.evaluate({ seq, score: 70 }).canRequest).toBe(false);
  });
  it('three absences in a row is a warning even above 75%', () => {
    const e = D.evaluate({ seq: ['P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'P', 'A', 'A', 'A'] });
    expect(e.eligible).toBe(true);
    expect(e.warning).toBe(true);
    expect(e.status).toBe('warning');
  });
  it('no classes yet means no verdict', () => {
    expect(D.evaluate({ seq: [] }).eligible).toBe(null);
  });
});

describe('seed shows every rule', () => {
  const db = S.seed();
  const r = (id) => S.report(db, 'c1', id);
  it('has the intended cases', () => {
    expect(r('s1').star).toBe(true);
    expect(r('s1').bonus).toBe(2);
    expect(r('s5').status).toBe('warning');
    expect(r('s6').canRequest).toBe(true);
    expect(r('s7').status).toBe('short');
    expect(r('s7').canRequest).toBe(false);
  });
});

describe('class flow', () => {
  it('start → check in → close marks the rest absent', () => {
    const db = S.seed();
    const t0 = 1_000_000;
    const { session } = S.startClass(db, 'c1', t0);
    expect(S.startClass(db, 'c1').ok).toBe(false);
    expect(S.checkIn(db, 'c1', 's1', '0000', t0).ok).toBe(session.code === '0000');
    expect(S.checkIn(db, 'c1', 's2', session.code, t0 + 60000).mark).toBe('P');
    expect(S.checkIn(db, 'c1', 's3', session.code, t0 + 11 * 60000).mark).toBe('L');
    expect(S.checkIn(db, 'c1', 's2', session.code, t0).ok).toBe(false);
    const closed = S.closeClass(db, session.id);
    expect(closed.markedAbsent).toBe(db.enrolled.c1.length - (session.code === '0000' ? 3 : 2));
    expect(D.isTotalFunction(db.enrolled.c1, S.sessionsOf(db, 'c1'))).toBe(true);
    expect(S.checkIn(db, 'c1', 's4', session.code).ok).toBe(false);
  });
  it('compensation request → approve makes the student eligible', () => {
    const db = S.seed();
    const res = S.requestCompensation(db, 'c1', 's6');
    expect(res.ok).toBe(true);
    expect(S.requestCompensation(db, 'c1', 's6').ok).toBe(false);
    expect(S.requestCompensation(db, 'c1', 's7').ok).toBe(false);
    S.decide(db, res.request.id, true);
    const after = S.report(db, 'c1', 's6');
    expect(after.eligible).toBe(true);
    expect(after.status).toBe('compensated');
  });
  it('tapping a name cycles P → L → A → P', () => {
    const db = S.seed();
    const { session } = S.startClass(db, 'c2');
    expect(['P', 'L', 'A', 'P'].map(() => S.toggleMark(db, session.id, 's1').mark)).toEqual(['P', 'L', 'A', 'P']);
  });
  it('saved attendance is locked', () => {
    const db = S.seed();
    const { session } = S.startClass(db, 'c1');
    S.setMark(db, session.id, 's1', 'P');
    expect(S.markRest(db, session.id, 'A').count).toBe(7);
    S.closeClass(db, session.id);
    expect(S.setMark(db, session.id, 's1', 'A').ok).toBe(false);
    expect(S.toggleMark(db, session.id, 's1').ok).toBe(false);
    expect(S.markRest(db, session.id, 'P').ok).toBe(false);
    expect(db.sessions.find((x) => x.id === session.id).marks.s1).toBe('P');
  });
  it('admin adds a teacher and a class, teacher adds students', () => {
    const db = S.seed();
    const { teacher } = S.addTeacher(db, 'Ms. Ayesha');
    expect(S.addTeacher(db, 'ms. ayesha').ok).toBe(false);
    const { course } = S.addClass(db, { code: 'cs-301', name: 'AI', section: 'a', teacherId: teacher.id });
    expect(S.addClass(db, { code: 'CS-301', name: 'AI', section: 'A', teacherId: teacher.id }).ok).toBe(false);
    expect(S.classesOf(db, { role: 'teacher', id: teacher.id }).map((c) => c.id)).toEqual([course.id]);
    expect(S.addStudent(db, { roll: '2023-CS-01' }, course.id).student.id).toBe('s1'); // existing roll
    expect(S.addStudent(db, { roll: '2023-CS-01' }, course.id).ok).toBe(false);
    expect(S.addStudent(db, { roll: 'NEW-1' }, course.id).ok).toBe(false);       // new needs a name
    expect(S.addStudent(db, { roll: 'NEW-1', name: 'Zara' }, course.id).ok).toBe(true);
    expect(db.enrolled[course.id].length).toBe(2);
  });
});

describe('predicates and quantifiers', () => {
  it('∀ returns counterexamples, ∃ returns witnesses', () => {
    expect(D.forAll([2, 4, 5], (x) => x % 2 === 0)).toEqual({ value: false, counterexamples: [5] });
    expect(D.exists([1, 3], (x) => x % 2 === 0)).toEqual({ value: false, witnesses: [] });
    expect(D.forAll([], () => false).value).toBe(true); // empty domain: vacuously true
  });
  it('¬∀s Eligible(s) ≡ ∃s Short(s) (De Morgan for quantifiers)', () => {
    const db = S.seed();
    const q = D.classQuestions(db.enrolled.c1, S.sessionsOf(db, 'c1'), (s) => S.report(db, 'c1', s));
    const all = q.find((x) => x.id === 'allEligible');
    const some = q.find((x) => x.id === 'someShort');
    expect(all.value).toBe(!some.value);
    expect(all.counterexamples).toEqual(some.witnesses);
  });
  it('order of nested quantifiers matters', () => {
    const E = ['a', 'b'];
    const ss = [
      { id: 'k1', open: false, marks: { a: 'P', b: 'A' } },
      { id: 'k2', open: false, marks: { a: 'A', b: 'P' } },
    ];
    const q = Object.fromEntries(D.classQuestions(E, ss, () => ({ eligible: true })).map((x) => [x.id, x.value]));
    expect(q.everyoneOnce).toBe(true);  // ∀s ∃k
    expect(q.fullHouse).toBe(false);    // ∃k ∀s
    expect(q.perfect).toBe(false);      // ∃s ∀k
  });
  it('the attendance relation is many-to-many', () => {
    const db = S.seed();
    const f = D.relationFacts(db.enrolled.c1, S.sessionsOf(db, 'c1'));
    expect(f.manyClassesPerStudent && f.manyStudentsPerClass).toBe(true);
    expect(f.size).toBeLessThan(f.possible);
  });
});
