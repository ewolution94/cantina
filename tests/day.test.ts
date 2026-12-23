import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayToShow, menuDay, moveDay } from '../src/lib/day.ts';

// Week 41 of 2026: Monday the 5th to Friday the 9th; the next Monday is the 12th.
const lastWeek = ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09'];
const thisWeek = ['2026-10-12', '2026-10-13', '2026-10-14', '2026-10-15', '2026-10-16'];
const MONDAY = '2026-10-12';

test('weekdays are themselves, the weekend is the coming Monday', () => {
  assert.equal(menuDay('2026-10-09'), '2026-10-09');
  assert.equal(menuDay('2026-10-10'), MONDAY);
  assert.equal(menuDay('2026-10-11'), MONDAY);
});

test('a menu that ends before today shows its last day; an empty one shows today', () => {
  assert.equal(dayToShow(MONDAY, lastWeek), '2026-10-09');
  assert.equal(dayToShow(MONDAY, thisWeek), MONDAY);
  assert.equal(dayToShow(MONDAY, []), MONDAY);
});

test("Friday's saved copy moves on to Monday when the fresh menu arrives", () => {
  const saved = moveDay({ date: '', picked: false }, MONDAY, lastWeek);
  assert.deepEqual(saved, { date: '2026-10-09', picked: false });
  assert.deepEqual(moveDay(saved, MONDAY, thisWeek), { date: MONDAY, picked: false });
});

test('an app left open on Friday gets to Monday too: first the date changes, then the menu', () => {
  const resumed = moveDay({ date: '2026-10-09', picked: false }, MONDAY, lastWeek);
  assert.deepEqual(moveDay(resumed, MONDAY, thisWeek), { date: MONDAY, picked: false });
});

test('a picked day stays, also when it is the last day of the saved copy', () => {
  for (const date of ['2026-10-07', '2026-10-09', '2026-10-14']) {
    const picked = { date, picked: true };
    assert.deepEqual(moveDay(picked, MONDAY, lastWeek), picked);
    assert.deepEqual(moveDay(picked, MONDAY, thisWeek), picked);
  }
});

test('a picked day that is today, or becomes it, is followed from then on', () => {
  const picked = moveDay({ date: '2026-10-13', picked: true }, '2026-10-13', thisWeek);
  assert.deepEqual(picked, { date: '2026-10-13', picked: false });
  assert.equal(moveDay(picked, '2026-10-14', thisWeek).date, '2026-10-14');
});
