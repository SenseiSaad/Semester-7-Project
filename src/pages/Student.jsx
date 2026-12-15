import { useState } from 'react';
import * as S from '../logic/store.js';
import { RULES } from '../logic/discrete.js';
import { Burst, Check, Dots, Pill, Ring, fmt, toneOf } from '../ui.jsx';

export default function Student({ db, me, act, toast }) {
  const courses = db.courses.filter((c) => db.enrolled[c.id].includes(me.id));
  return (
    <>
      <section className="hello">
        <h2>Hi {me.name.split(' ')[0]} <span className="wave">👋</span></h2>
        <p className="sub">{me.roll} · {courses.length} courses</p>
      </section>
      <div className="grid">
        {courses.map((c, i) => <CourseCard key={c.id} db={db} c={c} me={me} act={act} toast={toast} i={i} />)}
      </div>
    </>
  );
}

function CourseCard({ db, c, me, act, toast, i }) {
  const r = S.report(db, c.id, me.id);
  const live = S.openSession(db, c.id);
  const myMark = live?.marks[me.id];
  const [code, setCode] = useState('');
  const [burst, setBurst] = useState(false);
  const [open, setOpen] = useState(false);

  const submit = (e) => {
    e.preventDefault();
    const res = act((d) => S.checkIn(d, c.id, me.id, code));
    if (!res.ok) { toast(res.error, 'bad'); return; }
    setCode('');
    setBurst(true); setTimeout(() => setBurst(false), 900);
    toast(res.mark === 'P' ? 'Checked in. You are present ✓' : 'Checked in late (half a class)', res.mark === 'P' ? 'good' : 'warn');
  };

  const request = () => {
    const res = act((d) => S.requestCompensation(d, c.id, me.id));
    toast(res.ok ? 'Request sent to your instructor' : res.error, res.ok ? 'good' : 'bad');
  };

  return (
    <article className="card course" style={{ '--i': i }}>
      <div className="course-head">
        <div>
          <small className="code">{c.code}</small>
          <h3>{c.name}</h3>
          <div className="badges">
            <Pill status={r.status} />
            {r.star && <span className="pill gold">★ Star</span>}
            {r.bonus > 0 && <span className="pill violet">🔥 +{r.bonus} bonus</span>}
          </div>
        </div>
        <Ring pct={r.pct} tone={toneOf(r.status)} />
      </div>

      {live && (
        <div className={`live ${myMark ? 'done' : ''}`}>
          <Burst show={burst} />
          <span className="pulse" />
          {myMark && myMark !== 'A' ? (
            <p><b>Class is live.</b> You are marked {myMark === 'P' ? 'present' : 'late'}.</p>
          ) : (
            <form onSubmit={submit} className="checkin">
              <label htmlFor={`code-${c.id}`}><b>Class is live.</b> Enter the code on the board</label>
              <div className="row">
                <input id={`code-${c.id}`} className="field code-in" inputMode="numeric" maxLength={4} placeholder="0000"
                  value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} />
                <button className="btn primary" disabled={code.length !== 4}>Check in</button>
              </div>
            </form>
          )}
        </div>
      )}

      <Dots seq={r.seq} />
      <div className="stats">
        <div><b>{r.n}</b><small>classes</small></div>
        <div><b>{r.seq.filter((m) => m === 'A').length}</b><small>absent</small></div>
        <div><b>{r.marks}/5</b><small>att. marks</small></div>
        <div><b>{r.score ?? '—'}</b><small>course marks</small></div>
      </div>

      {r.absentStreak >= RULES.warnAbsences && <p className="note warn">⚠ {r.absentStreak} absences in a row. One more class missed is a lot to recover.</p>}

      <button className="link more" onClick={() => setOpen(!open)} aria-expanded={open}>{open ? 'Hide details' : 'Why this result?'}</button>
      {open && (
        <div className="why">
          <ul>
            <li><Check ok={r.atoms.p} /> <span><code>GoodAttendance(you)</code> {fmt(r.pct)} ≥ {RULES.threshold}%</span></li>
            <li><Check ok={r.atoms.q} /> <span><code>GoodMarks(you)</code> {r.score ?? '—'} ≥ {RULES.goodMarks}</span></li>
            <li><Check ok={r.atoms.r} /> <span><code>AboveFloor(you)</code> {fmt(r.pct)} ≥ {RULES.floor}%</span></li>
            <li><Check ok={r.atoms.a} /> <span><code>Approved(you)</code> compensation approved</span></li>
            <li><Check ok={r.n > 0 && !r.seq.includes('A')} /> <span><code>∀k Attended(you, k)</code> never missed a class</span></li>
          </ul>
          <p className="formula">Eligible(you) = p ∨ (q ∧ r ∧ a) = <b className={r.eligible ? 'g' : 'b'}>{r.eligible == null ? '—' : r.eligible ? 'True' : 'False'}</b></p>
          {r.bonus > 0 && <p className="small">Raw {fmt(r.raw)} + {r.bonus} bonus class{r.bonus > 1 ? 'es' : ''} for 5-in-a-row streaks.</p>}
          {r.canRequest && !r.request && <button className="btn primary block" onClick={request}>Request compensation</button>}
          {r.request && <p className={`note ${r.request.status === 'approved' ? 'good' : r.request.status === 'denied' ? 'bad' : 'info'}`}>
            Compensation request: <b>{r.request.status}</b></p>}
          {!r.atoms.p && !r.canRequest && !r.request && <p className="note bad">You need {RULES.goodMarks}+ marks and {RULES.floor}%+ attendance to ask for compensation.</p>}
        </div>
      )}
    </article>
  );
}
