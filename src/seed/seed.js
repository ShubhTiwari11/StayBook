const { connectDB, disconnectDB } = require('../config/db');
const { mongoUri } = require('../config/env');
const approvedSeedTarget = require('./seedSafety');
const User = require('../models/User');
const Room = require('../models/Room');
const Booking = require('../models/Booking');
const RoomOccupancy = require('../models/RoomOccupancy');
const {
  startOfUTCDay,
  addDays,
  nightsBetween,
  toDateString,
} = require('../utils/dates');

const ROOM_DATA = [
  { roomNumber: '101', type: 'single', pricePerNight: 89, capacity: 1, amenities: ['Wi-Fi', 'AC', 'Desk'] },
  { roomNumber: '102', type: 'single', pricePerNight: 99, capacity: 1, amenities: ['Wi-Fi', 'AC', 'City view'] },
  { roomNumber: '103', type: 'double', pricePerNight: 149, capacity: 2, amenities: ['Wi-Fi', 'AC', 'TV'] },
  { roomNumber: '104', type: 'double', pricePerNight: 159, capacity: 2, amenities: ['Wi-Fi', 'AC', 'TV', 'Balcony'] },
  { roomNumber: '105', type: 'double', pricePerNight: 169, capacity: 3, amenities: ['Wi-Fi', 'AC', 'TV', 'Sofa bed'] },
  { roomNumber: '106', type: 'suite', pricePerNight: 249, capacity: 4, amenities: ['Wi-Fi', 'AC', 'TV', 'Living room'] },
  { roomNumber: '107', type: 'suite', pricePerNight: 289, capacity: 4, amenities: ['Wi-Fi', 'AC', 'TV', 'Bathtub', 'Balcony'] },
  { roomNumber: '108', type: 'single', pricePerNight: 119, capacity: 1, amenities: ['Wi-Fi', 'AC', 'Window'] },
  { roomNumber: '109', type: 'double', pricePerNight: 179, capacity: 2, amenities: ['Wi-Fi', 'AC', 'TV', 'Mini bar'] },
  { roomNumber: '110', type: 'suite', pricePerNight: 319, capacity: 4, amenities: ['Wi-Fi', 'AC', 'TV', 'Kitchenette', 'Living room'] },
];

function buildBooking({ guest, room, checkIn, checkOut, guests, status }) {
  const nights = nightsBetween(checkIn, checkOut);

  return {
    user: guest._id,
    room: room._id,
    checkIn,
    checkOut,
    guests,
    totalPrice: Math.round(nights * room.pricePerNight * 100) / 100,
    status,
  };
}

async function seed() {
  const { database, uri } = approvedSeedTarget({
    nodeEnv: process.env.NODE_ENV,
    mongoUri,
    args: process.argv.slice(2),
  });
  const connection = await connectDB(uri);
  if (connection.name !== database) {
    throw new Error('Connected database does not match the approved seed target.');
  }

  console.log(`Clearing users, rooms, bookings and room occupancy records in ${database}...`);
  await Promise.all([
    Booking.deleteMany({}),
    RoomOccupancy.deleteMany({}),
    Room.deleteMany({}),
    User.deleteMany({}),
  ]);

  const [admin, guestOne, guestTwo] = await User.create([
    {
      name: 'Aisha Admin',
      email: 'admin@staybook.test',
      password: 'Admin@1234',
      role: 'admin',
    },
    {
      name: 'Rohan Guest',
      email: 'guest1@staybook.test',
      password: 'Guest@1234',
      role: 'guest',
    },
    {
      name: 'Maya Guest',
      email: 'guest2@staybook.test',
      password: 'Guest@1234',
      role: 'guest',
    },
  ]);

  const rooms = await Room.create(ROOM_DATA);

  const roomByNumber = new Map(rooms.map((room) => [room.roomNumber, room]));
  const today = startOfUTCDay(new Date());

  const bookings = [
    // Past stay, already completed.
    buildBooking({
      guest: guestOne,
      room: roomByNumber.get('101'),
      checkIn: addDays(today, -14),
      checkOut: addDays(today, -11),
      guests: 1,
      status: 'completed',
    }),
    // Past booking that was cancelled; it must not block availability.
    buildBooking({
      guest: guestTwo,
      room: roomByNumber.get('103'),
      checkIn: addDays(today, -5),
      checkOut: addDays(today, -2),
      guests: 2,
      status: 'cancelled',
    }),
    // Currently in-house.
    buildBooking({
      guest: guestOne,
      room: roomByNumber.get('106'),
      checkIn: today,
      checkOut: addDays(today, 2),
      guests: 2,
      status: 'confirmed',
    }),
    // Upcoming stays.
    buildBooking({
      guest: guestTwo,
      room: roomByNumber.get('104'),
      checkIn: addDays(today, 5),
      checkOut: addDays(today, 8),
      guests: 2,
      status: 'confirmed',
    }),
    buildBooking({
      guest: guestOne,
      room: roomByNumber.get('109'),
      checkIn: addDays(today, 10),
      checkOut: addDays(today, 13),
      guests: 2,
      status: 'confirmed',
    }),
    buildBooking({
      guest: guestTwo,
      room: roomByNumber.get('103'),
      checkIn: addDays(today, 2),
      checkOut: addDays(today, 5),
      guests: 2,
      status: 'confirmed',
    }),
    // Deliberately blocks soft-deleting room 101 in the Postman workflow.
    buildBooking({
      guest: guestOne,
      room: roomByNumber.get('101'),
      checkIn: addDays(today, 20),
      checkOut: addDays(today, 22),
      guests: 1,
      status: 'confirmed',
    }),
  ];

  await Booking.create(bookings);

  // Mirror confirmed stays into the occupancy collection so the unique
  // { room, date } index also protects the seeded data.
  const occupancy = [];

  for (const booking of await Booking.find({ status: 'confirmed' })) {
    for (
      let date = startOfUTCDay(booking.checkIn);
      date < startOfUTCDay(booking.checkOut);
      date = addDays(date, 1)
    ) {
      occupancy.push({ room: booking.room, date, booking: booking._id });
    }
  }

  if (occupancy.length > 0) {
    await RoomOccupancy.insertMany(occupancy, { ordered: false });
  }

  console.log('\nStayBook seed complete.');
  console.log('--------------------------------------------------');
  console.log(`Users:    ${await User.countDocuments()}`);
  console.log(`Rooms:    ${await Room.countDocuments()}`);
  console.log(`Bookings: ${await Booking.countDocuments()}`);
  console.log('--------------------------------------------------');
  console.log('Admin login:  admin@staybook.test / Admin@1234');
  console.log('Guest login:  guest1@staybook.test / Guest@1234');
  console.log('Guest login:  guest2@staybook.test / Guest@1234');
  console.log('--------------------------------------------------');
  console.log(
    `Sample future dates: ${toDateString(addDays(today, 30))} to ${toDateString(
      addDays(today, 33)
    )}`
  );

  await disconnectDB();
  process.exit(0);
}

seed().catch(async (error) => {
  console.error('Seed failed:', error);
  await disconnectDB();
  process.exit(1);
});
