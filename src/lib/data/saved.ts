// The menu saved on this device is a stand-in until the network answers. One that doesn't look like a
// menu (cut off, or from another version) is left alone instead of taking the page down with it.
// No Svelte and no DOM here.

import { isDay } from '../time.ts';
import type { MenuDoc } from './types';

const text = (v: unknown) => typeof v === 'string';
const number = (v: unknown) => typeof v === 'number';
const record = (v: any): v is Record<string, any> => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v: any, ok: (entry: any) => boolean) => Array.isArray(v) && v.every(ok);
const pairs = (v: any) => record(v) && text(v.de) && text(v.en);
const once = (v: any[], key: (entry: any) => unknown = (entry) => entry) => new Set(v.map(key)).size === v.length;
const maybe = (v: unknown, ok: (value: any) => boolean) => v == null || ok(v);

const dish = (d: any) =>
  record(d) &&
  number(d.id) &&
  pairs(d.name) &&
  maybe(d.note, pairs) &&
  [d.feats, d.allergens, d.additives].every((codes) => list(codes, text) && once(codes)) &&
  maybe(d.price, number) &&
  maybe(d.nutrition, (n) => record(n) && number(n.kcal) && Object.values(n).every((v) => maybe(v, number))) &&
  maybe(d.co2, (c) => record(c) && number(c.g)) &&
  maybe(d.image, text) &&
  maybe(d.thumb, text);

const sections = (v: any) => list(v, (s) => record(s) && text(s.id) && pairs(s.name) && list(s.dishes, dish) && once(s.dishes, (d) => d.id)) && once(v, (s) => s.id);
const slot = (v: any) => list(v, (time) => text(time) && /^\d{2}:\d{2}$/.test(time)) && v.length === 2;
const outlet = (o: any) => record(o) && number(o.id) && text(o.name) && maybe(o.image, text) && maybe(o.note, pairs) && list(o.hours, (day) => list(day, slot));
const day = (v: unknown) => maybe(v, isDay);

export function savedMenu(doc: any): MenuDoc | null {
  const ok =
    record(doc) &&
    doc.version === 1 &&
    isDay(doc.today) &&
    text(doc.fetchedAt) &&
    !Number.isNaN(Date.parse(doc.fetchedAt)) &&
    record(doc.location) &&
    text(doc.location.name) &&
    list(doc.outlets, outlet) &&
    once(doc.outlets, (o) => o.id) &&
    list(doc.days, isDay) &&
    record(doc.menus) &&
    Object.values(doc.menus).every((byDate) => record(byDate) && Object.values(byDate).every(sections)) &&
    record(doc.assortments) &&
    Object.values(doc.assortments).every((menus) => list(menus, (m) => record(m) && text(m.id) && pairs(m.name) && day(m.from) && day(m.to) && sections(m.sections)) && once(menus as any[], (m) => m.id)) &&
    record(doc.meta) &&
    [doc.meta.features, doc.meta.allergens, doc.meta.additives].every((names) => record(names) && Object.values(names).every(pairs));
  return ok ? (doc as MenuDoc) : null;
}
