import { useState } from 'react';
import * as S from '../logic/store.js';
import { fmt } from '../ui.jsx';

export default function Admin({ db, act, toast, onReset }) {
  const [tname, setTname] = useState('');
  const [cls, setCls] = useState({ code: '', name: '', section: '', teacherId: db.teachers[0]?.id || '' });
  const teacherName = (id) => db.teachers.find((t) => t.id === id)?.name || '—';

  const addTeacher = (e) => {
    e.preventDefault();
    const r = act((d) => S.addTeacher(d, tname));
    if (!r.ok) return toast(r.error, 'bad');
    toast(`${r.teacher.name} added`, 'good'); setTname('');
    if (!cls.teacherId) setCls({ ...cls, teacherId: r.teacher.id });
  };
  const addClass = (e) => {
    e.preventDefault();
    const r = act((d) => S.addClass(d, cls));
    if (!r.ok) return toast(r.error, 'bad');
    toast(`${S.classLabel(r.course)} created`, 'good'); setCls({ ...cls, code: '', name: '', section: '' });
  };

  return (
    <>
      <section className="hello"><div><h2>University admin</h2><p className="sub">Add teachers, then give each one their classes. Teachers add their own students.</p></div></section>

      <div className="kpis three">
        <div className="kpi" style={{ '--i': 0 }}><span className="num">{db.teachers.length}</span><div><b>Teachers</b></div></div>
        <div className="kpi" style={{ '--i': 1 }}><span className="num">{db.courses.length}</span><div><b>Classes</b><small>course + section</small></div></div>
        <div className="kpi" style={{ '--i': 2 }}><span className="num">{db.students.length}</span><div><b>Students</b></div></div>
      </div>

      <section className="card" style={{ '--i': 0 }}>
        <h3 className="h">Teachers <span className="count">{db.teachers.length}</span></h3>
        {db.teachers.map((t) => (
          <div key={t.id} className="req">
            <div><b>{t.name}</b><small>{db.courses.filter((c) => c.teacherId === t.id).map(S.classLabel).join(', ') || 'No classes yet'}</small></div>
          </div>
        ))}
        <form className="row add" onSubmit={addTeacher}>
          <input className="field" placeholder="New teacher, e.g. Dr. Ali Khan" value={tname} onChange={(e) => setTname(e.target.value)} />
          <button className="btn primary">Add teacher</button>
        </form>
      </section>

      <section className="card" style={{ '--i': 1 }}>
        <h3 className="h">Classes <span className="count">{db.courses.length}</span></h3>
        <div className="table-wrap">
          <table className="preds plainfirst">
            <thead><tr><th>Class</th><th>Course</th><th>Teacher</th><th>Students</th><th>Average</th></tr></thead>
            <tbody>
              {db.courses.map((c) => {
                const rows = S.courseReport(db, c.id).filter((r) => r.pct != null);
                const avg = rows.length ? rows.reduce((a, r) => a + r.pct, 0) / rows.length : null;
                return <tr key={c.id}><td><b>{S.classLabel(c)}</b></td><td>{c.name}</td><td>{teacherName(c.teacherId)}</td><td>{db.enrolled[c.id].length}</td><td>{fmt(avg)}</td></tr>;
              })}
            </tbody>
          </table>
        </div>
        <form className="row add" onSubmit={addClass}>
          <input className="field" placeholder="Code, e.g. CS-301" value={cls.code} onChange={(e) => setCls({ ...cls, code: e.target.value })} />
          <input className="field" placeholder="Course name" value={cls.name} onChange={(e) => setCls({ ...cls, name: e.target.value })} />
          <input className="field sec" placeholder="Section" value={cls.section} onChange={(e) => setCls({ ...cls, section: e.target.value })} />
          <select className="field" value={cls.teacherId} onChange={(e) => setCls({ ...cls, teacherId: e.target.value })} aria-label="Teacher">
            {db.teachers.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
          <button className="btn primary">Create class</button>
        </form>
      </section>

      <p className="center"><button className="link" onClick={onReset}>Restore demo data</button></p>
    </>
  );
}
