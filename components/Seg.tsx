import type { CSSProperties, ReactNode } from 'react';

interface SegProps<T extends string> {
  label: string;
  value: T | null;
  options: readonly { id: T; label: ReactNode }[];
  onPick: (id: T) => void;
  className?: string;
}

/** A row of choices with a pill that slides to the chosen one. */
export function Seg<T extends string>({ label, value, options, onPick, className = '' }: SegProps<T>) {
  const at = options.findIndex((o) => o.id === value);
  return (
    <div
      className={`seg ${className}`}
      role="group"
      aria-label={label}
      style={{ '--n': options.length, '--i': Math.max(0, at) } as CSSProperties}
    >
      <i aria-hidden style={{ opacity: at < 0 ? 0 : 1 }} />
      {options.map((o) => (
        <button key={o.id} type="button" aria-pressed={o.id === value} onClick={() => onPick(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
