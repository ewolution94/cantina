// Which day the menu shows. It either follows today, or stays on a day somebody picked (a tap in the
// day strip, a dated link). No Svelte and no DOM here, so the tests load it as it is.

import { addDays, weekday } from './time.ts';

/** Today on a weekday; the coming Monday at the weekend. */
export function menuDay(today: string): string {
  const wd = weekday(today);
  return wd > 4 ? addDays(today, 7 - wd) : today;
}

/** The day to show while following today: today, or the menu's last day if it doesn't reach that far. */
export function dayToShow(today: string, days: readonly string[] = []): string {
  const day = menuDay(today);
  const last = days.at(-1);
  return last && day > last ? last : day;
}

/**
 * The day after the menu or the date changed. A saved copy from last week ends on its Friday, so that's
 * what following today shows until the fresh menu arrives, and then it moves on. A picked day stays,
 * even when it's that same Friday; once it's today, it's followed like any other today.
 */
export function moveDay(shown: { date: string; picked: boolean }, today: string, days?: readonly string[]): { date: string; picked: boolean } {
  if (shown.picked && shown.date !== menuDay(today)) return shown;
  return { date: dayToShow(today, days), picked: false };
}
