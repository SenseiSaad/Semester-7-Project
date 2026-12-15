import { useState } from 'react';
import * as S from '../logic/store.js';
import { classSets, classQuestions } from '../logic/discrete.js';
import { Dots, Pill, Ring, fmt, toneOf } from '../ui.jsx';

export default function Instructor({ db, act, toast, onReset }) {
  const [cid, setCid] = useState(db.courses[0].id);
  const course = db.courses.find((c) => c.id === cid);
  const rows = S.courseReport(db, cid);
  const withPct = rows.filter((r) => r.pct != null);
  const avg = withPct.length ? withPct.reduce((a, r) => a + r.pct, 0) / withPct.length : null;
  const pending = db.requests.filter((q) => q.courseId === cid && q.status === 'pending');

  return (
    <>
      <section className="hello">
        <h2>Good day, {db.instructor.name}</h2>
        <div className="seg" role="tablist">
          {db.courses.map((c) => (
            <button key={c.id} role="tab" aria-selected={c.id === cid} className={c.id === cid ? 'on' : ''} onClick={() => setCid(c.id)}>
              {c.code}{db.requests.some((q) => q.courseId === c.id && q.status === 'pending') && <i className="badge-dot" />}
            </button>
          ))}
        </div>
      </section>

      <div className="kpis" key={cid}>
        <div className="kpi" style={{ '--i': 0 }}><Ring pct={avg} size={56} stroke={6} tone="info" /><div><b>Average</b><small>{course.name}</small></div></div>
        <div className="kpi" style={{ '--i': 1 }}><span className="num g">{rows.filter((r) => r.eligible).length}</span><div><b>Eligible</b><small>for the final exam</small></div></div>
        <div className="kpi" style={{ '--i': 2 }}><span className="num b">{rows.filter((r) => r.eligible === false).length}</span><div><b>Short</b><small>below the line</small></div></div>
        <div className="kpi" style={{ '--i': 3 }}><span className="num w">{rows.filter((r) => r.atoms.w).length}</span><div><b>Warnings</b><small>3 absences in a row</small></div></div>
      </div>

      <LiveClass db={db} cid={cid} act={act} toast={toast} />

      <ClassCheck db={db} cid={cid} />

      {pending.length > 0 && (
        <section className="card" style={{ '--i': 1 }}>
          <h3 className="h">Compensation requests <span className="count">{pending.length}</span></h3>
          {pending.map((q) => {
            const r = rows.find((x) => x.student.id === q.studentId);
            return (
              <div key={q.id} className="req">
                <div><b>{r.student.name}</b><small>{fmt(r.pct)} attendance · {r.score} marks</small></div>
                <div className="row">
                  <button className="btn ghost" onClick={() => { act((d) => S.decide(d, q.id, false)); toast('Request declined'); }}>Decline</button>
                  <button className="btn primary" onClick={() => { act((d) => S.decide(d, q.id, true)); toast(`${r.student.name.split(' ')[0]} is now eligible`, 'good'); }}>Approve</button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      <Roster db={db} cid={cid} rows={rows} act={act} toast={toast} />

      <p className="center"><button className="link" onClick={onReset}>Restore demo data</button></p>
    </>
  );
}

function LiveClass({ db, cid, act, toast }) {
  const live = S.openSession(db, cid);
  if (!live) {
    return (
      <section className="card start" style={{ '--i': 0 }}>
        <div>
          <h3>No class running</h3>
          <p className="sub">Start one to get a 4-digit code. Students type it to check in.</p>
        </div>
        <button className="btn primary lg" onClick={() => { act((d) => S.startClass(d, cid)); toast('Class started', 'good'); }}>Start class</button>
      </section>
    );
  }
  const enrolled = db.enrolled[cid];
  const { P, unmarked } = classSets(enrolled, live);
  const pct = (P.size / enrolled.length) * 100;

  const end = () => {
    const res = act((d) => S.closeClass(d, live.id));
    toast(res.markedAbsent ? `Class closed. ${res.markedAbsent} unmarked marked absent (E − P)` : 'Class closed', 'good');
  };

  return (
    <section className="card livecard" style={{ '--i': 0 }}>
      <div className="live-top">
        <div>
          <span className="pulse" /> <b>Live</b> <small className="sub">since {new Date(live.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small>
          <p className="sub">Show this code. After {S.LATE_AFTER_MIN} minutes check-ins count as late.</p>
        </div>
        <div className="bigcode" aria-label={`Code ${live.code}`}>
          {live.code.split('').map((d, i) => <span key={i} style={{ '--i': i }}>{d}</span>)}
        </div>
      </div>
      <div className="bar"><span style={{ width: `${pct}%` }} /></div>
      <p className="small">{P.size} of {enrolled.length} here · {unmarked.size} not marked yet · tap a name to cycle Present → Late → Absent</p>
      <div className="chips">
        {enrolled.map((id) => {
          const st = S.studentById(db, id);
          const m = live.marks[id];
          return (
            <button key={id} className={`chip m${m || 'none'}`} onClick={() => act((d) => S.toggleMark(d, live.id, id))}>
              <span className="mk">{m || '·'}</span>{st.name}
            </button>
          );
        })}
      </div>
      <div className="row end">
        <button className="btn ghost" onClick={() => { act((d) => S.cancelClass(d, live.id)); toast('Class cancelled'); }}>Cancel</button>
        <button className="btn ghost" onClick={() => act((d) => S.markAll(d, live.id, 'P'))} disabled={!unmarked.size}>Mark rest present</button>
        <button className="btn primary" onClick={end}>End class</button>
      </div>
    </section>
  );
}

function Roster({ db, cid, rows, act, toast }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', roll: '' });
  const add = (e) => {
    e.preventDefault();
    const res = act((d) => S.addStudent(d, form, [cid]));
    if (!res.ok) return toast(res.error, 'bad');
    toast(`${res.student.name} added`, 'good');
    setForm({ name: '', roll: '' }); setAdding(false);
  };

  return (
    <section className="card" style={{ '--i': 2 }}>
      <h3 className="h">Students <span className="count">{rows.length}</span></h3>
      <div className="roster">
        {rows.map((r, i) => (
          <div key={r.student.id} className="srow" style={{ '--i': i }}>
            <Ring pct={r.pct} size={44} stroke={5} tone={toneOf(r.status)} />
            <div className="who">
              <b>{r.student.name} {r.star && <span title="Star: 90%+ and no recent absence">★</span>} {r.bonus > 0 && <span title={`${r.bonus} streak bonus`}>🔥</span>}</b>
              <small>{r.student.roll}</small>
              <Dots seq={r.seq} max={12} />
            </div>
            <Pill status={r.status} />
            <label className="score" title="Course marks out of 100">
              <input type="number" min="0" max="100" inputMode="numeric" value={r.score ?? ''} placeholder="—"
                onChange={(e) => act((d) => S.setScore(d, cid, r.student.id, e.target.value))} />
              <small>marks</small>
            </label>
          </div>
        ))}
      </div>
      {adding ? (
        <form className="row add" onSubmit={add}>
          <input className="field" placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoFocus />
          <input className="field" placeholder="Roll no." value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} />
          <button className="btn primary">Add</button>
          <button type="button" className="btn ghost" onClick={() => setAdding(false)}>Cancel</button>
        </form>
      ) : (
        <button className="link" onClick={() => setAdding(true)}>+ Add a student</button>
      )}
    </section>
  );
}

/* Quick answers to the class-wide quantifier questions. */
function ClassCheck({ db, cid }) {
  const qs = classQuestions(db.enrolled[cid], S.sessionsOf(db, cid), (id) => S.report(db, cid, id))
    .filter((q) => ['allEligible', 'someShort', 'perfect'].includes(q.id));
  const first = (id) => S.studentById(db, id)?.name.split(' ')[0];
  return (
    <section className="card" style={{ '--i': 1 }}>
      <h3 className="h">Class check <small>∀ / ∃ over all students</small></h3>
      <div className="checks">
        {qs.map((q) => {
          const who = (q.kind === 'forall' ? q.counterexamples : q.witnesses).map(first);
          return (
            <div key={q.id} className="check">
              <span className={`qk ${q.kind}`}>{q.kind === 'forall' ? '∀' : '∃'}</span>
              <span className="txt">{q.plain}
                {who.length > 0 && <small>{q.kind === 'forall' ? 'Not yet: ' : 'Yes: '}{who.join(', ')}</small>}
              </span>
              <b className={`tf ${q.value ? 'yes' : 'no'}`}>{q.value ? 'Yes' : 'No'}</b>
            </div>
          );
        })}
      </div>
    </section>
  );
}
