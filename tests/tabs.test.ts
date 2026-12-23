import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptTabs, orderTabs, startTab, visibleTabs } from '../src/lib/tabs.ts';

// The Overview (0), then Kochwerk's outlets as the menu lists them.
const usual = [0, 4, 2, 5, 7, 8];

test('without a stored order, or with rubbish in its place, the usual one stands', () => {
  for (const stored of [undefined, null, [], 'x', {}, ['4', null, 1.5, 99]]) assert.deepEqual(orderTabs(stored, usual), usual);
});

test('a stored order holds, each tab once, without outlets that are gone', () => {
  assert.deepEqual(orderTabs([8, 0, 8, 99, 7, 5, 4, 2], usual), [8, 0, 7, 5, 4, 2]);
});

test('an outlet the stored order never heard of goes behind its usual neighbour', () => {
  assert.deepEqual(orderTabs([8, 7, 5, 2, 0], usual), [8, 7, 5, 2, 0, 4]);
  assert.deepEqual(orderTabs([4, 2], usual), [0, 4, 2, 5, 7, 8]);
});

test('hidden tabs leave the bar; the one on screen keeps its place', () => {
  assert.deepEqual(visibleTabs(usual, [7, 8], 4), [0, 4, 2, 5]);
  assert.deepEqual(visibleTabs(usual, [7, 8], 7), [0, 4, 2, 5, 7]);
  assert.deepEqual(visibleTabs([8, 0, 4, 2, 5, 7], [8], 8), [8, 0, 4, 2, 5, 7]);
});

test('hiding every tab hides none, also when the only one kept disappears upstream', () => {
  assert.deepEqual(keptTabs(usual, usual), usual);
  assert.deepEqual(keptTabs([0, 4], [0, 4]), [0, 4]);
  assert.deepEqual(keptTabs(usual, 'x'), usual);
});

test('it opens on the wanted tab, else on the first outlet with one, else on the Overview', () => {
  assert.equal(startTab(5, usual, [], 0), 5);
  assert.equal(startTab(0, usual, [], 0), 0);
  assert.equal(startTab(null, usual, [], 0), 4);
  assert.equal(startTab(99, usual, [], 0), 4);
  assert.equal(startTab(4, [0, 8, 4, 2, 5, 7], [4], 0), 8);
  assert.equal(startTab(4, usual, [4, 2, 5, 7, 8], 0), 0);
  assert.equal(startTab(4, [], [], 0), null);
});
