import { useState } from 'react';
import * as S from '../logic/store.js';
import { classSets, classQuestions } from '../logic/discrete.js';
import { Dots, Pill, Ring, fmt, toneOf } from '../ui.jsx';

const NAMES = { P: 'Present', L: 'Late', A: 'Absent' };

export default function Instructor({ db, me, act, toast }) {
  const mine = S.classesOf(db, { role: 'teacher', id: me.id });
  const [cid, setCid] = useState(mine[0]?.id);
  const course = mine.find((c) => c.id === cid) || mine[0];

  if (!course) {
    return (
      <section className="hello"><div><h2>Hello, {me.name}</h2><p className="sub">No classes yet. The admin assigns classes to teachers.</p></div></section>
    );
  }
  const id = course.id;
  const rows = S.courseReport(db, id);
  const withPct = rows.filter((r) => r.pct != null);
  const avg = withPct.length ? withPct.reduce((a, r) => a + r.pct, 0) / withPct.length : null;
  const pending = db.requests.filter((q) => q.courseId === id && q.status === 'pending');

  return (
    <>
      <section className="hello">
        <div><h2>Hello, {me.name}</h2><p className="sub">Pick a class, then take today's attendance.</p></div>
      </section>

      <div className="classpick">
        {mine.map((c, i) => {
          const live = S.openSession(db, c.id);
          const waiting = db.requests.some((q) => q.courseId === c.id && q.status === 'pending');
          return (
            <button key={c.id} className={`classcard ${c.id === id ? 'on' : ''}`} style={{ '--i': i }} onClick={() => setCid(c.id)}>
              <b>{S.classLabel(c)}</b>
              <small>{c.name}</small>
              <small>{db.enrolled[c.id].length} students {live && <span className="pill bad">● live</span>} {waiting && <span className="pill info">request</span>}</small>
            </button>
          );
        })}
      </div>

      <TakeAttendance db={db} course={course} act={act} toast={toast} />

      <div className="kpis" key={id}>
        <div className="kpi" style={{ '--i': 0 }}><Ring pct={avg} size={56} stroke={6} tone="info" /><div><b>Average</b><small>{S.classLabel(course)}</small></div></div>
        <div className="kpi" style={{ '--i': 1 }}><span className="num g">{rows.filter((r) => r.eligible).length}</span><div><b>Eligible</b><small>for the final exam</small></div></div>
        <div className="kpi" style={{ '--i': 2 }}><span className="num b">{rows.filter((r) => r.eligible === false).length}</span><div><b>Short</b><small>below the line</small></div></div>
        <div className="kpi" style={{ '--i': 3 }}><span className="num w">{rows.filter((r) => r.atoms.w).length}</span><div><b>Warnings</b><small>3 absences in a row</small></div></div>
      </div>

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

      <ClassCheck db={db} cid={id} />
      <Roster db={db} cid={id} rows={rows} act={act} toast={toast} />
      <PastClasses db={db} cid={id} />
    </>
  );
}

