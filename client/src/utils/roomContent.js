export const ROOM_TYPES = [
  { value: 'single', label: 'Single' },
  { value: 'double', label: 'Double' },
  { value: 'suite', label: 'Suite' },
];

export const ROOM_TYPE_LABEL = {
  single: 'Single Room',
  double: 'Double Room',
  suite: 'Suite',
};

export const ROOM_TYPE_BLURB = {
  single:
    'A compact room for a solo stay.',
  double:
    'A comfortable base for a stay together.',
  suite:
    'A more spacious room for a longer stay or a little extra breathing room.',
};

/**
 * Short, memorable names for the seeded rooms. The number and category are
 * still shown alongside the name so the room remains unambiguous.
 */
const ROOM_NAME = {
  '101': 'The Study Single',
  '102': 'The City Single',
  '103': 'The Classic Double',
  '104': 'The Balcony Double',
  '105': 'The Family Double',
  '106': 'The Living-Room Suite',
  '107': 'The Terrace Suite',
  '108': 'The Window Single',
  '109': 'The Mini-Bar Double',
  '110': 'The Kitchenette Suite',
};

const ROOM_DESCRIPTION = {
  '101': 'A quiet single with a desk for working or writing between outings.',
  '102': 'A single room with a city view for a stay in the old town.',
  '103': 'A straightforward double for two, with Wi-Fi and a TV.',
  '104': 'A double for two with a balcony when you want some fresh air.',
  '105': 'A double with a sofa bed to make room for a third guest.',
  '106': 'A suite for up to four, with its own living room.',
  '107': 'A suite with a balcony and a bathtub for unwinding after a day out.',
  '108': 'A compact single with a window for natural light.',
  '109': 'A double with a mini bar for a quiet evening in.',
  '110': 'A suite with a kitchenette and living room, suited to a longer stay.',
};

const AMENITY_COPY = {
  'Wi-Fi': 'Wireless internet in the room.',
  AC: 'Air conditioning in the room.',
  Desk: 'A place to work or write.',
  'City view': 'A view of the city from the room.',
  Balcony: 'Outdoor space adjoining the room.',
  'Sofa bed': 'A sofa bed that sleeps a third guest.',
  'Living room': 'A sitting area beyond the bedroom.',
  Bathtub: 'A tub for a soak after a day out.',
  Window: 'Natural light in the room.',
  'Mini bar': 'A mini bar in the room.',
  Kitchenette: 'A compact space for preparing a snack or drink.',
};

export function roomTypeLabel(type) {
  return ROOM_TYPE_LABEL[type] || 'Room';
}

export function roomDescription(room) {
  return ROOM_DESCRIPTION[room.roomNumber] || ROOM_TYPE_BLURB[room.type];
}

export function roomName(room) {
  if (!room) return 'Your room';
  return ROOM_NAME[room.roomNumber] || roomTypeLabel(room.type);
}

export function amenityCopy(amenity) {
  return AMENITY_COPY[amenity];
}
