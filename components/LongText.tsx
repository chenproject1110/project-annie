'use client';

import { useState } from 'react';

/** A few lines of text with the rest one tap away. */
export function LongText({ text, hush = false }: { text: string; hush?: boolean }) {
  const [open, setOpen] = useState(false);
  const [shown, setShown] = useState(false);
  const hidden = hush && !shown;
  const long = text.length > 280;
  return (
    <>
      <p className={`s-desc${long && !open ? ' cut' : ''}${hidden ? ' hush' : ''}`} aria-hidden={hidden}>
        {text}
      </p>
      {hidden ? (
        <button type="button" className="more" onClick={() => setShown(true)}>
          Show synopsis
        </button>
      ) : (
        long && (
          <button type="button" className="more" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Read less' : 'Read more'}
          </button>
        )
      )}
    </>
  );
}
