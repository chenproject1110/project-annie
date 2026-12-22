'use client';

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { Keep, useOut } from './Keep';

interface MenuProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly { id: T; label: ReactNode }[];
  onPick: (id: T) => void;
  /** Lay the choices out side by side instead of one per line. */
  columns?: number;
  className?: string;
}

/** The room a dropdown leaves at the sides of the screen. */
const EDGE = 12;

/** A dropdown that grows out of its button and folds back into it. */
export function Menu<T extends string | number>(props: MenuProps<T>) {
  const { label, value, options, className = '' } = props;
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    addEventListener('pointerdown', onDown);
    return () => removeEventListener('pointerdown', onDown);
  }, [open]);

  const shut = () => {
    setOpen(false);
    button.current?.focus({ preventScroll: true });
  };

  return (
    <div
      ref={root}
      className={`menu ${className}`}
      onBlur={(e) => e.relatedTarget && !root.current?.contains(e.relatedTarget) && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        className="menu-btn"
        aria-label={`${label}: ${options.find((o) => o.id === value)?.label ?? value}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        onKeyDown={(e) => {
          if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
          e.preventDefault();
          setOpen(true);
        }}
      >
        {options.find((o) => o.id === value)?.label ?? value}
        <ChevronDown size={18} aria-hidden />
      </button>
      <Keep>{open && <Choices key="list" {...props} shut={shut} />}</Keep>
    </div>
  );
}

function Choices<T extends string | number>({
  label,
  value,
  options,
  onPick,
  columns = 1,
  shut,
}: MenuProps<T> & { shut: () => void }) {
  const out = useOut();
  const list = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  /** How far it has to move over to fit on the screen. */
  const [over, setOver] = useState(0);

  useLayoutEffect(() => {
    const el = list.current!;
    const button = el.parentElement!.getBoundingClientRect();
    // The dock covers the bottom of the screen.
    setUp(button.bottom + el.offsetHeight + 8 > innerHeight - 96 && button.top > el.offsetHeight + 16);
    const left = button.left + el.offsetLeft;
    const most = document.documentElement.clientWidth - EDGE - el.offsetWidth;
    setOver(Math.max(EDGE, Math.min(left, most)) - left);
    el.querySelector<HTMLElement>('[aria-selected="true"]')?.focus({ preventScroll: true });
  }, []);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      return shut();
    }
    const all = [...list.current!.querySelectorAll<HTMLElement>('[role="option"]')];
    const at = all.indexOf(document.activeElement as HTMLElement);
    const to = {
      ArrowDown: at + columns,
      ArrowUp: at - columns,
      ArrowRight: at + 1,
      ArrowLeft: at - 1,
      Home: 0,
      End: all.length - 1,
    }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    all[Math.min(all.length - 1, Math.max(0, to))]?.focus();
  };

  return (
    <div
      ref={list}
      className={`drop${up ? ' up' : ''}${columns > 1 ? ' grid-of' : ''}${out ? ' out' : ''}`}
      style={{ gridTemplateColumns: `repeat(${columns}, 1fr)`, '--over': `${over}px` } as CSSProperties}
      role="listbox"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="option"
          aria-selected={o.id === value}
          tabIndex={o.id === value ? 0 : -1}
          onClick={() => {
            if (o.id !== value) onPick(o.id);
            shut();
          }}
        >
          {o.label}
          {columns === 1 && o.id === value && <Check size={18} aria-hidden />}
        </button>
      ))}
    </div>
  );
}
