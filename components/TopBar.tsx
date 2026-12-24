'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { UploadCloud, Download, LogIn, LogOut, Settings, UserRound, UsersRound } from 'lucide-react';
import { useList } from '@/context/ListContext';
import { useAdmin } from '@/lib/useAdmin';
import { useLeave } from '@/lib/useLeave';
import { Keep } from './Keep';
import { Mark } from './Mark';
import { ThemePick, TitlesPick, ZonePick } from './PrefPicks';

export function TopBar() {
  const { user, ready, unreachable, spare, moveToAccount } = useList();
  const admin = useAdmin();
  const leave = useLeave();
  const [open, setOpen] = useState(false);
  const pop = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!pop.current?.contains(t) && !face.current?.contains(t)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      face.current?.focus();
    };
    addEventListener('pointerdown', onDown);
    addEventListener('keydown', onKey);
    return () => {
      removeEventListener('pointerdown', onDown);
      removeEventListener('keydown', onKey);
    };
  }, [open]);

  const name = user?.name || user?.email.split('@')[0];

  return (
    <>
      <header className="top">
        <Link href="/" className="brand" aria-label="ANNIE, home">
          <Mark />
          <span>ANNIE</span>
        </Link>
        <button
          ref={face}
          type="button"
          className={`face${user ? '' : ' out'}`}
          aria-label="You and display settings"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {name ? name.charAt(0).toUpperCase() : <UserRound size={21} />}
        </button>
      </header>

      <Keep>
        {open && (
          <div key="me" ref={pop} className="pop me">
            <div className="row">
              <div>
                {name ?? 'Your list is on this device'}
                <span>
                  {user
                    ? user.email
                    : unreachable
                      ? 'The account server isn’t answering'
                      : 'Sign in to keep it on every device'}
                </span>
              </div>
              {admin && <span className="tag">Super admin</span>}
            </div>
            {spare > 0 && (
              <button type="button" className="btn soft" onClick={moveToAccount}>
                <UploadCloud size={20} /> Move {spare} from this device
              </button>
            )}
            <div className="lab">
              Appearance
              <ThemePick />
            </div>
            <div className="lab">
              Titles
              <TitlesPick />
            </div>
            <div className="lab">
              Schedule times
              <ZonePick />
            </div>
            <div>
              {ready && !user && (
                <Link href="/login" className="row">
                  <LogIn size={21} /> Sign in
                </Link>
              )}
              {admin && (
                <Link href="/admin" className="row">
                  <UsersRound size={21} /> People
                </Link>
              )}
              <Link href="/import" className="row">
                <Download size={21} /> Import a list
              </Link>
              <Link href="/settings" className="row">
                <Settings size={21} /> All settings
              </Link>
              {user && (
                <button
                  type="button"
                  className="row"
                  onClick={() => {
                    setOpen(false);
                    leave();
                  }}
                >
                  <LogOut size={21} /> Sign out
                </button>
              )}
            </div>
          </div>
        )}
      </Keep>
    </>
  );
}
