/**
 * One spring engine for the whole app.
 * Everything that moves is a Springs object: it can be grabbed, thrown or
 * re-aimed mid-flight, and it keeps its current speed when that happens.
 */

export type Values = Record<string, number>;

const live = new Set<Springs<never>>();
let raf = 0;
let last = 0;

function frame(t: number) {
  const dt = Math.min(0.034, Math.max(0.001, (t - last) / 1000));
  last = t;
  for (const s of [...live]) s.step(dt);
  raf = live.size ? requestAnimationFrame(frame) : 0;
}

const calm = () =>
  typeof window !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

interface SpringOptions<T extends Values> {
  response?: number;
  damping?: number;
  /** How close counts as arrived. */
  eps?: number;
  on: (v: T) => void;
}

interface AimOptions<T extends Values> {
  velocity?: Partial<T>;
  done?: () => void;
}

export class Springs<T extends Values> {
  /** Current values, targets and speeds. */
  v: T;
  t: T;
  private d: T;
  private on: (v: T) => void;
  private eps: number;
  private k: number;
  private c: number;
  private done: (() => void) | null = null;

  constructor(init: T, { response = 0.42, damping = 0.86, eps = 0.3, on }: SpringOptions<T>) {
    this.v = { ...init };
    this.t = { ...init };
    this.d = Object.fromEntries(Object.keys(init).map((key) => [key, 0])) as T;
    this.on = on;
    this.eps = eps;
    this.k = ((2 * Math.PI) / response) ** 2;
    this.c = (4 * Math.PI * damping) / response;
  }

  get moving() {
    return live.has(this as never);
  }

  /** Direct manipulation: follow the finger exactly, no easing. */
  set(values: Partial<T>) {
    Object.assign(this.v, values);
    Object.assign(this.t, values);
    for (const key in values) (this.d as Values)[key] = 0;
    this.done = null;
    live.delete(this as never);
    this.on(this.v);
  }

  /** Catch it where it is. */
  hold() {
    this.set({ ...this.v });
  }

  to(target: Partial<T>, { velocity, done }: AimOptions<T> = {}) {
    Object.assign(this.t, target);
    if (velocity) Object.assign(this.d, velocity);
    this.done = done ?? null;
    if (calm() || document.hidden) return this.finish();
    live.add(this as never);
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  /** Forget it without moving it (the element is going away). */
  stop() {
    this.done = null;
    live.delete(this as never);
  }

  finish() {
    for (const key in this.v) {
      this.v[key] = this.t[key];
      (this.d as Values)[key] = 0;
    }
    live.delete(this as never);
    this.on(this.v);
    const f = this.done;
    this.done = null;
    f?.();
  }

  step(dt: number) {
    const n = Math.ceil(dt / 0.004);
    const h = dt / n;
    const V = this.v as Values;
    const D = this.d as Values;
    let rest = true;
    for (const key in V) {
      let v = V[key];
      let d = D[key];
      const t = (this.t as Values)[key];
      for (let i = 0; i < n; i++) {
        d += (-this.k * (v - t) - this.c * d) * h;
        v += d * h;
      }
      V[key] = v;
      D[key] = d;
      if (Math.abs(v - t) > this.eps || Math.abs(d) > this.eps * 12) rest = false;
    }
    if (rest) this.finish();
    else this.on(this.v);
  }
}

export interface DragPoint {
  dx: number;
  dy: number;
  x: number;
  y: number;
}

interface DragHandlers<C> {
  /** Return false to ignore this press. Runs on pointerdown. */
  grab?: (e: PointerEvent) => boolean | void;
  /** Return null to leave the gesture to the browser. */
  start: (p: DragPoint) => C | null;
  move: (ctx: C, p: DragPoint) => void;
  end: (ctx: C, p: { dx: number; dy: number; vx: number; vy: number; cancelled: boolean }) => void;
  /** Pressed and released without dragging. */
  idle?: () => void;
  /**
   * Parts where a swipe can only mean this drag. Without it the browser thinks a quick swipe
   * is still gliding, and for up to a second takes the next tap to mean "stop", not "open".
   */
  own?: HTMLElement[];
}

/** Pointer drag with axis lock, release speed and click suppression. Returns a cleanup. */
export function drag<C>(el: HTMLElement, { grab, start, move, end, idle, own = [] }: DragHandlers<C>) {
  let off = () => {};
  let dragging = false;
  const claim = (e: TouchEvent) => {
    if (dragging && e.cancelable) e.preventDefault();
  };

  const down = (e: PointerEvent) => {
    if (e.button || !e.isPrimary) return;
    if (grab?.(e) === false) return;
    off();
    const sx = e.clientX;
    const sy = e.clientY;
    const id = e.pointerId;
    let ctx: C | null = null;
    const hist: [number, number, number][] = [[e.timeStamp, sx, sy]];

    const mv = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      const p = { dx: m.clientX - sx, dy: m.clientY - sy, x: m.clientX, y: m.clientY };
      hist.push([m.timeStamp, m.clientX, m.clientY]);
      while (hist.length > 2 && m.timeStamp - hist[0][0] > 90) hist.shift();
      if (ctx === null) {
        if (Math.hypot(p.dx, p.dy) < 6) return;
        ctx = start(p);
        if (ctx === null) {
          off();
          idle?.();
          return;
        }
        dragging = true;
        try {
          el.setPointerCapture(id);
        } catch {
          /* the pointer may already be gone */
        }
      }
      move(ctx, p);
    };

    const up = (u: PointerEvent) => {
      if (u.pointerId !== id) return;
      off();
      if (ctx === null) {
        idle?.();
        return;
      }
      const a = hist[0];
      const b = hist[hist.length - 1];
      const dt = Math.max(1, b[0] - a[0]) / 1000;
      const stale = u.timeStamp - b[0] > 80;
      // The click that follows a drag isn't a tap.
      const swallow = (c: Event) => {
        c.stopPropagation();
        c.preventDefault();
      };
      addEventListener('click', swallow, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', swallow, { capture: true }), 60);
      end(ctx, {
        dx: u.clientX - sx,
        dy: u.clientY - sy,
        vx: stale ? 0 : (b[1] - a[1]) / dt,
        vy: stale ? 0 : (b[2] - a[2]) / dt,
        cancelled: u.type === 'pointercancel',
      });
    };

    off = () => {
      dragging = false;
      removeEventListener('pointermove', mv);
      removeEventListener('pointerup', up);
      removeEventListener('pointercancel', up);
    };
    addEventListener('pointermove', mv);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
  };

  el.addEventListener('pointerdown', down);
  for (const part of own) part.addEventListener('touchmove', claim, { passive: false });
  return () => {
    off();
    el.removeEventListener('pointerdown', down);
    for (const part of own) part.removeEventListener('touchmove', claim);
  };
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function boxOf(el: Element): Box {
  const r = el.getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
}

/**
 * Show `el` (laid out at `T`) as if it filled `R`, cropping like object-fit: cover.
 * Only transform and clip-path change, so nothing reflows.
 */
export function place(el: HTMLElement, T: Box, R: Box, radius: number) {
  const s = Math.max(R.w / T.w, R.h / T.h) || 0.001;
  const ox = (T.w * s - R.w) / 2;
  const oy = (T.h * s - R.h) / 2;
  el.style.transform = `translate3d(${R.x - T.x - ox}px,${R.y - T.y - oy}px,0) scale(${s})`;
  el.style.clipPath = `inset(${oy / s}px ${ox / s}px round ${radius / s}px)`;
}

export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
