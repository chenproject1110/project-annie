import type { ReactNode } from 'react';
import Link from 'next/link';
import type { Show } from '@/lib/anilist';
import { Blank } from './Blank';
import { Tile } from './Cover';
import { Keep } from './Keep';
import { Rail } from './Rail';

interface ShelfProps {
  title: ReactNode;
  note?: string;
  /** Undefined while they're loading. */
  shows?: Show[];
  link?: { label: string; href: string };
  /** The first one on its page, so its covers don't wait. */
  first?: boolean;
  /** The line under each title. */
  line?: (s: Show) => ReactNode;
}

/** A heading and a sideways row of covers. */
export function Shelf({ title, note, shows, link, first, line = (s) => s.studio }: ShelfProps) {
  return (
    <section>
      <h2>
        {title}
        {note && <small>{note}</small>}
        {link && (
          <small>
            <Link href={link.href} className="link">
              {link.label}
            </Link>
          </small>
        )}
      </h2>
      <Keep className="blend">
        {shows ? (
          <div key="shows">
            <Rail>
              {shows.map((s, i) => (
                <Tile key={s.id} show={s} note={line(s)} place={first ? i : undefined} />
              ))}
            </Rail>
          </div>
        ) : (
          <div key="wait">
            <Blank count={8} className="rail" />
          </div>
        )}
      </Keep>
    </section>
  );
}
