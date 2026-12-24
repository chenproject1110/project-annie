import { useSyncExternalStore } from 'react';

/**
 * The first page you open gets the whole connection: what's in sight comes first, and the rest once
 * that's here. From then on this stays true, so moving around ANNIE never waits for it.
 */

/** A slow picture shouldn't hold up the others for long. */
const MOST = 3500;

export const inSight = (b?: DOMRect) =>
  !!b?.width && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;

/** Whether the page is there, with the artwork that's in sight. */
export function ready() {
  const main = document.querySelector('main');
  if (!main || main.matches('[aria-busy="true"]') || main.querySelector('.blank, [aria-busy="true"]')) return false;
  if (main.matches('.home') && !main.querySelector('.week.set')) return false;
  return [...main.querySelectorAll('img')].every(
    (i) => i.complete || (i.fetchPriority !== 'high' && !inSight(i.getBoundingClientRect())),
  );
}

let done = false;
const waiting = new Set<() => void>();

if (typeof window !== 'undefined') {
  const check = setInterval(() => {
    if (performance.now() < MOST && !(document.readyState === 'complete' && ready())) return;
    clearInterval(check);
    done = true;
    waiting.forEach((f) => f());
    waiting.clear();
  }, 50);
}

const subscribe = (f: () => void) => {
  waiting.add(f);
  return () => {
    waiting.delete(f);
  };
};

export const useSettled = () => useSyncExternalStore(subscribe, () => done, () => false);
export const settled = () => new Promise<void>((ok) => (done ? ok() : waiting.add(ok)));
