import type { ReactNode } from 'react';
import type { Show } from '@/lib/anilist';
import { BackLink } from './BackLink';
import { Blank } from './Blank';
import { Tile } from './Cover';
import { LongText } from './LongText';
import { TabName } from './TabName';

export interface Work {
  show: Show;
  note?: string;
  portrait?: string | null;
}

interface PersonPageProps {
  name: string;
  native?: string | null;
  /** Undefined for a studio, which has no portrait. */
  image?: string | null;
  facts: (string | null | undefined | false)[];
  about?: string | null;
  heading: string;
  works: Work[];
  empty: string;
}

/** Characters, voice actors and studios are the same page: who, then what they've been in. */
export function PersonPage({ name, native, image, facts, about, heading, works, empty }: PersonPageProps) {
  const line: ReactNode = facts.filter(Boolean).join(' / ');
  return (
    <main className="page">
      <TabName name={name} />
      <BackLink />
      <header className="person fade">
        {image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={image} alt="" />
        )}
        <div>
          <h1 className="title">{name}</h1>
          {native && native !== name && (
            <p className="jp" lang="ja">
              {native}
            </p>
          )}
          {line && <p>{line}</p>}
        </div>
      </header>
      {about && (
        <section className="mt-8">
          <LongText text={about} />
        </section>
      )}
      <section>
        <h2>
          {heading}
          {works.length > 0 && <small>{works.length}</small>}
        </h2>
        {works.length === 0 ? (
          <p className="hint">{empty}</p>
        ) : (
          <div className="covers">
            {works.map((w, i) => (
              <Tile key={`${w.show.id}-${i}`} show={w.show} note={w.note} portrait={w.portrait} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export function PersonLoading() {
  return (
    <main className="page" aria-busy="true">
      <BackLink />
      <header className="person">
        <div>
          <p className="title">
            <i className="ghost" />
          </p>
          <p>
            <i className="ghost short" />
          </p>
        </div>
      </header>
      <section>
        <h2>
          <i className="ghost short" />
        </h2>
        <Blank count={12} />
      </section>
    </main>
  );
}