function TakeAttendance({ db, course, act, toast }) {
  const live = S.openSession(db, course.id);
  if (!live) {
    return (
      <section className="card start" style={{ '--i': 0 }}>
        <div>
          <h3>Today's attendance · {S.classLabel(course)}</h3>
          <p className="sub">Open it, mark each student, then save. Saved attendance is locked.</p>
        </div>
        <button className="btn primary lg" disabled={!db.enrolled[course.id].length}
          onClick={() => { act((d) => S.startClass(d, course.id)); toast('Attendance opened', 'good'); }}>Open attendance</button>
      </section>
    );
  }
  const enrolled = db.enrolled[course.id];
  const { P, A, unmarked } = classSets(enrolled, live);
  const done = enrolled.length - unmarked.size;

  const save = () => {
    const res = act((d) => S.closeClass(d, live.id));
    toast(res.markedAbsent ? `Saved and locked. ${res.markedAbsent} unmarked counted absent` : 'Saved and locked 🔒', 'good');
  };

  return (
    <section className="card livecard" style={{ '--i': 0 }}>
      <div className="live-top">
        <div>
          <h3><span className="pulse" /> {S.classLabel(course)} · today</h3>
          <p className="sub">Students can also check in themselves with code <b className="code-inline">{live.code}</b></p>
        </div>
        <div className="tally">
          <span className="g">{P.size} present</span><span className="b">{A.size} absent</span><span>{unmarked.size} left</span>
        </div>
      </div>
      <div className="bar"><span style={{ width: `${(done / enrolled.length) * 100}%` }} /></div>

      <div className="marklist">
        {enrolled.map((sid, i) => {
          const st = S.studentById(db, sid);
          const m = live.marks[sid];
          return (
            <div key={sid} className={`markrow m${m || 'none'}`} style={{ '--i': i }}>
              <span className="avatar sm">{st.name[0]}</span>
              <div className="who"><b>{st.name}</b><small>{st.roll}</small></div>
              <div className="pla" role="group" aria-label={`Mark ${st.name}`}>
                {['P', 'L', 'A'].map((k) => (
                  <button key={k} className={`k${k} ${m === k ? 'on' : ''}`} title={NAMES[k]} aria-pressed={m === k}
                    onClick={() => act((d) => S.setMark(d, live.id, sid, k))}>{k}</button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="row end">
        <button className="btn ghost" onClick={() => { act((d) => S.cancelClass(d, live.id)); toast('Attendance discarded'); }}>Discard</button>
        <button className="btn ghost" disabled={!unmarked.size} onClick={() => { const r = act((d) => S.markRest(d, live.id, 'A')); toast(`${r.count} marked absent`); }}>Rest absent</button>
        <button className="btn ghost" disabled={!unmarked.size} onClick={() => { const r = act((d) => S.markRest(d, live.id, 'P')); toast(`${r.count} marked present`, 'good'); }}>Rest present</button>
        <button className="btn primary" onClick={save}>Save & lock 🔒</button>
      </div>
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

function Roster({ db, cid, rows, act, toast }) {
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ name: '', roll: '' });
  const add = (e) => {
    e.preventDefault();
    const res = act((d) => S.addStudent(d, form, cid));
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
        {!rows.length && <p className="small">No students yet. Add the first one below.</p>}
      </div>
      {adding ? (
        <form className="row add" onSubmit={add}>
          <input className="field" placeholder="Roll no. (e.g. 2023-CS-15)" value={form.roll} onChange={(e) => setForm({ ...form, roll: e.target.value })} autoFocus />
          <input className="field" placeholder="Full name (new students only)" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <button className="btn primary">Add</button>
          <button type="button" className="btn ghost" onClick={() => setAdding(false)}>Cancel</button>
        </form>
      ) : (
        <button className="link" onClick={() => setAdding(true)}>+ Add a student</button>
      )}
    </section>
  );
}

function PastClasses({ db, cid }) {
  const [open, setOpen] = useState(null);
  const past = S.sessionsOf(db, cid).filter((s) => !s.open).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const enrolled = db.enrolled[cid];
  return (
    <section className="card" style={{ '--i': 3 }}>
      <h3 className="h">Past attendance <span className="count">{past.length}</span> <small>🔒 saved records cannot be edited</small></h3>
      <div className="past">
        {past.map((s, i) => {
          const { P, A, L } = classSets(enrolled, s);
          return (
            <div key={s.id} className="pastrow">
              <button className="pasthead" onClick={() => setOpen(open === s.id ? null : s.id)} aria-expanded={open === s.id}>
                <span>🔒 Class {past.length - i} · {s.date}</span>
                <span className="small-tally"><span className="g">{P.size - L.size} P</span> <span className="w">{L.size} L</span> <span className="b">{A.size} A</span></span>
              </button>
              {open === s.id && (
                <div className="pastmarks">
                  {enrolled.map((sid) => <span key={sid} className={`chip m${s.marks[sid] || 'A'}`}><span className="mk">{s.marks[sid] || 'A'}</span>{S.studentById(db, sid).name}</span>)}
                </div>
              )}
            </div>
          );
        })}
        {!past.length && <p className="small">Nothing saved yet.</p>}
      </div>
    </section>
  );
}
