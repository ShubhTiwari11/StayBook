const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * StayBook treats a booking as a whole-day reservation. All dates are
 * normalised to UTC midnight so that "same-day turnover" comparisons are
 * stable regardless of the server's local timezone.
 */
function startOfUTCDay(value) {
  if (value == null) return null;
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setUTCHours(0, 0, 0, 0);
  return date;
}

function addDays(date, days) {
  return new Date(date.getTime() + days * MS_PER_DAY);
}

function nightsBetween(checkIn, checkOut) {
  return Math.round((checkOut.getTime() - checkIn.getTime()) / MS_PER_DAY);
}

function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

module.exports = {
  MS_PER_DAY,
  startOfUTCDay,
  addDays,
  nightsBetween,
  toDateString,
};
