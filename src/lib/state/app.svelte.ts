// What's on screen and where it came from: the menu document, the chosen outlet and day, the
// open dish, and the clock. The URL mirrors it (/elbe/2026-10-01?dish=…) so any view can be
// shared or bookmarked, and the back button closes an open dish.

import type { Assortment, MenuDoc, Outlet, Section } from '../data/types';
import { dayToShow, moveDay } from '../day';
import { keptTabs, orderTabs, startTab, visibleTabs } from '../tabs';
import { savedMenu } from '../data/saved';
import { addDays, berlinNow, isDay, weekday, type Now } from '../time';
import { settings } from './settings.svelte';
import { loadCensus } from '../census';

const CACHE_KEY = 'cantina:menu';

/**
 * The "outlet" id of the Overview tab (every outlet's menu in one list). No real outlet has id 0,
 * so it can live wherever an outlet id does: the selection, the URL, the saved start outlet.
 */
export const OVERVIEW = 0;
const OVERVIEW_SLUG = 'overview';

export const isOverview = () => app.outletId === OVERVIEW;
/** Refetch when the tab comes back after this long. */
const REFRESH_AFTER = 10 * 60_000;
/** A request that hasn't answered by now is given up, so the next one gets its turn. */
const GIVE_UP = 30_000;

type Status = 'loading' | 'ready' | 'error';

export const app = $state({
  doc: null as MenuDoc | null,
  status: 'loading' as Status,
  /** Showing a saved copy because the network failed. */
  offline: false,
  loadedAt: 0,
  outletId: null as number | null,
  date: '',
  /** Somebody picked that day (a tap, a dated link); otherwise the menu follows today (lib/day.ts). */
  picked: false,
  dishId: null as number | null,
  palette: false,
  /** Settings open, and at which section. */
  settings: false as false | 'general' | 'filters',
  favorites: false,
  now: berlinNow(),
});

// --- Loading --------------------------------------------------------------------------------------

function readCache(): MenuDoc | null {
  try {
    return savedMenu(JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

function writeCache(doc: MenuDoc) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(doc));
  } catch {}
}

let loading: Promise<void> | null = null;

export function load(): Promise<void> {
  loading ??= (async () => {
    if (!app.doc) {
      const cached = readCache();
      if (cached) adopt(cached);
    }
    const giveUp = new AbortController();
    const timer = setTimeout(() => giveUp.abort(), GIVE_UP);
    try {
      const res = await fetch('/api/menu', { headers: { accept: 'application/json' }, signal: giveUp.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const doc = (await res.json()) as MenuDoc;
      adopt(doc);
      dropLostDish();
      writeCache(doc);
      app.offline = false;
      app.loadedAt = Date.now();
    } catch {
      if (app.doc) app.offline = true;
      else app.status = 'error';
    } finally {
      clearTimeout(timer);
    }
  })().finally(() => (loading = null));
  return loading;
}

/** A link to a dish that has left the menu: nothing to show, so it goes from the address too. */
function dropLostDish() {
  if (app.dishId == null || findDish(app.dishId)) return;
  app.dishId = null;
  pushedDish = false;
  toUrl();
}

function adopt(doc: MenuDoc) {
  const first = !app.doc;
  app.doc = doc;
  app.status = 'ready';
  if (first) {
    fromUrl();
    loadCensus();
    return;
  }
  if (app.outletId !== OVERVIEW && !doc.outlets.some((o) => o.id === app.outletId)) app.outletId = defaultOutlet();
  // The saved copy may have ended last Friday: with the fresh menu, on to today.
  showDay(app.date, app.picked);
}

addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  tick();
  if (Date.now() - app.loadedAt > REFRESH_AFTER) void load();
});
addEventListener('online', () => void load());

// --- The clock ------------------------------------------------------------------------------------

function tick() {
  const previous = app.now.date;
  app.now = berlinNow();
  // Past midnight with "today" on screen: follow the day over.
  if (app.doc && app.now.date !== previous) showDay(app.date, app.picked);
  // No menu yet, an old one, or a new day: asked again without a tap.
  if (document.visibilityState !== 'visible') return;
  if (app.status === 'error' || app.offline || app.now.date !== previous || (app.loadedAt && Date.now() - app.loadedAt > 3 * REFRESH_AFTER)) void load();
}
setInterval(tick, 30_000);

// --- Selection ------------------------------------------------------------------------------------

export const shortName = (name: string) => name.replace(/^Kochwerk\s+/i, '');

