'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent as Click,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { ChevronDown } from 'lucide-react';
import type { AnimeDetail, Show } from '@/lib/anilist';
import { boxOf, clamp, drag, place, smooth, Springs, type Box } from '@/lib/motion';
import { artOf } from '@/lib/sharpen';
import { useTitle } from '@/context/PrefsContext';
import { Art } from './Art';
import { ShowBody } from './ShowBody';

/**
 * A show opens over whatever you were looking at, growing out of the artwork
 * you touched, and goes back into it when you're done. The page underneath
 * stays where it was, and the address bar gets the show's own link.
 */

interface SheetValue {
  /** Ask when it matters; pages shouldn't redraw because a show opened over them. */
  isOpen: () => boolean;
  /** Open, or still on its way back to the page. */
  isUp: () => boolean;
  open: (show: Show, src?: HTMLElement | null, box?: HTMLElement | null) => void;
  close: () => void;
  /** Close without touching history, because the caller is about to navigate. */
  leave: () => void;
}

const SheetContext = createContext<SheetValue>({
  isOpen: () => false,
  isUp: () => false,
  open: () => {},
  close: () => {},
  leave: () => {},
});
export const useSheet = () => useContext(SheetContext);

/* ---- detail, fetched once per show ---- */

const details = new Map<number, Promise<AnimeDetail>>();
const arrived = new Map<number, AnimeDetail>();
/** A show's detail if it's already here, so opening it draws everything at once. */
export const detailOf = (id: number) => arrived.get(id) ?? null;

/** Start fetching a show's detail. Called on pointerdown, so it's often ready by the time the sheet is. */
export function preload(id: number): Promise<AnimeDetail> {
  let p = details.get(id);
  if (!p) {
    p = fetch(`/api/anime/${id}`).then((r) => {
      if (!r.ok) throw new Error(String(r.status));
      return r.json() as Promise<AnimeDetail>;
    });
    details.set(id, p);
    p.then(
      (d) => arrived.set(id, d),
      () => details.delete(id),
    );
  }
  return p;
}

/* ---- links out of a show ---- */

/** The show each page was opened from. The page's Back button holds on to its artwork. */
interface Origin {
  show: Show;
  /** A picture of it that's already loaded, in case the large one still isn't. */
  picture: string;
}
const came = new Map<string, Origin>();
export const cameFrom = (path: string) => came.get(path) ?? null;

/** Resolves once a show that's opening hides the page under it. */
let growing: { done: Promise<void>; end: () => void } | null = null;
export const whenCovered = () => growing?.done ?? null;

/* ---- the sheet ---- */

interface Current {
  show: Show;
  /** How many sheets deep we are in browser history. */
  depth: number;
  /** Changes on every open, so opening the same show twice still animates. */
  n: number;
}

interface Flight {
  src: HTMLElement | null;
  box: HTMLElement | null;
  from: (Box & { r: number }) | null;
  boxFrom: Box | null;
  /** Already-loaded picture to show until the large one arrives. */
  picture: string;
  focus: HTMLElement | null;
  /** Opened from inside another sheet. */
  nested: boolean;
}

const grounded: Flight = {
  src: null,
  box: null,
  from: null,
  boxFrom: null,
  picture: '',
  focus: null,
  nested: false,
};

const radius = (el: HTMLElement) => parseFloat(getComputedStyle(el).borderTopLeftRadius) || 28;

const inSight = (el: HTMLElement | null) => {
  if (!el?.isConnected || !el.getClientRects().length) return false;
  const b = boxOf(el);
  return b.y < innerHeight && b.y + b.h > 0 && b.x < innerWidth && b.x + b.w > 0;
};

/**
 * The place on the page for a show's artwork: where it came from if that's still there, the Back
 * button of the page it led to, or else wherever the page shows it.
 */
function homeOf(page: HTMLElement, f: Flight, id?: number): [art: HTMLElement, box: HTMLElement] | null {
  if (inSight(f.src)) return [f.src!, f.box ?? f.src!];
  const art = [
    ...page.querySelectorAll<HTMLElement>(
      `[data-seat="${id}"], [data-show="${id}"]:not([inert]), .tile .cover[href="/anime/${id}"]`,
    ),
  ].find(inSight);
  return art ? [art, art.closest<HTMLElement>('.leaf') ?? art] : null;
}

