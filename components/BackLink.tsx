'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';
import { artOf } from '@/lib/sharpen';
import { tint } from '@/lib/tint';
import { useTitle } from '@/context/PrefsContext';
import { cameFrom } from './Sheet';

/**
 * Back to wherever you came from, or `to` if this page was opened on its own. From a show, the
 * show's artwork lands in here and grows out of it again on the way back.
 */
export function BackLink({ to = '/' }: { to?: string }) {
  const router = useRouter();
  const title = useTitle();
  const path = usePathname();
  // The path moves on before the page is off the screen.
  const [from] = useState(() => cameFrom(path));
  const show = from?.show;

  return (
    <Link
      href={to}
      className={`back${show ? ' to' : ''}`}
      style={show ? tint(show) : undefined}
      onClick={(e) => {
        if (history.length < 2 || e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        router.back();
      }}
    >
      {show ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={artOf(show)}
            data-seat={show.id}
            style={from.picture ? { backgroundImage: `url("${from.picture}")` } : undefined}
            alt=""
            decoding="sync"
            draggable={false}
          />
          <span>
            <small>
              <ChevronLeft size={17} aria-hidden /> Back to
            </small>
            <span className="clamp">{title(show)}</span>
          </span>
        </>
      ) : (
        <>
          <ChevronLeft size={20} aria-hidden /> Back
        </>
      )}
    </Link>
  );
}
