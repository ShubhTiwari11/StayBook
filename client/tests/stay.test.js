import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDaysISO, nightsBetween, stayDateError, todayISO } from '../src/utils/formatDate.js';
import { formatCurrency } from '../src/utils/formatCurrency.js';
import { roomSearchParams, validRoomFilters } from '../src/utils/roomSearch.js';

test('clearing filters with selected dates keeps the required guest parameter', () => {
  const stay = { checkIn: '2027-02-10', checkOut: '2027-02-12' };
  const cleared = { type: '', guests: '', maxPrice: '' };
  assert.deepEqual(roomSearchParams(cleared, stay), { ...stay, guests: 1 });
  assert.deepEqual(roomSearchParams(cleared), {});
});

test('search rejects invalid filter values and uses the catalog capacity parameter', () => {
  for (const filters of [{ type: 'king' }, { guests: '1.5' }, { guests: '0' }, { maxPrice: '-1' }]) {
    assert.equal(validRoomFilters(filters), false);
  }
  const filters = { type: 'double', guests: '2', maxPrice: '150.50' };
  assert.equal(validRoomFilters(filters), true);
  assert.deepEqual(roomSearchParams(filters), { type: 'double', capacity: 2, maxPrice: 150.5 });
});

test('stay dates reject invalid, past, equal, reversed and oversized ranges', () => {
  const min = '2027-01-01';
  assert.match(stayDateError('2026-12-31', min, min), /past/);
  assert.match(stayDateError(min, min, min), /after/);
  assert.match(stayDateError('2027-01-02', min, min), /after/);
  assert.match(stayDateError(min, '2027-02-30', min), /valid/);
  assert.match(stayDateError(min, addDaysISO(min, 366), min), /365/);
  assert.equal(stayDateError(min, addDaysISO(min, 365), min), '');
  assert.equal(nightsBetween('2027-03-13', '2027-03-15'), 2);
  assert.equal(todayISO(), new Date().toISOString().slice(0, 10));
});

test('money formatting preserves cents in confirmed totals', () => {
  assert.equal(formatCurrency(178), '$178');
  assert.equal(formatCurrency(370.35), '$370.35');
  assert.equal(formatCurrency(89.5), '$89.50');
});
