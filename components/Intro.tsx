'use client';

import { useEffect, useRef, useState } from 'react';
import { LINES } from '@/lib/lines';
import { inSight, ready } from '@/lib/settled';
import { Mark } from './Mark';

/**
 * What you see while the first page gets ready, whichever page that is: the mark, the name and a
 * line, which then fly to their place in the corner. Drawn by the server and switched on by a
 * script in the page, so it's there from the first frame.
 */

/** Long enough to read the line. */
const LEAST = 1800;
const MOST = 3600;
const GLIDE = 'cubic-bezier(0.5, 0, 0.1, 1)';

// A link opened in a new tab from ANNIE itself isn't an arrival, so that one goes straight to its page.
const script = `(function(){try{
if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
var t=(performance.getEntriesByType('navigation')[0]||{}).type;
if(t==='navigate'&&document.referrer.indexOf(location.origin+'/')===0)return;
var l=${JSON.stringify(LINES)},n=+localStorage.getItem('annie_line')||0;
localStorage.setItem('annie_line',(n+1)%l.length);
document.querySelector('.intro p').textContent=l[n%l.length];
var h=document.documentElement;h.classList.add('intro-on','welcomed');performance.mark('intro');
setTimeout(function(){h.classList.remove('intro-on')},9000)}catch(e){}})()`;

export function Intro() {
  const root = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);

  useEffect(() => {
    const html = document.documentElement;
    if (!html.classList.contains('intro-on')) return setOver(true);
    const began = performance.getEntriesByName('intro')[0]?.startTime ?? 0;
    let flying = false;

    const fly = () => {
      if (flying) return;
      flying = true;
      const el = root.current!;
      const main = document.querySelector('main');
      const parts: [Element | null, Element | null][] = [
        [el.querySelector('svg'), document.querySelector('.brand svg')],
        [el.querySelector('b'), document.querySelector('.brand span')],
      ];
      const time = { duration: 760, easing: GLIDE, fill: 'forwards' } as const;
      const flights = parts.map(([part, seat]) => {
        const a = part!.getBoundingClientRect();
        const b = seat?.getBoundingClientRect();
        // On a phone the corner only has room for the mark, and halfway down a page there's no corner.
        if (!inSight(b)) return part!.animate({ opacity: 0 }, { ...time, duration: 220 });
        return part!.animate(
          { transform: `translate(${b!.x - a.x}px, ${b!.y - a.y}px) scale(${b!.height / a.height})` },
          time,
        );
      });
      el.querySelector('p')!.animate({ opacity: 0 }, { duration: 200, fill: 'forwards' });
      el.querySelector('i')!.animate({ opacity: 0 }, { duration: 520, delay: 160, easing: 'ease-out', fill: 'forwards' });
      main?.animate(
        { transform: ['translateY(26px) scale(0.985)', 'none'] },
        { duration: 820, delay: 120, easing: 'cubic-bezier(0.2, 0.9, 0.25, 1)', fill: 'backwards' },
      );
      Promise.all(flights.map((f) => f.finished)).then(() => {
        html.classList.remove('intro-on');
        setOver(true);
      });
    };

    // Off as soon as the page is there; a tap skips the wait.
    const check = setInterval(() => {
      const t = performance.now() - began;
      if (t > MOST || (t > LEAST && ready())) fly();
    }, 60);
    addEventListener('pointerdown', fly);
    addEventListener('keydown', fly);
    return () => {
      clearInterval(check);
      removeEventListener('pointerdown', fly);
      removeEventListener('keydown', fly);
    };
  }, []);

  if (over) return null;
  return (
    <>
      <div ref={root} className="intro" aria-hidden>
        <i />
        <div>
          <Mark size={104} />
          <b>ANNIE</b>
          <p suppressHydrationWarning>{LINES[0]}</p>
        </div>
      </div>
      <script dangerouslySetInnerHTML={{ __html: script }} />
    </>
  );
}
