'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Home, Layers, LibraryBig, Search } from 'lucide-react';
import { useSettled } from '@/lib/settled';
import { useSheet } from './Sheet';

const TABS = [
  { href: '/', label: 'Home', icon: Home },
  { href: '/browse', label: 'Seasons', icon: Layers },
  { href: '/search', label: 'Explore', icon: Search },
  { href: '/profile', label: 'Library', icon: LibraryBig },
];

export function Dock() {
  const pathname = usePathname();
  const router = useRouter();
  const { isOpen, close, leave } = useSheet();
  const settled = useSettled();

  // A show opens over the page you were on, so its link doesn't change the tab.
  const page = useRef(-1);
  if (!pathname.startsWith('/anime/')) page.current = TABS.findIndex((t) => t.href === pathname);

  // Move the highlight on tap, not when the page arrives.
  const [tapped, setTapped] = useState<number | null>(null);
  useEffect(() => setTapped(null), [pathname]);
  const at = tapped ?? page.current;
  // If the page takes a moment, the old one steps back to say so.
  useEffect(() => {
    document.documentElement.classList.toggle('going', tapped !== null);
  }, [tapped]);

  return (
    <nav className="dock" aria-label="Main" style={{ '--i': Math.max(0, at) } as CSSProperties}>
      <i aria-hidden style={{ opacity: at < 0 ? 0 : 1 }} />
      {TABS.map(({ href, label, icon: Icon }, i) => (
        <Link
          key={href}
          href={href}
          prefetch={settled} // the whole page, not just its outline, so it's there on tap
          aria-current={i === at ? 'page' : undefined}
          draggable={false}
          onClick={(e) => {
            if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
            if (i === page.current) {
              e.preventDefault();
              if (isOpen()) close();
              else if (location.search) router.push(href);
              else {
                scrollTo({ top: 0, behavior: 'smooth' });
                dispatchEvent(new Event('annie:home'));
              }
              return;
            }
            setTapped(i);
            if (isOpen()) {
              // Take the sheet's place in history, so Back returns to the page under it.
              e.preventDefault();
              leave();
              router.replace(href);
            }
          }}
        >
          <Icon size={21} aria-hidden />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
