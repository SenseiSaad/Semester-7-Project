import { useState } from 'react';
import * as S from '../logic/store.js';
import {
  RULES, WEIGHT, STREAK, MAX_BONUS, alwaysPresent, classSets, isTotalFunction,
  relationMatrix, truthTable, classQuestions, relationFacts,
} from '../logic/discrete.js';
import { fmt } from '../ui.jsx';

const T = (b) => <span className={b ? 'g' : 'b'}>{b ? 'T' : 'F'}</span>;
const TF = ({ v }) => <b className={`tf ${v ? 'yes' : 'no'}`}>{v ? 'True' : 'False'}</b>;

export default function Concepts({ db, who }) {
  const classes = S.classesOf(db, who);
  const [cidRaw, setCid] = useState(classes[0]?.id);
  const cid = classes.some((c) => c.id === cidRaw) ? cidRaw : classes[0]?.id;
  const [pick, setPick] = useState(who.role === 'student' ? who.id : 's6');
  if (!cid) return <section className="hello"><h2>How it works</h2><p className="sub">No classes yet.</p></section>;
  const enrolled = db.enrolled[cid];
  if (!enrolled.length) return <section className="hello"><h2>How it works</h2><p className="sub">This class has no students yet.</p></section>;
  const sid = enrolled.includes(pick) ? pick : enrolled[0];
  const sessions = S.sessionsOf(db, cid);
  const first = (id) => S.studentById(db, id)?.name.split(' ')[0];
  const ev = (id) => S.report(db, cid, id);
  const me = ev(sid);
  const closed = sessions.filter((s) => !s.open).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  const classNo = (k) => closed.findIndex((x) => x.id === k.id) + 1;

  const latest = S.openSession(db, cid) || closed[closed.length - 1];
  const sets = latest ? classSets(enrolled, latest) : null;
  const always = alwaysPresent(enrolled, sessions);
  const questions = classQuestions(enrolled, sessions, ev);
  const facts = relationFacts(enrolled, sessions);
  const matrix = relationMatrix(enrolled.map((id) => S.studentById(db, id)), closed);
  const absences = me.seq.filter((m) => m === 'A').length;

  return (
    <>
      <section className="hello">
        <div>
          <h2>How it works</h2>
          <p className="sub">Student Attendance and Exam Eligibility Checker, built on predicates, quantifiers and relations. Every value below comes from the live register.</p>
        </div>
        <div className="seg">
          {classes.map((c) => <button key={c.id} className={c.id === cid ? 'on' : ''} onClick={() => setCid(c.id)}>{S.classLabel(c)}</button>)}
        </div>
      </section>

      <div className="rules">
        {[
          ['✅', 'Marking', `Present = 1 class, Late = ½, Absent = 0. Late means checking in after ${S.LATE_AFTER_MIN} minutes.`],
          ['⚠️', 'Penalty', `Below ${RULES.threshold}% you are short and cannot sit the final. ${RULES.warnAbsences} absences in a row raise a warning.`],
          ['🔥', 'Rewards', `${STREAK} presents in a row earn +1 bonus class (max ${MAX_BONUS}). ${RULES.star}%+ with no recent absence earns a ★.`],
          ['🤝', 'Compensation', `Short, but marks ≥ ${RULES.goodMarks} and attendance ≥ ${RULES.floor}%? Ask once. If the teacher approves, you are eligible.`],
        ].map(([ico, h, t], i) => (
          <div className="card rule" key={h} style={{ '--i': i }}><span className="rule-ico">{ico}</span><b>{h}</b><p>{t}</p></div>
        ))}
      </div>

      {/* 1. Predicates */}
      <section className="card concept" style={{ '--i': 0 }}>
        <h3 className="h"><span className="num-badge">1</span> Predicates</h3>
        <p className="plain"><b>In plain words:</b> a predicate is a sentence with a blank, like “___ is short of attendance”. Put a name in the blank and it becomes true or false.</p>
        {who.role !== 'student' && (
          <div className="picker">
            {enrolled.map((id) => <button key={id} className={id === sid ? 'on' : ''} onClick={() => setPick(id)}>{first(id)}</button>)}
          </div>
        )}
        <div className="table-wrap">
          <table className="preds">
            <thead><tr><th>Predicate</th><th>Definition (inequality)</th><th>{first(sid)}</th></tr></thead>
            <tbody>
              <tr><td>Attended(x, k)</td><td>x is marked P or L in class k</td><td>{me.n - absences} of {me.n} classes</td></tr>
              <tr><td>GoodAttendance(x)</td><td>att(x) ≥ {RULES.threshold}%</td><td>{fmt(me.pct)} → <TF v={me.atoms.p} /></td></tr>
              <tr><td>GoodMarks(x)</td><td>marks(x) ≥ {RULES.goodMarks}</td><td>{me.score ?? '—'} → <TF v={me.atoms.q} /></td></tr>
              <tr><td>AboveFloor(x)</td><td>att(x) ≥ {RULES.floor}%</td><td><TF v={me.atoms.r} /></td></tr>
              <tr><td>Approved(x)</td><td>teacher approved compensation</td><td><TF v={me.atoms.a} /></td></tr>
              <tr className="em"><td>Eligible(x)</td><td>GoodAttendance(x) ∨ (GoodMarks(x) ∧ AboveFloor(x) ∧ Approved(x))</td><td><TF v={!!me.eligible} /></td></tr>
              <tr><td>Short(x)</td><td>¬Eligible(x)</td><td><TF v={me.eligible === false} /></td></tr>
              <tr><td>Star(x)</td><td>att(x) ≥ {RULES.star}% ∧ no absence in last 5</td><td><TF v={me.star} /></td></tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* 2. Quantifiers */}
      <section className="card concept" style={{ '--i': 1 }}>
        <h3 className="h"><span className="num-badge">2</span> Universal ∀ and existential ∃ quantifiers</h3>
        <p className="plain"><b>In plain words:</b> ∀ means “for every one”. One student who fails breaks it, and we show who (a <i>counterexample</i>). ∃ means “at least one”. One student who passes is enough, and we show who (a <i>witness</i>).</p>
        <p className="small">Domains: E = enrolled students ({enrolled.length}), K = closed classes ({closed.length}).</p>
        <div className="qlist">
          {questions.map((q, i) => {
            const list = q.kind === 'forall' ? q.counterexamples : q.witnesses;
            const names = q.classes ? list.map((k) => `Class ${classNo(k)}`) : list.map(first);
            return (
              <div key={q.id} className="q" style={{ '--i': i }}>
                <span className={`qk ${q.kind}`}>{q.kind === 'forall' ? '∀' : '∃'}</span>
                <div className="qbody">
                  <p className="qplain">{q.plain}</p>
                  <code>{q.formula}</code>
                  {names.length > 0 && (
                    <p className="small">{q.kind === 'forall' ? 'Counterexamples' : 'Witnesses'}: {names.slice(0, 6).join(', ')}{names.length > 6 ? ` +${names.length - 6} more` : ''}</p>
                  )}
                </div>
                <TF v={q.value} />
              </div>
            );
          })}
        </div>
        <p className="note info">Negating a quantifier flips it: ¬∀s Eligible(s) ≡ ∃s ¬Eligible(s) ≡ ∃s Short(s). That is why the first two answers are always opposite. The last two use the same words in a different order, and they can give different answers: the order of ∀ and ∃ matters.</p>
      </section>

      {/* 3. Relations */}
      <section className="card concept" style={{ '--i': 2 }}>
        <h3 className="h"><span className="num-badge">3</span> Relations</h3>
        <p className="plain"><b>In plain words:</b> a relation links things from two lists. Here it links students to the classes they came to. Draw it as a grid and you get the register.</p>
        <p className="formula">R = {'{'}(s, k) ∈ E × K | Attended(s, k){'}'}</p>
        <p className="small">
          Sample pairs: {facts.pairs.slice(0, 4).map(([s, k]) => `(${first(s)}, Class ${classNo({ id: k })})`).join(', ')}, …
          &nbsp;|R| = {facts.size} of |E × K| = {facts.possible} possible pairs.
        </p>
        <div className="facts">
          <span className="pill violet">Many-to-many: {facts.manyClassesPerStudent && facts.manyStudentsPerClass ? 'yes' : 'no'}</span>
          <span className="pill violet">Marks form a total function E × K → {'{P, L, A}'}: {isTotalFunction(enrolled, sessions) ? 'yes' : 'no'}</span>
          <span className="pill violet">Enrolled ⊆ Students × Courses</span>
        </div>
        <div className="matrix-wrap">
          <table className="matrix">
            <thead><tr><th />{matrix.cols.map((d, i) => <th key={i} title={d}>{i + 1}</th>)}</tr></thead>
            <tbody>
              {matrix.rows.map((row, ri) => (
                <tr key={row.student.id} className={sid === row.student.id ? 'mine' : ''}>
                  <th>{row.student.name.split(' ')[0]}</th>
                  {row.cells.map((v, i) => <td key={i} className={`c${String(v).replace('.', '')}`} style={{ animationDelay: `${(ri * 12 + i) * 8}ms` }}>{v === 0.5 ? '½' : v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small">1 = present, ½ = late, 0 = absent. A row is one student, a column is one class.</p>
      </section>

      {/* 4. Propositional logic */}
      <section className="card concept" style={{ '--i': 3 }}>
        <h3 className="h"><span className="num-badge">4</span> Propositional logic and the truth table</h3>
        <p className="plain"><b>In plain words:</b> you pass with good attendance, OR with good marks AND not too many absences AND the teacher's OK.</p>
        <p className="sub">p: att ≥ {RULES.threshold}% · q: marks ≥ {RULES.goodMarks} · r: att ≥ {RULES.floor}% · a: approved</p>
        <p className="formula big">Eligible ≡ p ∨ (q ∧ r ∧ a)</p>
        <p className="small">Also: Warning ≡ ¬p ∨ w (w: last {RULES.warnAbsences} classes absent) · CanRequest ≡ ¬p ∧ q ∧ r ∧ ¬a</p>
        <div className="matrix-wrap">
          <table className="truth">
            <thead><tr><th>p</th><th>q</th><th>r</th><th>a</th><th>Eligible</th></tr></thead>
            <tbody>
              {truthTable().map((row, i) => {
                const hit = ['p', 'q', 'r', 'a'].every((k) => row[k] === me.atoms[k]);
                return <tr key={i} className={hit ? 'mine' : ''}><td>{T(row.p)}</td><td>{T(row.q)}</td><td>{T(row.r)}</td><td>{T(row.a)}</td><td>{T(row.value)}{hit && ` ← ${first(sid)}`}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <p className="small">2⁴ = 16 rows, 9 of them true. Rows with p true and r false cannot happen, because 75% ≥ 65% gives p → r.</p>
      </section>

      {/* 5. Sets and functions */}
      <section className="card concept" style={{ '--i': 4 }}>
        <h3 className="h"><span className="num-badge">5</span> Sets and functions</h3>
        <p className="plain"><b>In plain words:</b> sort the class into groups: who is enrolled, who came, who was late, who missed. Then turn marks into a number.</p>
        {sets ? (
          <div className="sets">
            <SetBox label="E · enrolled" ids={[...sets.E]} name={first} />
            <SetBox label="P · present" ids={[...sets.P]} name={first} tone="good" />
            <SetBox label="L ⊆ P · late" ids={[...sets.L]} name={first} tone="warn" />
            <SetBox label="A = E − P" ids={[...sets.A]} name={first} tone="bad" />
          </div>
        ) : <p className="small">No classes yet.</p>}
        <p className="small">{latest?.open ? 'Live class' : `Last class, ${latest?.date ?? ''}`}. |E| = {sets?.E.size ?? 0}, |P| = {sets?.P.size ?? 0}, |A| = {sets?.A.size ?? 0}. “Never missed” = P₁ ∩ … ∩ Pₙ = {always.size ? [...always].map(first).join(', ') : '∅'}</p>
        <div className="fn-grid">
          <div>
            <p className="sub">f : {'{P, L, A}'} → {'{1, ½, 0}'}</p>
            <table className="mini"><tbody>{Object.entries(WEIGHT).map(([k, v]) => <tr key={k}><td>{k}</td><td>↦</td><td>{v === 0.5 ? '½' : v}</td></tr>)}</tbody></table>
            <p className="formula">att = 100 · (Σ f(mark) + bonus) / n</p>
            <p className="formula">bonus = min({MAX_BONUS}, Σ ⌊run / {STREAK}⌋)</p>
          </div>
          <div>
            <p className="sub">Step function g : att → marks out of 5</p>
            <table className="mini"><tbody>
              {[['≥ 90%', 5], ['≥ 85%', 4], ['≥ 80%', 3], ['≥ 75%', 2], ['< 75%', 0]].map(([a, b]) => <tr key={a}><td>{a}</td><td>↦</td><td>{b}</td></tr>)}
            </tbody></table>
          </div>
        </div>
        <p className="note info">{first(sid)}: Σ f = {me.points} over {me.n} classes, bonus {me.bonus} → {fmt(me.pct)} → {me.marks}/5 marks.</p>
      </section>
    </>
  );
}

function SetBox({ label, ids, name, tone = '' }) {
  return (
    <div className={`setbox ${tone}`}>
      <small>{label}</small>
      <div className="members">
        {ids.length ? ids.map((id, i) => <span key={id} style={{ '--i': i }}>{name(id)}</span>) : <em>∅</em>}
      </div>
    </div>
  );
}
