# Present: Student Attendance and Exam Eligibility Checker

Semester 7 discrete structures project. Topic 9: **predicates, universal and
existential quantifiers, and relations**.

The instructor starts a class and shows a 4-digit code. Students type the code
to check in. The app then works out who may sit the final exam, and every
answer is written as a predicate, a quantified statement or a relation.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # 19 logic tests
npm run build    # static site in dist/
```

## Deploy

Push to GitHub and Vercel builds it. `vercel.json` sets the Vite preset, so no
settings are needed. If the Vercel project still has **Root Directory** set to
`attendance-system` from the old version, clear it under
Settings → Build and Deployment.

Data is saved in the browser (localStorage). To show both roles at once, open
two tabs; they stay in sync. **Restore demo data** on the instructor dashboard
resets everything.

## How to use it

### Instructor

1. Sign in, choose **Instructor**, pick the course.
2. Press **Start class** and write the code on the board.
3. Names turn green as students check in. Tap a name to change it yourself:
   Present → Late → Absent.
4. Press **Mark rest present** if everyone is in, then **End class**. Anyone
   still unmarked becomes Absent (A = E − P).
5. Enter course marks (out of 100) next to each student.
6. Approve or decline compensation requests.
7. **Class check** answers the ∀ and ∃ questions for the course, with names.

### Student

1. Sign in, choose **Student**, pick your name.
2. Each course shows your percentage, status, streak bonus and one dot per class.
3. During a live class, type the code and press **Check in**. After 10 minutes
   it counts as Late.
4. **Why this result?** shows each predicate for you, true or false, and the
   final formula.
5. If you qualify, press **Request compensation**.

## Rules

| Rule | Detail |
|------|--------|
| Marking | Present = 1 class, Late = ½, Absent = 0 |
| Penalty | Under 75%: short, no final exam, 0/5 attendance marks. 3 absences in a row: warning |
| Reward | 5 presents in a row: +1 bonus class (max 2, capped at 100%). 90%+ and no absence in the last 5: ★ |
| Compensation | Short, but marks ≥ 80 and attendance ≥ 65%: one request. Approved means eligible |
| Attendance marks | ≥90% → 5, ≥85% → 4, ≥80% → 3, ≥75% → 2, else 0 |

## The discrete structures

All in `src/logic/discrete.js`, as pure functions with tests.

**Predicates.** Statements about a student x that become true or false once x
is filled in. Each one is an inequality on that student's data.

| Predicate | Meaning |
|-----------|---------|
| Attended(x, k) | x is marked P or L in class k |
| GoodAttendance(x) | att(x) ≥ 75% |
| GoodMarks(x) | marks(x) ≥ 80 |
| AboveFloor(x) | att(x) ≥ 65% |
| Approved(x) | instructor approved compensation |
| Eligible(x) | GoodAttendance(x) ∨ (GoodMarks(x) ∧ AboveFloor(x) ∧ Approved(x)) |
| Short(x) | ¬Eligible(x) |

**Quantifiers.** E is the enrolled students, K the closed classes. `forAll`
returns the counterexamples that make ∀ false; `exists` returns the witnesses
that make ∃ true.

| Statement | Question |
|-----------|----------|
| ∀s ∈ E : Eligible(s) | Can every student sit the final? |
| ∃s ∈ E : Short(s) | Is anyone short? |
| ∃s ∈ E ∀k ∈ K : Attended(s, k) | Did someone attend every class? |
| ∀s ∈ E ∃k ∈ K : Attended(s, k) | Did every student come at least once? |
| ∃k ∈ K ∀s ∈ E : Attended(s, k) | Was there a class with full attendance? |

The first two are always opposite, because ¬∀s Eligible(s) ≡ ∃s ¬Eligible(s).
The last two use the same words in a different order, and the tests show a
case where they disagree.

**Relations.** Attendance is R = {(s, k) ∈ E × K | Attended(s, k)}. Its matrix
(1, ½, 0) is the register. R is many-to-many. Once a class closes, every
student has exactly one mark, so the marking is a total function
E × K → {P, L, A}; `isTotalFunction` checks this. Enrolment is a second
relation, Enrolled ⊆ Students × Courses.

**Propositional logic.** With p, q, r, a for the four predicates above,
Eligible ≡ p ∨ (q ∧ r ∧ a). The app prints the 16-row truth table and
highlights the selected student's row. Also: Warning ≡ ¬p ∨ w and
CanRequest ≡ ¬p ∧ q ∧ r ∧ ¬a.

**Sets and functions.** Each class has enrolled E, present P, late L ⊆ P and
absent A = E − P. "Never missed" is P₁ ∩ … ∩ Pₙ. The weight function
f : {P, L, A} → {1, ½, 0} gives attendance = 100 · (Σ f + bonus) / n, and a step
function turns that into marks out of 5.

## Files

```
src/logic/discrete.js    predicates, quantifiers, relations, logic, sets
src/logic/store.js       demo data and every action
src/logic/logic.test.js  19 tests
src/pages/               Login, Student, Instructor, Concepts ("How it works")
src/ui.jsx, styles.css   ring, dots, toasts, animation, dark mode, mobile layout
```

## Limits

This is a course project. There are no passwords and no server, and data stays
in one browser. The check-in code stands in for a real classroom device.
