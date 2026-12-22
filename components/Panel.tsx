'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { useOut } from './Keep';

interface PanelProps {
  label: string;
  className: string;
  onClose: () => void;
  children: ReactNode;
}

/** A panel over the page. Draw it inside a Keep, so it leaves the way it came. */
export function Panel({ label, className, onClose, children }: PanelProps) {
  const out = useOut() ? ' out' : '';
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    box.current?.focus();
    return () => before?.focus();
  }, []);
  return (
    <>
      <div className={`veil${out}`} onClick={onClose} />
      <div
        ref={box}
        className={`pop panel ${className}${out}`}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        {children}
      </div>
    </>
  );
}