/** `dock` stays above the sheet and usable while it's open. */
export function SheetProvider({ children, dock }: { children: ReactNode; dock?: ReactNode }) {
  const [cur, setCur] = useState<Current | null>(null);
  const [isOpen, setOpen] = useState(false);
  const title = useTitle();
  const pathname = usePathname();

  const under = useRef<HTMLDivElement>(null);
  const root = useRef<HTMLDivElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const back = useRef<HTMLButtonElement>(null);

  const opened = useRef(false);
  const current = useRef<Current | null>(null);
  current.current = cur;
  const flight = useRef<Flight>(grounded);
  /** The artwork on the page is hidden while the sheet has it. */
  const lent = useRef<HTMLElement | null>(null);
  const lend = useCallback((el: HTMLElement | null) => {
    if (lent.current) lent.current.style.visibility = '';
    if (el) el.style.visibility = 'hidden';
    lent.current = el;
    // A Back button may be drawn anew while the artwork is on its way there.
    document.documentElement.classList.toggle('landing', !!el?.dataset.seat);
  }, []);
  const seat = useRef<Box>({ x: 0, y: 0, w: 1, h: 1 });
  /** The sheet's size, noted when it can change so a frame never has to measure. */
  const size = useRef({ w: 1, h: 1 });
  const pulling = useRef(false);

  const springs = useRef<{
    win: Springs<{ x: number; y: number; w: number; h: number; r: number; c: number }>;
    fly: Springs<{ x: number; y: number; w: number; h: number; r: number }>;
  }>();
  if (!springs.current) {
    springs.current = {
      // The surface: a window onto the background, plus how far the text has come in.
      win: new Springs({ x: 0, y: 0, w: 1, h: 1, r: 0, c: 0 }, {
        response: 0.44,
        damping: 0.9,
        eps: 0.25,
        on: (v) => {
          const b = bg.current;
          if (!b || !body.current || !back.current) return;
          const px = (n: number) => `${Math.max(0, n)}px`;
          const { w, h } = size.current;
          b.style.clipPath = `inset(${px(v.y)} ${px(w - v.x - v.w)} ${px(h - v.y - v.h)} ${px(v.x)} round ${px(v.r)})`;
          const c = smooth(0.5, 1, v.c / 100);
          body.current.style.opacity = back.current.style.opacity = String(c);
          body.current.style.transform = `translate3d(0,${(1 - c) * 26}px,0)`;
          // What it lands on comes through as the text goes, so there's never an empty panel.
          b.style.opacity = String(smooth(0, 0.6, v.c / 100));
        },
      }),
      // The artwork.
      fly: new Springs({ x: 0, y: 0, w: 1, h: 1, r: 0 }, {
        response: 0.44,
        damping: 0.86,
        eps: 0.25,
        on: (v) => {
          if (art.current) place(art.current, seat.current, v, Math.max(0, v.r));
        },
      }),
    };
  }

  /** Put the art in its resting place and note where that is. */
  const settle = useCallback(() => {
    const a = art.current!;
    a.style.transform = a.style.clipPath = '';
    seat.current = boxOf(a);
    return { ...seat.current, r: radius(a) };
  }, []);
  const full = useCallback(() => {
    size.current = { w: bg.current!.offsetWidth, h: bg.current!.offsetHeight };
    return { x: 0, y: 0, ...size.current, r: 0, c: 100 };
  }, []);

  const open = useCallback<SheetValue['open']>((show, src = null, box = null) => {
    const nested = opened.current;
    lend(null);
    flight.current = {
      src: nested ? null : src,
      box: nested ? null : box,
      from: src ? { ...boxOf(src), r: radius(src) } : null,
      boxFrom: (box ?? src) && boxOf((box ?? src)!),
      // On the week page the art may still be crossfading from another show.
      picture:
        [...(src?.querySelectorAll('img') ?? [])].find(
          (i) => (i.src === show.cover || i.src === artOf(show)) && i.naturalWidth,
        )?.currentSrc ?? '',
      focus: nested ? flight.current.focus : (document.activeElement as HTMLElement | null),
      nested,
    };
    const depth = nested ? (current.current?.depth ?? 0) + 1 : 1;
    history.pushState({ sheet: show, depth }, '', `/anime/${show.id}`);
    opened.current = true;
    setOpen(true);
    setCur((c) => ({ show, depth, n: (c?.n ?? 0) + 1 }));
  }, [lend]);

  const hide = useCallback(
    (kick?: { x: number; y: number }, fall = false) => {
      if (!opened.current) return;
      opened.current = false;
      setOpen(false);
      growing?.end();
      const { win, fly } = springs.current!;
      const f = flight.current;
      if (!fly.moving && !pulling.current) fly.set(settle());
      pulling.current = false;
      // Measure before changing anything, or the browser has to lay the page out twice.
      const seat = fall ? null : homeOf(under.current!, f, current.current?.show.id);
      const home = seat && { ...boxOf(seat[0]), r: radius(seat[0]) };
      const boxHome = seat && { ...boxOf(seat[1]), r: seat[1] === seat[0] ? home!.r : 32 };
      const { w, h } = full();
      document.documentElement.classList.remove('sheet-open');
      document.documentElement.style.background = '';
      under.current!.inert = false;
      root.current!.style.pointerEvents = 'none';

      const end = () => {
        if (opened.current) return;
        lend(null);
        seat?.[0].querySelector('.art-ui')?.animate({ opacity: [0, 1] }, 220);
        setCur(null);
        f.focus?.isConnected && f.focus.focus({ preventScroll: true });
      };
      lend(seat && seat[0]);
      if (home && boxHome) {
        fly.to(home, { velocity: kick });
        win.to({ ...boxHome, c: 0 }, { done: end });
      } else {
        fly.to({ y: h + 40 }, { velocity: kick && { y: kick.y } });
        win.to({ x: 0, y: h, w, h: 0, r: 40, c: 0 }, { done: end });
      }
    },
    [full, lend, settle],
  );

  const close = useCallback(
    (kick?: { x: number; y: number }) => {
      if (!opened.current) return;
      const depth = current.current?.depth ?? 1;
      hide(kick);
      history.go(-depth);
    },
    [hide],
  );

  // Launch once the new show is in the page.
  const launch = cur?.n;
  useLayoutEffect(() => {
    if (!launch || !opened.current) return;
    const { win, fly } = springs.current!;
    const f = flight.current;
    root.current!.scrollTop = 0;
    root.current!.style.pointerEvents = '';
    document.documentElement.classList.add('sheet-open');
    under.current!.inert = true;

    const to = settle();
    const at = full();
    const floor = { x: 0, y: at.h, w: at.w, h: 0 };
    if (f.src) lend(f.src);
    win.set(f.nested ? { ...at, c: 0 } : { ...(f.boxFrom ?? floor), r: 32, c: 0 });
    fly.set(f.from ?? { ...to, y: at.h + 40 });
    growing?.end();
    let end!: () => void;
    const done = new Promise<void>((resolve) => (end = resolve));
    growing = {
      done,
      end: () => {
        growing = null;
        end();
      },
    };
    win.to(at, {
      done: () => {
        growing?.end();
        // The strip reserved for the page's scrollbar should match the sheet.
        document.documentElement.style.background = getComputedStyle(bg.current!).backgroundColor;
      },
    });
    fly.to(to, { done: settle });
    back.current!.focus({ preventScroll: true });
  }, [launch, full, lend, settle]);

  // Browser back and forward.
  useEffect(() => {
    // After a reload the server has rendered the show as a full page, so this entry isn't a sheet any more.
    if (history.state?.sheet) {
      history.replaceState({ ...history.state, sheet: undefined, depth: undefined }, '');
    }
    const onPop = (e: PopStateEvent) => {
      const s = e.state as { sheet?: Show; depth?: number } | null;
      if (s?.sheet) {
        if (opened.current && current.current?.show.id === s.sheet.id) return;
        // Coming back to a show from a page it led to, it grows out of that page's Back button.
        const seat = document.querySelector<HTMLElement>(`[data-seat="${s.sheet.id}"]`);
        const from = !opened.current && seat && inSight(seat) ? { ...boxOf(seat), r: radius(seat) } : null;
        flight.current = {
          ...grounded,
          from,
          boxFrom: from,
          picture: from ? artOf(s.sheet) : '',
          focus: flight.current.focus,
          nested: opened.current,
        };
        lend(from && seat);
        opened.current = true;
        setOpen(true);
        setCur((c) => ({ show: s.sheet!, depth: s.depth ?? 1, n: (c?.n ?? 0) + 1 }));
      } else hide();
    };
    addEventListener('popstate', onPop);
    return () => removeEventListener('popstate', onPop);
  }, [hide, lend]);

  // Following a link out of the sheet (a studio, a voice actor) moves the page underneath. The sheet
  // stays until that page is there, then hands it the artwork.
  useEffect(() => {
    if (pathname.startsWith('/anime/')) return;
    const id = requestAnimationFrame(() => hide());
    return () => cancelAnimationFrame(id);
  }, [pathname, hide]);
  const follow = (e: Click) => {
    const a = (e.target as Element).closest('a');
    if (!a || a.origin !== location.origin) return;
    if (current.current && root.current!.contains(a)) {
      came.set(a.pathname, { show: current.current.show, picture: flight.current.picture });
    }
    else came.delete(a.pathname);
  };

  useEffect(() => {
    if (!cur || !isOpen) return;
    const mine = `${title(cur.show)} - ANNIE`;
    let theirs = document.title;
    // The page underneath can change meanwhile, and names the tab when it does.
    const name = () => {
      if (document.title === mine) return;
      theirs = document.title;
      document.title = mine;
    };
    name();
    const watch = new MutationObserver(name);
    watch.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => {
      watch.disconnect();
      if (document.title === mine) document.title = theirs;
    };
  }, [cur, isOpen, title]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
    };
    const onResize = () => {
      const { win, fly } = springs.current!;
      fly.set(settle());
      settle();
      win.set(full());
    };
    addEventListener('keydown', onKey);
    addEventListener('resize', onResize);
    return () => {
      removeEventListener('keydown', onKey);
      removeEventListener('resize', onResize);
    };
  }, [isOpen, close, full, settle]);

  // Pull the artwork down to put it back.
  useEffect(() => {
    const el = root.current!;
    const { win, fly } = springs.current!;
    return drag<{ base: Box & { r: number }; top: number }>(el, {
      own: [art.current!],
      grab: (e) => opened.current && !!(e.target as Element).closest('.s-art'),
      start: ({ dx, dy }) => {
        if (Math.abs(dy) <= Math.abs(dx)) return null;
        const base = fly.moving ? { ...fly.v } : settle();
        fly.set(base);
        win.hold();
        return { base, top: el.scrollTop };
      },
      move: ({ base: B, top }, { dx, dy }) => {
        const pull = dy - top;
        if (pull <= 0) {
          el.scrollTop = top - dy;
          return;
        }
        pulling.current = true;
        const at = full();
        const p = clamp(pull / at.h, 0, 1);
        const k = 1 - p * 0.5;
        fly.set({ x: B.x + dx + (B.w * (1 - k)) / 2, y: B.y + pull * 0.9, w: B.w * k, h: B.h * k, r: 30 });
        win.set({
          x: p * 60 + Math.max(0, dx * p),
          y: pull * 0.7,
          w: at.w - p * 120,
          h: at.h - pull * 0.7,
          r: 40,
          c: Math.max(50, 100 - p * 260),
        });
      },
      end: ({ base }, { dy, vx, vy, cancelled }) => {
        if (!pulling.current) {
          settle();
          return;
        }
        if (!cancelled && vy > -200 && (vy > 500 || dy > innerHeight * 0.2)) {
          close({ x: vx, y: vy });
          return;
        }
        pulling.current = false;
        win.to(full());
        fly.to(base, { velocity: { x: vx, y: vy }, done: settle });
      },
    });
  }, [close, full, settle]);

  const value = useMemo(
    () => ({
      isOpen: () => opened.current,
      isUp: () => current.current !== null,
      open,
      close: () => close(),
      leave: () => hide(undefined, true),
    }),
    [open, close, hide],
  );
  const show = cur?.show;

  return (
    <SheetContext.Provider value={value}>
      <div ref={under} onClickCapture={follow}>
        {children}
      </div>
      <div
        ref={root}
        className="sheet"
        role="dialog"
        aria-modal="true"
        aria-label={show && title(show)}
        hidden={!cur}
        onClickCapture={follow}
        style={{ '--c': show?.color ?? '#8aa0a8' } as CSSProperties}
      >
        <div ref={bg} className="s-bg" />
        <button ref={back} type="button" className="round s-back" aria-label="Close" onClick={() => close()}>
          <ChevronDown />
        </button>
        <div className="s-grid">
          <div
            ref={art}
            className="s-art"
            style={{ backgroundImage: flight.current.picture ? `url("${flight.current.picture}")` : undefined }}
          >
            {show && <Art key={show.id} show={show} />}
          </div>
          <div ref={body} className="s-body">
            {show && <ShowBody key={show.id} show={show} />}
          </div>
        </div>
      </div>
      {dock}
    </SheetContext.Provider>
  );
}
