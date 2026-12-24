// Preferences, kept in this browser only. public/boot.js reads `theme` before first paint; keep
// the key and shape in step with it.

export type Theme = 'system' | 'light' | 'dark';
export type Language = 'system' | 'de' | 'en';
export type DietFilter = 'all' | 'vegetarian' | 'vegan';

type Settings = {
  theme: Theme;
  language: Language;
  /** Last outlet looked at. */
  outlet: number | null;
  /** Where the app opens: the last outlet looked at, or always the same one (an outlet id; 0 is the Overview). */
  startOutlet: 'last' | number;
  /** The bar's order, as outlet ids (0 is the Overview); empty is the usual one. Read it through tabOrder(). */
  tabOrder: number[];
  /** The tabs put away; everything else is in the bar (lib/tabs.ts). */
  hiddenTabs: number[];
  /** The simplified view: dishes as name and price, without dish photos, nutrition or CO₂. */
  simple: boolean;
  diet: DietFilter;
  noPork: boolean;
  /** Allergen codes (A, H, K …) to steer clear of. */
  avoid: string[];
  /** Hide non-matching dishes instead of dimming them. */
  hide: boolean;
  /** Favourite dishes, by their German name in lower case (ids change every day). */
  favorites: string[];
  /** Display names of favourites, for listing ones that aren't on the menu right now. */
  favoriteNames: Record<string, { de: string; en: string }>;
  /** Point out a favourite that's on at another outlet the same day. */
  favoriteHint: boolean;
};

const KEY = 'cantina:settings';

const DEFAULTS: Settings = {
  theme: 'system',
  language: 'system',
  outlet: null,
  startOutlet: 'last',
  tabOrder: [],
  hiddenTabs: [],
  simple: false,
  diet: 'all',
  noPork: false,
  avoid: [],
  hide: false,
  favorites: [],
  favoriteNames: {},
  favoriteHint: true,
};

const oneOf = <T>(value: unknown, options: readonly T[], otherwise: T): T => (options.includes(value as T) ? (value as T) : otherwise);
const each = <T>(value: unknown, ok: (entry: unknown) => entry is T): T[] => (Array.isArray(value) ? [...new Set(value.filter(ok))] : []);
const isId = (value: unknown): value is number => Number.isInteger(value);
const isWord = (value: unknown): value is string => typeof value === 'string' && value !== '';

/** What's stored, setting by setting: one that makes no sense falls back, and the others (the favourites) stay. */
function clean(saved: any): Settings {
  const flag = (key: keyof Settings) => (typeof saved?.[key] === 'boolean' ? saved[key] : DEFAULTS[key]) as boolean;
  const names = Object.entries(saved?.favoriteNames ?? {}) as [string, any][];
  return {
    theme: oneOf(saved?.theme, ['system', 'light', 'dark'], DEFAULTS.theme),
    language: oneOf(saved?.language, ['system', 'de', 'en'], DEFAULTS.language),
    outlet: isId(saved?.outlet) ? saved.outlet : null,
    startOutlet: isId(saved?.startOutlet) ? saved.startOutlet : 'last',
    tabOrder: each(saved?.tabOrder, isId),
    hiddenTabs: each(saved?.hiddenTabs, isId),
    simple: flag('simple'),
    diet: oneOf(saved?.diet, ['all', 'vegetarian', 'vegan'], DEFAULTS.diet),
    noPork: flag('noPork'),
    avoid: each(saved?.avoid, isWord),
    hide: flag('hide'),
    favorites: each(saved?.favorites, isWord),
    favoriteNames: Object.fromEntries(names.filter(([, name]) => isWord(name?.de) && isWord(name.en))),
    favoriteHint: flag('favoriteHint'),
  };
}

function load(): Settings {
  try {
    return clean(JSON.parse(localStorage.getItem(KEY) ?? '{}'));
  } catch {
    return clean({});
  }
}

export const settings = $state<Settings>(load());

$effect.root(() => {
  $effect(() => {
    const snapshot = JSON.stringify(settings);
    try {
      localStorage.setItem(KEY, snapshot);
    } catch {
      // Private mode or full storage: preferences just won't survive a reload.
    }
  });
});

// Another tab changed them (e.g. the installed app and a browser tab side by side).
addEventListener('storage', (event) => {
  if (event.key !== KEY || !event.newValue) return;
  try {
    Object.assign(settings, clean(JSON.parse(event.newValue)));
  } catch {}
});

export const favoriteKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, ' ');

export function isFavorite(name: string): boolean {
  return settings.favorites.includes(favoriteKey(name));
}

export function toggleFavorite(name: { de: string; en: string }): boolean {
  const key = favoriteKey(name.de);
  const on = !settings.favorites.includes(key);
  settings.favorites = on ? [...settings.favorites, key] : settings.favorites.filter((f) => f !== key);
  if (on) settings.favoriteNames = { ...settings.favoriteNames, [key]: { de: name.de, en: name.en } };
  else {
    const { [key]: _, ...rest } = settings.favoriteNames;
    settings.favoriteNames = rest;
  }
  return on;
}

/** Filters set in Settings (the diet switch sits in the menu itself and isn't counted). */
export function filtersActive(): number {
  return (settings.noPork ? 1 : 0) + settings.avoid.length;
}

export function resetFilters() {
  settings.diet = 'all';
  settings.noPork = false;
  settings.avoid = [];
}
