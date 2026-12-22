'use client';

import { useEffect } from 'react';

/** Names the tab, for a page that was opened before its name was known. */
export function TabName({ name }: { name: string }) {
  useEffect(() => {
    document.title = `${name} - ANNIE`;
  }, [name]);
  return null;
}
