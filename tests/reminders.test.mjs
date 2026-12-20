import test from 'node:test';
import assert from 'node:assert/strict';
import { upcomingReminders } from '../src/lib/reminders.js';

test('in-app reminders include local-today groups and only sky events within 24 hours', () => {
  const now = '2026-11-19T18:00:00Z';
  const sky = [{id:'now',title:'Ijtimak',date:'2026-11-20T12:00:00Z'}, {id:'late',title:'Lain',date:'2026-11-22T12:00:00Z'}, {id:'old',date:'2026-11-19T17:00:00Z'}];
  const groups = [{id:'a',title:'Rukyat',date:'2026-11-20'}, {id:'b',title:'Kemarin',date:'2026-11-19'}];
  assert.deepEqual(upcomingReminders(sky, groups, now, {offset:7}).map(item=>item.id), ['group-a','sky-now']);
});
