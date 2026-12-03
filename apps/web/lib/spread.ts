/**
 * Re-order one page of results so the same company never appears more than `maxRun` times in a row
 * (one employer posting 20 roles at once shouldn't bury everyone else). Greedy and stable: each slot
 * takes the earliest remaining item that doesn't extend a run; if none can, order is kept.
 * Only reorders within a page, so cursor pagination (computed from the SQL order) stays correct.
 */
export function spreadByKey<T>(items: T[], key: (t: T) => string, maxRun = 2): T[] {
  const rest = [...items];
  const out: T[] = [];
  while (rest.length) {
    const tail = out.slice(-maxRun).map(key);
    const blocked = tail.length === maxRun && tail.every((k) => k === tail[0]) ? tail[0] : null;
    const idx = blocked === null ? 0 : rest.findIndex((t) => key(t) !== blocked);
    out.push(...rest.splice(idx === -1 ? 0 : idx, 1));
  }
  return out;
}
