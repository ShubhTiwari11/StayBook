const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function asDate(value) {
  if (!value) return null;
  if (value instanceof Date) return value;
  const text = String(value);
  const date = new Date(text.length === 10 ? `${text}T00:00:00Z` : text);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Converts any API date (ISO datetime or YYYY-MM-DD) to a date-input value. */
export function toDateInput(value) {
  if (!value) return '';
  return String(value).slice(0, 10);
}

export function formatDate(value, style = 'short') {
  const date = asDate(value);
  if (!date) return '—';

  const day = date.getUTCDate();
  const month = MONTHS[date.getUTCMonth()];
  const year = date.getUTCFullYear();

  if (style === 'long') return `${day} ${month} ${year}`;
  if (style === 'weekday') {
    const weekday = date.toLocaleDateString('en-US', {
      weekday: 'short',
      timeZone: 'UTC',
    });
    return `${weekday}, ${day} ${month}`;
  }
  return `${day} ${month} ${year}`;
}

export function formatDateRange(checkIn, checkOut, style = 'short') {
  const start = asDate(checkIn);
  const end = asDate(checkOut);
  if (!start || !end) return '—';

  const sameMonth =
    start.getUTCMonth() === end.getUTCMonth() &&
    start.getUTCFullYear() === end.getUTCFullYear();

  if (sameMonth) {
    return `${start.getUTCDate()}–${end.getUTCDate()} ${MONTHS[end.getUTCMonth()]} ${end.getUTCFullYear()}`;
  }

  return `${formatDate(start, style)} – ${formatDate(end, style)}`;
}

export function nightsBetween(checkIn, checkOut) {
  const start = asDate(checkIn);
  const end = asDate(checkOut);
  if (!start || !end) return 0;
  return Math.max(0, Math.round((end - start) / 86400000));
}

export function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export function addDaysISO(value, days) {
  const date = asDate(value);
  if (!date) return '';
  const next = new Date(date.getTime() + days * 86400000);
  return next.toISOString().slice(0, 10);
}

export function tomorrowISO() {
  return addDaysISO(todayISO(), 1);
}

export function isPastDate(value) {
  const input = toDateInput(value);
  return Boolean(input) && input < todayISO();
}

/** True only for a real YYYY-MM-DD calendar date (no timezone drift). */
export function isValidISODate(value) {
  const text = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return (
    !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === text
  );
}

export function stayDateError(checkIn, checkOut, minDate = todayISO()) {
  if (!checkIn && !checkOut) return '';
  if (!checkIn || !checkOut) return 'Choose both a check-in and a check-out date.';
  if (!isValidISODate(checkIn) || !isValidISODate(checkOut)) return 'Enter valid stay dates.';
  if (checkIn < minDate) return 'Check-in cannot be in the past.';
  if (checkOut <= checkIn) return 'Check-out must be after check-in.';
  if (nightsBetween(checkIn, checkOut) > 365) return 'A stay cannot exceed 365 nights.';
  return '';
}

export { MONTHS };
