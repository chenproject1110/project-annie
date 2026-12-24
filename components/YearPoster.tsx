'use client';

import { useEffect, useState } from 'react';
import { Download, Share2 } from 'lucide-react';
import { drawPoster } from '@/lib/poster';
import type { Item } from '@/lib/useItems';
import { useTitle } from '@/context/PrefsContext';
import { Keep } from './Keep';
import { Panel } from './Panel';
import { sumsOf, topOf } from './Stats';
import { toast } from './Toaster';

/** The button on your year, and the picture it makes. */
export function YearPoster({ year, items }: { year: number; items: Item[] }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn soft" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Share2 aria-hidden /> Share it
      </button>
      <Keep>{open && <Preview key="poster" year={year} items={items} onClose={() => setOpen(false)} />}</Keep>
    </>
  );
}

function Preview({ year, items, onClose }: { year: number; items: Item[]; onClose: () => void }) {
  const title = useTitle();
  const [made, setMade] = useState<{ file: File; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let gone = false;
    let url = '';
    drawPoster({
      year,
      shows: items.map((i) => i.show),
      title,
      sums: sumsOf(items).map(([n, unit]) => [n.toLocaleString('en'), unit]),
      genres: topOf(items, (i) => i.show.genres).slice(0, 3).map(([g]) => g),
    }).then(
      (blob) => {
        if (gone) return;
        url = URL.createObjectURL(blob);
        setMade({ url, file: new File([blob], `my-${year}-in-anime.jpg`, { type: blob.type }) });
      },
      () => !gone && setFailed(true),
    );
    return () => {
      gone = true;
      URL.revokeObjectURL(url);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- drawn once, from how the year is right now
  }, []);

  const canShare = !!made && !!navigator.canShare?.({ files: [made.file] });
  const share = () =>
    navigator.share({ files: [made!.file] }).catch((e: Error) => {
      // Closing the share sheet isn't a failure.
      if (e.name !== 'AbortError') toast('That didn’t work. You can still save the picture.', 'lost');
    });

  return (
    <Panel label={`Your ${year} as a picture`} className="poster" onClose={onClose}>
      <div className="paper">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {made && <img className="fade" src={made.url} alt={`Your ${year} in anime`} />}
        {failed && <p className="hint">The artwork didn’t arrive. Check your connection and try again.</p>}
      </div>
      <div className="flex gap-2.5">
        {canShare && (
          <button type="button" className="btn flex-1" onClick={share}>
            <Share2 aria-hidden /> Share
          </button>
        )}
        <a
          className={`btn flex-1${canShare ? ' soft' : ''}`}
          aria-disabled={!made}
          href={made?.url}
          download={made?.file.name}
        >
          <Download aria-hidden /> Save
        </a>
        <button type="button" className="btn soft" onClick={onClose}>
          Close
        </button>
      </div>
    </Panel>
  );
}
