// Which outlets the bar offers, and in what order: Clinch's tabs setting (its client/src/lib/tabs.ts),
// with outlet ids for views. `usual` is the app's own order: the Overview, then Kochwerk's outlets.
//
// The setting holds the tabs put away, not the ones kept, so an outlet Kochwerk opens later turns up
// for everybody. A hidden outlet is still there: its links open it, and its tab is back for as long as
// it's the page on screen, because a bar with nothing marked in it doesn't say where you are.
//
// No Svelte and no DOM here, so the tests load it as it is.

const ids = (stored: unknown): number[] => (Array.isArray(stored) ? [...new Set(stored)].filter((id) => Number.isInteger(id)) : []);

/**
 * The stored order with every tab in it once. One it has never heard of goes where the app would put
 * it: behind the one it follows in the usual order.
 */
export function orderTabs(stored: unknown, usual: readonly number[]): number[] {
  const order = ids(stored).filter((id) => usual.includes(id));
  usual.forEach((id, i) => {
    if (!order.includes(id)) order.splice(i === 0 ? 0 : order.indexOf(usual[i - 1]) + 1, 0, id);
  });
  return order;
}

/** The tabs that weren't put away. Hiding every one of them hides none. */
export function keptTabs(order: readonly number[], hidden: unknown): number[] {
  const away = ids(hidden);
  const kept = order.filter((id) => !away.includes(id));
  return kept.length ? kept : [...order];
}

/** The bar: the kept tabs, and the one on screen wherever it belongs. */
export function visibleTabs(order: readonly number[], hidden: unknown, current: number | null): number[] {
  const kept = keptTabs(order, hidden);
  return order.filter((id) => kept.includes(id) || id === current);
}

/** The tab to open on: the wanted one while it has a tab, else the first outlet that does, else the Overview. */
export function startTab(wanted: number | null, order: readonly number[], hidden: unknown, overview: number): number | null {
  const kept = keptTabs(order, hidden);
  if (wanted != null && kept.includes(wanted)) return wanted;
  return kept.find((id) => id !== overview) ?? kept[0] ?? null;
}
