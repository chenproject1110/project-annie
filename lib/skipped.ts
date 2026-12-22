/** Shows you've passed on while swiping, so they don't come up again. Kept on this device. */
const KEY = 'annie_skipped';
const MOST = 3000;

export function readSkipped(): Set<number> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as number[]);
  } catch {
    return new Set();
  }
}

export function setSkipped(ids: number[], skip: boolean) {
  const all = readSkipped();
  for (const id of ids) {
    all.delete(id);
    if (skip) all.add(id);
  }
  try {
    localStorage.setItem(KEY, JSON.stringify([...all].slice(-MOST)));
  } catch {
    /* they'll come up again */
  }
}
