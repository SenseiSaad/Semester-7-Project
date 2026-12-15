import { useState } from 'react';

const ROLES = [
  { role: 'admin', ico: '🏛️', title: 'Admin', sub: 'Add teachers and classes' },
  { role: 'teacher', ico: '🎓', title: 'Teacher', sub: 'Take attendance, add students' },
  { role: 'student', ico: '🎒', title: 'Student', sub: 'See your standing' },
];

export default function Login({ db, onPick }) {
  const [role, setRole] = useState(null);
  const [q, setQ] = useState('');
  const people = role === 'teacher'
    ? db.teachers.map((t) => ({ id: t.id, name: t.name, sub: ((n) => `${n} class${n === 1 ? '' : 'es'}`)(db.courses.filter((c) => c.teacherId === t.id).length) }))
    : db.students.map((s) => ({ id: s.id, name: s.name, sub: s.roll }));
  const list = people.filter((p) => (p.name + p.sub).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="login">
      <div className="login-card">
        <div className="logo big">✓</div>
        <h1>Present</h1>
        <p className="sub">Attendance and exam eligibility checker. Who are you?</p>

        {!role && (
          <div className="roles three">
            {ROLES.map((r, i) => (
              <button key={r.role} className="role" style={{ '--i': i }}
                onClick={() => (r.role === 'admin' ? onPick({ role: 'admin' }) : setRole(r.role))}>
                <span className="role-ico">{r.ico}</span>
                <b>{r.title}</b>
                <small>{r.sub}</small>
              </button>
            ))}
          </div>
        )}

        {role && (
          <div className="pick">
            <input autoFocus className="field" placeholder={role === 'teacher' ? 'Search teacher' : 'Search name or roll number'} value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="names">
              {list.map((p, i) => (
                <li key={p.id} style={{ '--i': i }}>
                  <button onClick={() => onPick({ role, id: p.id })}>
                    <span className="avatar sm">{p.name.replace(/^(Dr|Mr|Ms|Mrs)\. /, '')[0]}</span>
                    <span><b>{p.name}</b><small>{p.sub}</small></span>
                    <span className="chev">→</span>
                  </button>
                </li>
              ))}
              {!list.length && <li className="empty">No one matches “{q}”.</li>}
            </ul>
            <button className="link" onClick={() => { setRole(null); setQ(''); }}>← Back</button>
          </div>
        )}
      </div>
      <p className="foot">Demo build · data stays in this browser</p>
    </div>
  );
}
