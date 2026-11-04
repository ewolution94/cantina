// Light / dark. A device that hasn't picked one (Default) starts from Dashboard's default, and
// without one follows the system; public/boot.js applies the same before first paint, and this
// keeps <html data-theme> and theme-color in step after.

import { readConfig } from '../../../vendor/ewo/elements/config-client.js';
import { themeShift } from '../../../vendor/ewo/elements/theme-shift.js';
import { themeFor } from '../defaults';
import { settings } from './settings.svelte';

type Theme = typeof settings.theme;

/** The pick, with Default standing for Dashboard's theme: light, dark, or `system`. */
const chosen = (theme: Theme): Theme => themeFor(theme, readConfig().theme);

const media = matchMedia('(prefers-color-scheme: light)');
let systemLight = $state(media.matches);
// What's on screen, from media.matches rather than systemLight, so the effect below doesn't track it.
const resolve = (theme: Theme): 'light' | 'dark' => {
  const picked = chosen(theme);
  return picked === 'system' ? (media.matches ? 'light' : 'dark') : picked;
};
// The theme the page shows. It changes when the theme is applied (under themeShift's blur, a moment
// after the pick) or when the OS switches under "system", so the halftone reads the right colours.
let onScreen = $state(resolve(settings.theme));
media.addEventListener('change', (event) => {
  systemLight = event.matches;
  if (chosen(settings.theme) === 'system') onScreen = resolve(settings.theme);
});

/** What Default shows here: Dashboard's theme, or the system's. */
function defaultTheme(): 'light' | 'dark' {
  const picked = chosen('system');
  return picked === 'system' ? (systemLight ? 'light' : 'dark') : picked;
}

export function effectiveTheme(): 'light' | 'dark' {
  if (settings.theme === 'light' || settings.theme === 'dark') return settings.theme;
  return defaultTheme();
}

/** The theme the page shows right now; follow this, not the pick, for colours read from CSS. */
export function shownTheme(): 'light' | 'dark' {
  return onScreen;
}

export function toggleTheme() {
  const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
  // Back to Default when the choice matches it, so a later OS switch is followed again.
  settings.theme = next === defaultTheme() ? 'system' : next;
}

let shown: Theme | undefined;

$effect.root(() => {
  $effect(() => {
    const theme = settings.theme; // read here, so the effect tracks it
    const apply = () => {
      const root = document.documentElement;
      const picked = chosen(theme);
      if (picked === 'system') delete root.dataset.theme;
      else root.dataset.theme = picked;
      // Each theme-color meta carries a media query; with an explicit theme both get its colour.
      const color = (side: 'light' | 'dark') => (side === 'light' ? '#f6f5f2' : '#0a0a0c');
      for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')) {
        meta.content = picked === 'system' ? color(meta.media.includes('light') ? 'light' : 'dark') : color(picked);
      }
      onScreen = resolve(theme);
    };
    // A pick that changes the colours blurs the page for a moment (Folio's themeShift); the
    // first run, an OS switch and a pick that changes nothing on screen apply at once.
    if (shown !== undefined && resolve(shown) !== resolve(theme)) themeShift(apply);
    else apply();
    shown = theme;
  });
});
