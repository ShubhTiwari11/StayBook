const photo = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1400&q=80`;

// Each photo is a landscape interior from Unsplash and is used under the
// Unsplash license. Pools are grouped by room type so a compact room is not
// illustrated with a suite photograph.
const POOLS = {
  single: [
    photo('1590490360182-c33d57733427'),
    photo('1611892440504-42a792e24d32'),
    photo('1591088398332-8a7791972843'),
    photo('1566665797739-1674de7a421a'),
  ],
  double: [
    photo('1618773928121-c32242e63f39'),
    photo('1578683010236-d716f9a3f461'),
    photo('1596394516093-501ba68a0ba6'),
    photo('1600210492486-724fe5c67fb0'),
    photo('1631049307264-da0ec9d70304'),
  ],
  suite: [
    photo('1582719478250-c89cae4dc85b'),
    photo('1615874959474-d609969a20ed'),
    photo('1616594039964-ae9021a400a0'),
    photo('1560448204-e02f11c3d0e2'),
  ],
};

// The seeded rooms each start on a different photo, so no two listing cards
// show the same lead image.
const ROOM_LEAD_INDEX = {
  '101': 0,
  '102': 1,
  '108': 2,
  '103': 0,
  '104': 1,
  '105': 2,
  '109': 3,
  '106': 0,
  '107': 1,
  '110': 2,
};

export const HERO_IMAGE = photo('1566073771259-6a8506099945');
export const LOBBY_IMAGE = photo('1445019980597-93fa8acb246c');
export const POOL_IMAGE = photo('1564501049412-61c2a3083791');
export const AMENITY_IMAGE = photo('1551882547-ff40c63fe5fa');

function hash(value) {
  return String(value || '')
    .split('')
    .reduce((acc, char) => (acc * 31 + char.charCodeAt(0)) % 100000, 7);
}

function poolFor(room) {
  return POOLS[room?.type] || POOLS.double;
}

function leadIndex(room) {
  const pool = poolFor(room);
  const mapped = ROOM_LEAD_INDEX[room?.roomNumber];

  if (Number.isInteger(mapped)) {
    return mapped % pool.length;
  }

  return hash(room?._id || room?.roomNumber) % pool.length;
}

/** Deterministically picks a room image so the same room always looks the same. */
export function getRoomImage(room, index = 0) {
  const pool = poolFor(room);
  return pool[(leadIndex(room) + index) % pool.length];
}

/** The room's lead photo followed by the rest of its type pool, rotated. */
export function getRoomGallery(room, count = 4) {
  const pool = poolFor(room);
  const start = leadIndex(room);
  const length = Math.min(count, pool.length);
  const images = [];

  for (let index = 0; index < length; index += 1) {
    images.push(pool[(start + index) % pool.length]);
  }

  return images;
}

export function getRoomThumb(room) {
  return getRoomImage(room);
}
