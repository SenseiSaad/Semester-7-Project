import { useState } from 'react';

export default function Login({ db, onPick }) {
  const [role, setRole] = useState(null);
  const [q, setQ] = useState('');
  const list = db.students.filter((s) => (s.name + s.roll).toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="login">
      <div className="login-card">
        <div className="logo big">✓</div>
        <h1>Present</h1>
        <p className="sub">Attendance that explains itself. Pick who you are to start.</p>

        {!role && (
          <div className="roles">
            <button className="role" onClick={() => onPick({ role: 'instructor' })} style={{ '--i': 0 }}>
              <span className="role-ico">🎓</span>
              <b>Instructor</b>
              <small>Start a class, mark, approve</small>
            </button>
            <button className="role" onClick={() => setRole('student')} style={{ '--i': 1 }}>
              <span className="role-ico">🎒</span>
              <b>Student</b>
              <small>Check in, see your standing</small>
            </button>
          </div>
        )}

        {role === 'student' && (
          <div className="pick">
            <input autoFocus className="field" placeholder="Search name or roll number" value={q} onChange={(e) => setQ(e.target.value)} />
            <ul className="names">
              {list.map((s, i) => (
                <li key={s.id} style={{ '--i': i }}>
                  <button onClick={() => onPick({ role: 'student', id: s.id })}>
                    <span className="avatar sm">{s.name[0]}</span>
                    <span><b>{s.name}</b><small>{s.roll}</small></span>
                    <span className="chev">→</span>
                  </button>
                </li>
              ))}
              {!list.length && <li className="empty">No one matches “{q}”.</li>}
            </ul>
            <button className="link" onClick={() => setRole(null)}>← Back</button>
          </div>
        )}
      </div>
      <p className="foot">Demo build · data stays in this browser</p>
    </div>
  );
}