export const outletSlug = (outlet: Outlet) =>
  shortName(outlet.name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** Every tab in this device's order: the Overview and the outlets, hidden ones included (lib/tabs.ts). */
export const tabOrder = (): number[] => orderTabs(settings.tabOrder, [OVERVIEW, ...(app.doc?.outlets ?? []).map((o) => o.id)]);

/** The tabs that weren't put away in Settings. */
export const tabsKept = (): number[] => keptTabs(tabOrder(), settings.hiddenTabs);

/** What the bar shows: the kept tabs, and the outlet on screen even if it's hidden. */
export const tabsShown = (): number[] => visibleTabs(tabOrder(), settings.hiddenTabs, app.outletId);

/** Every outlet, in this device's order. */
export const outletsInOrder = (): Outlet[] => tabOrder().flatMap((id) => app.doc?.outlets.find((o) => o.id === id) ?? []);

/** The outlet the app opens on: the one set in Settings, else the last one looked at. */
export function defaultOutlet(): number | null {
  return startTab(settings.startOutlet === 'last' ? settings.outlet : settings.startOutlet, tabOrder(), settings.hiddenTabs, OVERVIEW);
}

/** Today on a weekday, the coming Monday at the weekend; the menu's last day if it ends before that. */
export const defaultDate = (doc: MenuDoc | null): string => dayToShow(app.now.date, doc?.days);

/** Every weekday from the Monday of the first week with data to the Friday of the last. */
export function dayList(doc: MenuDoc | null): string[] {
  if (!doc) return [];
  const known = [...doc.days, defaultDate(doc)].sort();
  const start = addDays(known[0], -weekday(known[0]));
  const last = known.at(-1)!;
  const end = addDays(last, 4 - Math.min(weekday(last), 4));
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) if (weekday(d) < 5) out.push(d);
  return out;
}

export function outlet(): Outlet | null {
  return app.doc?.outlets.find((o) => o.id === app.outletId) ?? null;
}

export function sectionsFor(outletId: number | null, date: string): Section[] {
  if (!app.doc || outletId == null) return [];
  return app.doc.menus[outletId]?.[date] ?? [];
}

export function assortmentsFor(outletId: number | null, date: string): Assortment[] {
  if (!app.doc || outletId == null) return [];
  return (app.doc.assortments[outletId] ?? []).filter((a) => (!a.from || a.from <= date) && (!a.to || a.to >= date));
}

export function setOutlet(id: number) {
  if (id === app.outletId) return;
  app.outletId = id;
  settings.outlet = id;
  toUrl();
}

function showDay(date: string, picked: boolean) {
  const next = moveDay({ date, picked }, app.now.date, app.doc?.days);
  app.date = next.date;
  app.picked = next.picked;
  toUrl();
}

/** A day somebody picked: it stays, unless it's today, which the menu follows. */
export const setDate = (date: string) => showDay(date, true);

/** Back to today, and following it. */
export const goToday = () => showDay('', false);

export function stepDay(delta: number) {
  const days = dayList(app.doc);
  const index = days.indexOf(app.date);
  const next = days[Math.max(0, Math.min(days.length - 1, (index === -1 ? 0 : index) + delta))];
  if (next) setDate(next);
}

// --- URL ------------------------------------------------------------------------------------------

let pushedDish = false;

function fromUrl() {
  const doc = app.doc;
  if (!doc) return;
  const [slug, date] = location.pathname.split('/').filter(Boolean);
  const fromSlug = slug === OVERVIEW_SLUG ? OVERVIEW : doc.outlets.find((o) => outletSlug(o) === slug)?.id;
  app.outletId = fromSlug ?? defaultOutlet();
  const dated = isDay(date);
  const dish = Number(new URLSearchParams(location.search).get('dish'));
  app.dishId = dish > 0 ? dish : null;
  pushedDish = false;
  showDay(dated ? date : '', dated);
}

function path(): string {
  const current = outlet();
  const slug = isOverview() ? OVERVIEW_SLUG : current ? outletSlug(current) : null;
  if (!slug) return '/';
  const date = app.picked ? `/${app.date}` : '';
  return `/${slug}${date}${app.dishId ? `?dish=${app.dishId}` : ''}`;
}

function toUrl(replace = true) {
  const next = path();
  if (next === location.pathname + location.search) return;
  if (replace) history.replaceState(null, '', next);
  else history.pushState(null, '', next);
}

addEventListener('popstate', () => {
  pushedDish = false;
  fromUrl();
});

export function openDish(id: number) {
  app.dishId = id;
  toUrl(pushedDish);
  pushedDish = true;
}

export function closeDish() {
  if (app.dishId == null) return;
  app.dishId = null;
  // At once, not when the browser gets there: a second tap must not go back twice, out of the app.
  if (pushedDish) {
    pushedDish = false;
    history.back();
  } else toUrl();
}

/** Everything needed to show the open dish: where it's served, on which day, in which station. */
export function findDish(id: number | null) {
  const doc = app.doc;
  if (!doc || id == null) return null;
  const search = (outletId: number, date: string | null, sections: Section[]) => {
    for (const section of sections) {
      const dish = section.dishes.find((d) => d.id === id);
      if (dish) return { dish, section, outletId, date };
    }
    return null;
  };
  // The selected outlet and day first: the same dish id never repeats across days, but be exact.
  const here = app.outletId != null ? search(app.outletId, app.date, sectionsFor(app.outletId, app.date)) : null;
  if (here) return here;
  for (const [outletId, byDate] of Object.entries(doc.menus)) {
    for (const [date, sections] of Object.entries(byDate)) {
      const hit = search(Number(outletId), date, sections);
      if (hit) return hit;
    }
  }
  for (const [outletId, menus] of Object.entries(doc.assortments)) {
    for (const menu of menus) {
      const hit = search(Number(outletId), null, menu.sections);
      if (hit) return hit;
    }
  }
  return null;
}

export type { Now };
