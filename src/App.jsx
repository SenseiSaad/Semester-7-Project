import { useCallback, useEffect, useRef, useState } from 'react';
import * as S from './logic/store.js';
import { Toasts } from './ui.jsx';
import Login from './pages/Login.jsx';
import Student from './pages/Student.jsx';
import Instructor from './pages/Instructor.jsx';
import Admin from './pages/Admin.jsx';
import Concepts from './pages/Concepts.jsx';

const WHO = 'present-who-v2';

export default function App() {
  const [db, setDb] = useState(S.load);
  const [who, setWho] = useState(() => { try { return JSON.parse(localStorage.getItem(WHO)); } catch { return null; } });
  const [page, setPage] = useState('home');
  const [toasts, setToasts] = useState([]);
  const dbRef = useRef(db);
  dbRef.current = db;

  useEffect(() => { localStorage.setItem(WHO, JSON.stringify(who)); }, [who]);

  /* Keep two tabs (instructor + student) in step: storage events fire in the other tab. */
  useEffect(() => {
    const on = (e) => { if (e.key === S.KEY && e.newValue) setDb(JSON.parse(e.newValue)); };
    window.addEventListener('storage', on);
    return () => window.removeEventListener('storage', on);
  }, []);

  const toast = useCallback((text, tone) => {
    const id = Math.random();
    setToasts((t) => [...t, { id, text, tone }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 2800);
  }, []);

  /* Every action runs on a copy, then saves. Returns the action's result. */
  const act = useCallback((fn) => {
    const next = structuredClone(dbRef.current);
    const res = fn(next);
    if (res?.ok !== false) { S.save(next); dbRef.current = next; setDb(next); }
    return res;
  }, []);

  const signOut = () => { setWho(null); setPage('home'); };
  const resetDemo = () => { const fresh = S.reset(); dbRef.current = fresh; setDb(fresh); toast('Demo data restored'); };

  if (!who) return <><Login db={db} onPick={(w) => { setWho(w); setPage('home'); }} /><Toasts items={toasts} /></>;

  const me = who.role === 'student' ? S.studentById(db, who.id)
    : who.role === 'teacher' ? db.teachers?.find((t) => t.id === who.id)
      : db.admin;
  if (!me) { setTimeout(() => setWho(null)); return null; }
  const homeLabel = { student: 'My classes', teacher: 'My classes', admin: 'University' }[who.role];

  return (
    <div className="app">
      <header className="top">
        <button className="brand" onClick={() => setPage('home')}>
          <span className="logo">✓</span> Present
        </button>
        <nav className="tabs" aria-label="Pages">
          <button className={page === 'home' ? 'on' : ''} onClick={() => setPage('home')}>{homeLabel}</button>
          <button className={page === 'how' ? 'on' : ''} onClick={() => setPage('how')}>How it works</button>
        </nav>
        <div className="me">
          <span className="avatar" title={me.name}>{me.name.replace(/^(Dr|Mr|Ms|Mrs)\. /, '')[0]}</span>
          <button className="link" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <main key={page} className="page">
        {page === 'how' && <Concepts db={db} who={who} />}
        {page === 'home' && who.role === 'student' && <Student db={db} me={me} act={act} toast={toast} />}
        {page === 'home' && who.role === 'teacher' && <Instructor db={db} me={me} act={act} toast={toast} />}
        {page === 'home' && who.role === 'admin' && <Admin db={db} act={act} toast={toast} onReset={resetDemo} />}
      </main>
      <Toasts items={toasts} />
    </div>
  );
}
