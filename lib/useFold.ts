import { useCallback, useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { arrival } from './arrival';
import { clamp, drag, lerp, smooth, Springs } from './motion';

/**
 * A row of leaves on one spring: the one in focus is wide, the rest fold down to spines. The week
 * and the top lists are both this. Each leaf holds an .art, a .pane and a .spine.
 */

/** A leaf's moving parts, so a frame never has to look them up or go through React. */
interface Part {
  el: HTMLElement;
  art: HTMLElement;
  /** Whatever sits on top of the artwork. */
  ui: HTMLElement | null;
  pane: HTMLElement;
  spine: HTMLElement;
  /** How open it was last frame. */
  t: number;
  open: boolean | null;
}

interface Shape {
  /** Stacked, as on a phone, instead of side by side. */
  v: boolean;
  gap: number;
  /** How long a folded leaf is. */
  n: number;
  /** How wide the artwork is, if there's room beside the text. */
  aw: number;
  /** How high it is, if it doesn't go all the way down. */
  ah?: number;
  /** The artwork may take more than half of the leaf. */
  big?: boolean;
}

/** Which leaf was open when the page was left, for coming back to it. */
const left = new Map<string, number>();

interface FoldOptions {
  /** Tells one row from another, to come back to the same leaf. Without a name, `start` decides. */
  name?: string;
  count: number;
  /** The leaves are on the page. */
  ready: boolean;
  /** Which one starts open. */
  start: number;
  /** Must not change between renders. */
  shape: (w: number, h: number) => Shape;
  /** Says which leaf is open once they've come to rest, and null when they start to turn. */
  onRest?: (i: number | null) => void;
}

export function useFold(root: RefObject<HTMLElement>, { name, count, ready, start, shape, onRest }: FoldOptions) {
  const again = useRef(name && arrival.back ? left.get(name) : undefined);
  const parts = useRef<Part[]>([]);
  const size = useRef({ v: false, gap: 0, n: 0, wide: 0, fw: 0, fh: 0, aw: 0, ah: 0 });
  const last = count - 1;

  /**
   * Widths come from how close each leaf is to the focus. They always add up to
   * the same total, so nothing jumps, and only transform, clip-path and opacity change.
   */
  const layout = useCallback(
    (f: number) => {
      const G = size.current;
      if (!G.wide) return;
      const c = clamp(f, 0, last);
      let pos = -(f - c) * 90;
      parts.current.forEach((o, i) => {
        const t = Math.max(0, 1 - Math.abs(i - c));
        const w = G.n + t * (G.wide - G.n);
        o.el.style.transform = G.v ? `translate3d(0,${pos}px,0)` : `translate3d(${pos}px,0,0)`;
        if (t !== o.t) {
          const r = lerp(G.v ? 18 : 26, 34, t);
          o.el.style.clipPath = G.v
            ? `inset(0 0 ${G.fh - w}px 0 round ${r}px)`
            : `inset(0 ${G.fw - w}px 0 0 round ${r}px)`;
          o.art.style.transform = G.v
            ? `translate3d(0,${lerp((G.n - G.ah) / 2, 0, t)}px,0)`
            : `translate3d(${lerp((G.n + G.aw) / 2 - G.fw, 0, t)}px,0,0)`;
          const p = String(smooth(0.45, 0.95, t));
          o.pane.style.opacity = p;
          if (o.ui) o.ui.style.opacity = p;
          o.pane.style.transform = G.v
            ? `translate3d(0,${(1 - t) * -16}px,0)`
            : `translate3d(${(1 - t) * -30}px,0,0)`;
          o.spine.style.opacity = String(1 - smooth(0.05, 0.45, t));
          const open = t > 0.5;
          if (open !== o.open) {
            o.open = open;
            o.pane.inert = o.art.inert = !open;
            o.spine.style.visibility = open ? 'hidden' : '';
          }
          o.t = t;
        }
        pos += w + G.gap;
      });
    },
    [last],
  );

  const spring = useRef<Springs<{ f: number }>>();
  const draw = useRef(layout);
  draw.current = layout;
  const rest = useRef(onRest);
  rest.current = onRest;
  const resting = useRef<number | null>(null);
  if (!spring.current) {
    spring.current = new Springs(
      { f: 0 },
      {
        response: 0.46,
        damping: 0.88,
        eps: 0.0006,
        on: ({ f }) => {
          draw.current(f);
          const i = Number.isInteger(f) ? f : null;
          if (i === resting.current) return;
          resting.current = i;
          rest.current?.(i);
        },
      },
    );
  }
  const focus = spring.current;
  const go = useCallback((i: number, v = 0) => focus.to({ f: clamp(i, 0, last) }, { velocity: { f: v } }), [focus, last]);

  const placed = useRef(false);
  useLayoutEffect(() => {
    const el = root.current;
    if (!ready || !el) return;
    parts.current = [...el.children].map((leaf) => {
      const q = (s: string) => leaf.querySelector<HTMLElement>(s)!;
      return { el: leaf as HTMLElement, art: q('.art'), ui: q('.art-ui'), pane: q('.pane'), spine: q('.spine'), t: -1, open: null };
    });

    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (!w || !h) return;
      const { v, gap, n, aw, ah, big } = shape(w, h);
      const wide = (v ? h : w) - last * (n + gap);
      const fh = v ? wide : h;
      const room = v || big ? aw : Math.min(aw, wide * (wide < 620 ? 0.47 : 0.54));
      const G = { v, gap, n, wide, fw: v ? w : wide, fh, aw: room, ah: ah ?? fh };
      size.current = G;
      el.classList.toggle('v', v);
      el.style.setProperty('--fw', `${G.fw}px`);
      el.style.setProperty('--fh', `${G.fh}px`);
      el.style.setProperty('--aw', `${G.aw}px`);
      el.style.setProperty('--ah', `${G.ah}px`);
      el.style.setProperty('--n', `${n}px`);
      for (const o of parts.current) o.t = -1;
      layout(focus.v.f);
      el.classList.add('set');
    };

    if (!placed.current) {
      placed.current = true;
      focus.set({ f: Math.min(again.current ?? start, last) });
    }
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `start` only matters the first time
  }, [ready, focus, layout, shape, last]);

  useEffect(
    () => () => {
      if (name) left.set(name, Math.round(focus.t.f));
      focus.stop();
    },
    [focus, name],
  );

  // Side by side, a sideways swipe turns the leaves. Stacked, a swipe belongs to the page.
  useEffect(() => {
    const el = root.current;
    if (!ready || !el) return;

    const undrag = drag<{ f: number }>(el, {
      own: [...el.querySelectorAll<HTMLElement>('.art, .spine, .pane > header')],
      grab: () => {
        if (size.current.v) return false;
        if (focus.moving) focus.hold();
      },
      idle: () => {
        if (focus.v.f % 1) go(Math.round(focus.v.f));
      },
      start: ({ dx, dy }) => (Math.abs(dx) > Math.abs(dy) ? { f: focus.v.f } : null),
      move: (c, { dx }) => {
        const G = size.current;
        let f = c.f - dx / (G.wide - G.n);
        if (f < 0) f *= 0.3;
        if (f > last) f = last + (f - last) * 0.3;
        focus.set({ f });
      },
      end: (_, { vx }) => {
        const v = -vx / (size.current.wide - size.current.n);
        go(Math.round(focus.v.f + clamp(v * 0.22, -1.6, 1.6)), v);
      },
    });

    let settle: ReturnType<typeof setTimeout>;
    const onWheel = (e: WheelEvent) => {
      const by = e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
      if (e.ctrlKey || size.current.v || Math.abs(by) <= Math.abs(e.shiftKey ? 0 : e.deltaY)) return;
      e.preventDefault();
      const step = clamp(by, -160, 160) / 420;
      focus.set({ f: clamp(focus.v.f + step, 0, last) });
      clearTimeout(settle);
      // Lean the way it was going, so one notch of a mouse wheel is one leaf.
      settle = setTimeout(() => go(Math.round(focus.v.f + Math.sign(step) * 0.3)), 110);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => {
      undrag();
      clearTimeout(settle);
      el.removeEventListener('wheel', onWheel);
    };
  }, [root, ready, focus, go, last]);

  /** Which leaf is under this point once everything has come to rest. */
  const leafAt = useCallback(
    (x: number) => {
      const { n, gap, wide } = size.current;
      const open = Math.round(focus.t.f);
      const start = open * (n + gap);
      if (x < start) return Math.floor(x / (n + gap));
      if (x < start + wide + gap) return open;
      return Math.min(last, open + 1 + Math.floor((x - start - wide - gap) / (n + gap)));
    },
    [focus, last],
  );

  return { focus, go, leafAt, size };
}
