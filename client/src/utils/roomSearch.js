import { ROOM_TYPES } from './roomContent.js';

export function validRoomFilters({ type, guests, maxPrice }) {
  return (
    (!type || ROOM_TYPES.some(({ value }) => value === type)) &&
    (!guests || (/^\d+$/.test(guests) && Number.isSafeInteger(Number(guests)) && Number(guests) >= 1)) &&
    (!maxPrice || (/^(?:\d+\.?\d*|\.\d+)$/.test(maxPrice) && Number.isFinite(Number(maxPrice))))
  );
}

export function roomSearchParams({ type, guests, maxPrice }, stay) {
  const params = {};
  if (type) params.type = type;
  if (maxPrice) params.maxPrice = Number(maxPrice);

  if (stay) {
    return { ...params, ...stay, guests: Number(guests || 1) };
  }

  if (guests) params.capacity = Number(guests);
  return params;
}
