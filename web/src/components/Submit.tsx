'use client';
import { useFormStatus } from 'react-dom';
import type { ReactNode } from 'react';

export function Submit({ children, className = 'btn', pendingText = 'Guardando…', disabled, 'aria-label': label }: { children: ReactNode; className?: string; pendingText?: string; disabled?: boolean; 'aria-label'?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className={className} disabled={pending || disabled} aria-busy={pending} aria-label={label}>
      {pending ? pendingText : children}
    </button>
  );
}
