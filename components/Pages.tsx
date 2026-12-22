'use client';

import { useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { arrival } from '@/lib/arrival';
import { whenCovered } from './Sheet';
import { GlobalLayoutRouterContext, LayoutRouterContext } from 'next/dist/shared/lib/app-router-context.shared-runtime';

/**
 * Glides from one page to the next. The router swaps pages the moment the new one is ready, which
 * reads as a flash, so this holds the old page on screen until the browser has a picture of it to
 * carry off. Next has no hook for that; keeping its own context still for a moment is the way in.
 */

type Tree = [segment: string | string[], parallel: { children?: Tree }, ...rest: unknown[]];

/** The path on screen, without its ?search part: changing a filter isn't a new page. */
function placeOf(tree: Tree): string {
  const path: string[] = [];
  for (let node = tree[1].children; node; node = node[1].children) {
    const name = Array.isArray(node[0]) ? node[0][1] : node[0];
    if (!name.startsWith('__PAGE__')) path.push(name);
  }
  return path.join('/');
}

const TABS = ['', 'browse', 'search', 'profile'];

/** Tabs slide the way they sit in the dock; anything deeper comes forward, and goes back. */
function wayOf(from: string, to: string, back: boolean) {
  const [a, b] = [TABS.indexOf(from), TABS.indexOf(to)];
  if (a >= 0 && b >= 0) return a < b ? 'next' : 'prev';
  return back ? 'out' : 'in';
}

export function Pages({ children }: { children: ReactNode }) {
  const router = useContext(LayoutRouterContext);
  /** This one tells a page to scroll to its top, which must not reach the old page. */
  const orders = useContext(GlobalLayoutRouterContext);
  const place = router ? placeOf(router.tree as unknown as Tree) : '';
  const [shown, setShown] = useState(place);
  /** The router as the page on screen last knew it. */
  const kept = useRef({ router, orders });
  const box = useRef<HTMLDivElement>(null);
  const scrolls = useRef(new Map<string, number>());
  const back = useRef(false);

  useLayoutEffect(() => {
    if (place === shown) kept.current = { router, orders };
  });

  useEffect(() => {
    // The browser would scroll the old page to where the new one was left.
    history.scrollRestoration = 'manual';
    const onHide = () => {
      history.scrollRestoration = 'auto';
    };
    const onPop = () => {
      back.current = true;
    };
    const onPress = () => {
      back.current = false;
    };
    addEventListener('pagehide', onHide);
    addEventListener('popstate', onPop);
    addEventListener('pointerdown', onPress, true);
    addEventListener('keydown', onPress, true);
    return () => {
      removeEventListener('pagehide', onHide);
      removeEventListener('popstate', onPop);
      removeEventListener('pointerdown', onPress, true);
      removeEventListener('keydown', onPress, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (place === shown) return;
    const html = document.documentElement;
    const isBack = back.current;
    back.current = false;
    scrolls.current.set(shown, scrollY);
    const landed = () => isBack && scrollTo(0, scrolls.current.get(place) ?? 0);

    // Under an open show there's nothing to see, and the show has its own way of closing.
    const covered = !!document.querySelector('.sheet:not([hidden])');
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let gone = false;
    // The page is already arriving as a whole.
    const still = () => {
      for (const el of box.current!.querySelectorAll<HTMLElement>('.enter')) el.style.animation = 'none';
    };
    if (covered || calm || !document.startViewTransition) {
      const swap = () => {
        if (gone) return;
        arrival.back = isBack;
        setShown(place);
        requestAnimationFrame(() => {
          landed();
          still();
        });
      };
      // A show that's still opening has to hide the old page first.
      const cover = covered && whenCovered();
      if (cover) cover.then(swap);
      else swap();
      return () => {
        gone = true;
      };
    }

    html.dataset.way = wayOf(shown, place, isBack);
    const change = document.startViewTransition(() => {
      if (gone) return;
      arrival.back = isBack;
      flushSync(() => setShown(place));
      landed();
      still();
    });
    change.ready.catch(() => {
      /* skipped, because another page was opened meanwhile */
    });
    return () => {
      gone = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `shown` follows `place`, it doesn't lead
  }, [place]);

  // On the server there's no old page to hold.
  if (typeof window === 'undefined') return <div>{children}</div>;
  const now = place === shown ? { router, orders } : kept.current;
  return (
    <GlobalLayoutRouterContext.Provider value={now.orders}>
      <LayoutRouterContext.Provider value={now.router}>
        <div ref={box}>{children}</div>
      </LayoutRouterContext.Provider>
    </GlobalLayoutRouterContext.Provider>
  );
}
