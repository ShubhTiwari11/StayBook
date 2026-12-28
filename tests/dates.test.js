const test = require('node:test');
const assert = require('node:assert/strict');
const { startOfUTCDay, addDays, nightsBetween, toDateString } = require('../src/utils/dates');

test('UTC calendar arithmetic spans leap days and daylight-saving boundaries', () => {
  const leap = startOfUTCDay('2028-02-28');
  assert.equal(toDateString(addDays(leap, 2)), '2028-03-01');
  assert.equal(nightsBetween(startOfUTCDay('2027-03-13'), startOfUTCDay('2027-03-15')), 2);
  assert.equal(startOfUTCDay('2027-01-01').toISOString(), '2027-01-01T00:00:00.000Z');
});
