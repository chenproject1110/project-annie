import { useEffect, useState } from 'react';
import { loadCatalogue, type Catalogue, type Part } from './catalogue';

/** The best-known titles, once they're here. `wanted` puts off fetching them until something needs them. */
export function useCatalogue(wanted = true, part?: Part): Catalogue | null {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  useEffect(() => {
    if (!wanted || catalogue) return;
    let gone = false;
    let again: ReturnType<typeof setTimeout>;
    const load = () =>
      loadCatalogue(part).then(
        (c) => !gone && setCatalogue(c),
        () => {
          if (!gone) again = setTimeout(load, 30_000);
        },
      );
    load();
    return () => {
      gone = true;
      clearTimeout(again);
    };
  }, [wanted, catalogue, part]);
  return catalogue;
}
