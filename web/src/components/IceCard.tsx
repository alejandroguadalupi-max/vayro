'use client';
import { useState } from 'react';

export function IceCard({ phrases }: { phrases: string[] }) {
  const [i, setI] = useState(0);
  if (!phrases.length) return null;
  return (
    <div className="ice">
      <p>{phrases[i % phrases.length]}</p>
      {phrases.length > 1 && (
        <button type="button" onClick={() => setI((x) => x + 1)}>
          Otra frase
        </button>
      )}
    </div>
  );
}
