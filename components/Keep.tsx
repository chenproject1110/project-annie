'use client';

import {
  Children,
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactElement,
  type ReactNode,
} from 'react';

/**
 * Things leave the way they came. React takes an element off the page the moment it's no longer
 * drawn; inside a Keep it stays, marked `out`, until its CSS has carried it off.
 *
 * Every child needs a key. HTML elements get the class; components ask for it with useOut().
 */

const Out = createContext(false);
/** Whether this component is on its way off the page. */
export const useOut = () => useContext(Out);

type Kid = ReactElement<HTMLAttributes<HTMLElement>>;
interface Slot {
  key: string;
  el: Kid;
  out: boolean;
  /** Here since the page was, so it has no entrance to make. */
  still: boolean;
}

/** Where the live children are now, with the leaving ones held in the places they had. */
function merge(old: Slot[], kids: Kid[]): Slot[] {
  const next: Slot[] = kids.map((el) => {
    const key = String(el.key);
    return { key, el, out: false, still: old.find((s) => s.key === key && !s.out)?.still ?? false };
  });
  old.forEach((s, i) => {
    if (next.some((n) => n.key === s.key)) return;
    const before = i > 0 ? next.findIndex((n) => n.key === old[i - 1].key) : -1;
    next.splice(before + 1, 0, { ...s, out: true });
  });
  return next;
}

interface Place {
  x: number;
  y: number;
  w: number;
}

interface KeepProps {
  children: ReactNode;
  /** How long the way out takes. */
  ms?: number;
  /**
   * Draws a container with this class. When its children come, go or trade places, the ones leaving
   * fade where they were and the rest glide to where they belong. Each must draw exactly one element.
   */
  className?: string;
}

export function Keep({ children, ms = 300, className }: KeepProps) {
  const kids = Children.toArray(children).filter(isValidElement) as Kid[];
  const slots = useRef<Slot[]>();
  slots.current = slots.current
    ? merge(slots.current, kids)
    : kids.map((el) => ({ key: String(el.key), el, out: false, still: true }));
  const [, redraw] = useState(0);

  const leaving = slots.current.filter((s) => s.out).map((s) => s.key).join('|');
  useEffect(() => {
    if (!leaving) return;
    const gone = leaving.split('|');
    const id = setTimeout(() => {
      slots.current = slots.current!.filter((s) => !(s.out && gone.includes(s.key)));
      redraw((n) => n + 1);
    }, ms);
    return () => clearTimeout(id);
  }, [leaving, ms]);

  const box = useRef<HTMLDivElement>(null);
  const places = useRef(new Map<Element, Place>());
  useLayoutEffect(() => {
    if (!box.current) return;
    const els = [...box.current.children] as HTMLElement[];
    els.forEach((el, i) => {
      const was = places.current.get(el);
      if (!slots.current![i].out) el.removeAttribute('data-off');
      else if (was) {
        el.dataset.off = '';
        el.style.setProperty('--x', `${was.x}px`);
        el.style.setProperty('--y', `${was.y}px`);
        el.style.setProperty('--w', `${was.w}px`);
      }
    });
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const top = box.current.getBoundingClientRect().top;
    const inSight = (y: number) => top + y > -400 && top + y < innerHeight + 200;
    const now = new Map<Element, Place>();
    els.forEach((el, i) => {
      const was = places.current.get(el);
      if (slots.current![i].out) return was && now.set(el, was);
      const at = { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth };
      now.set(el, at);
      if (calm || !was || (was.x === at.x && was.y === at.y) || !(inSight(was.y) || inSight(at.y))) return;
      el.animate(
        { transform: [`translate(${was.x - at.x}px, ${was.y - at.y}px)`, 'none'] },
        { duration: 460, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)' },
      );
    });
    places.current = now;
  });

  const drawn = slots.current.map(({ key, el, out, still }) => (
    <Out.Provider key={key} value={out}>
      {typeof el.type === 'string' && (out || still)
        ? cloneElement(el, {
            className: `${el.props.className ?? ''} ${out ? 'out' : 'still'}`,
            // React 18 doesn't know `inert` yet, but passes it on.
            ...(out && ({ inert: '' } as object)),
          })
        : el}
    </Out.Provider>
  ));
  return className === undefined ? (
    <>{drawn}</>
  ) : (
    <div ref={box} className={`keep ${className}`}>
      {drawn}
    </div>
  );
}

/** Opens and closes the space something takes up, so what's below slides instead of jumping. */
export function Fold({ show, className = '', children }: { show: boolean; className?: string; children: ReactNode }) {
  return (
    <Keep ms={380}>
      {show && (
        <div key="fold" className={`fold ${className}`}>
          <div>{children}</div>
        </div>
      )}
    </Keep>
  );
}
