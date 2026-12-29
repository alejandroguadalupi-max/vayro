'use client';

import { useState } from 'react';

export function ChipInput({ items, onChange, placeholder, max, maxLen = 60, id }: { items: string[]; onChange: (v: string[]) => void; placeholder: string; max: number; maxLen?: number; id: string }) {
  const [v, setV] = useState('');
  const [msg, setMsg] = useState('');
  const add = () => {
    const t = v.trim();
    if (!t) return;
    if (items.length >= max) return setMsg(`Máximo ${max}.`);
    if (items.some((x) => x.toLowerCase() === t.toLowerCase())) return setMsg('Ya está en la lista.');
    onChange([...items, t.slice(0, maxLen)]);
    setV('');
    setMsg('');
  };
  return (
    <div>
      {items.length > 0 && (
        <div className="chips" style={{ marginBottom: 8 }}>
          {items.map((t, i) => (
            <span className="chip static" key={t + i}>
              {t}
              <button type="button" className="x" aria-label={`Quitar ${t}`} onClick={() => onChange(items.filter((_, j) => j !== i))}>×</button>
            </span>
          ))}
        </div>
      )}
      <input
        id={id}
        className="in"
        value={v}
        maxLength={maxLen}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            add();
          }
        }}
        onBlur={add}
      />
      <p className={msg ? 'errmsg' : 'hint'}>{msg || 'Escribe y pulsa Intro.'}</p>
    </div>
  );
}
