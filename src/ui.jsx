import { useEffect, useState } from 'react';

export const fmt = (pct) => (pct == null ? '—' : `${Math.round(pct)}%`);

export const STATUS = {
  great: { label: 'Excellent', tone: 'good' },
  good: { label: 'On track', tone: 'good' },
  warning: { label: 'Warning', tone: 'warn' },
  compensated: { label: 'Compensated', tone: 'info' },
  short: { label: 'Short', tone: 'bad' },
  new: { label: 'No classes yet', tone: 'mute' },
};

export function Pill({ status, children, tone }) {
  const s = STATUS[status];
  return <span className={`pill ${tone || s?.tone || 'mute'}`}>{children || s?.label}</span>;
}

/* Animated progress ring. The stroke grows from 0 on mount. */
export function Ring({ pct, size = 84, stroke = 8, tone = 'good', label }) {
  const [shown, setShown] = useState(0);
  useEffect(() => { const t = requestAnimationFrame(() => setShown(pct ?? 0)); return () => cancelAnimationFrame(t); }, [pct]);
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className={`ring ${tone}`} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="ring-bg" />
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="ring-fg"
          strokeDasharray={c} strokeDashoffset={c * (1 - shown / 100)} />
      </svg>
      <span className="ring-label" style={{ fontSize: Math.round(size * 0.2) }}>{label ?? fmt(pct)}</span>
    </div>
  );
}

export const toneOf = (status) => STATUS[status]?.tone || 'mute';

/* A row of dots, one per class: green present, amber late, red absent. */
export function Dots({ seq, max = 14 }) {
  const shown = seq.slice(-max);
  return (
    <div className="dots" aria-label="Recent classes">
      {shown.map((m, i) => (
        <span key={i} className={`dot m${m}`} style={{ animationDelay: `${i * 35}ms` }} title={{ P: 'Present', L: 'Late', A: 'Absent' }[m]} />
      ))}
    </div>
  );
}

export function Toasts({ items }) {
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((t) => <div key={t.id} className={`toast ${t.tone || ''}`}>{t.text}</div>)}
    </div>
  );
}

export function Burst({ show }) {
  if (!show) return null;
  return (
    <div className="burst" aria-hidden>
      {Array.from({ length: 14 }).map((_, i) => <i key={i} style={{ '--a': `${(360 / 14) * i}deg`, '--d': `${i * 12}ms` }} />)}
    </div>
  );
}

export const Check = ({ ok }) => <span className={`tick ${ok ? 'yes' : 'no'}`}>{ok ? '✓' : '✕'}</span>;
