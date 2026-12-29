'use client';
import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';

export function Submit({ children, className = 'btn', pendingText = 'Guardando…', disabled }: { children: ReactNode; className?: string; pendingText?: string; disabled?: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} aria-busy={pending}>
      {pending ? pendingText : children}
    </button>
  );
}
