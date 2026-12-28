require('./local');

const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const request = require('supertest');
const mongoose = require('mongoose');

const app = require('../src/app');
const { disconnectDB } = require('../src/config/db');
const User = require('../src/models/User');
const Room = require('../src/models/Room');
const Booking = require('../src/models/Booking');
const RoomOccupancy = require('../src/models/RoomOccupancy');
const { startOfUTCDay, addDays, toDateString } = require('../src/utils/dates');
const runNode = promisify(execFile);
const databaseName = `staybook_test_${randomUUID().replace(/-/g, '')}`;

let guestToken;
let otherToken;
let adminToken;
let roomId;
let secondBookingId;
let firstBookingId;
let emptyRoomId;

const today = startOfUTCDay(new Date());
const checkIn = toDateString(addDays(today, 30));
const checkOut = toDateString(addDays(today, 33));
const turnoverCheckOut = toDateString(addDays(today, 36));

before(async () => {
  mongoose.set('strictQuery', true);
  await mongoose.connect(process.env.MONGO_URI, { dbName: databaseName });

  await User.create([
    {
      name: 'Test Admin',
      email: 'admin@test.local',
      password: 'Admin@1234',
      role: 'admin',
    },
    {
      name: 'Test Guest',
      email: 'guest@test.local',
      password: 'Guest@1234',
      role: 'guest',
    },
    {
      name: 'Other Guest',
      email: 'other@test.local',
      password: 'Guest@1234',
      role: 'guest',
    },
  ]);
});

after(async () => {
  if (mongoose.connection.name === databaseName) {
    await mongoose.connection.dropDatabase();
  }
  await disconnectDB();
});

test('StayBook API end-to-end', async (t) => {
  await t.test('GET /api/health returns 200', async () => {
    const response = await request(app).get('/api/health');
    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
  });

  await t.test('liveness, readiness and request IDs', async () => {
    const live = await request(app).get('/api/live').expect(200);
    const ready = await request(app).get('/api/ready').expect(200);
    assert.equal(ready.body.status, 'UP');
    assert.match(live.headers['x-request-id'], /^[a-f0-9-]{36}$/);
    assert.notEqual(live.headers['x-request-id'], ready.headers['x-request-id']);
  });

  await t.test('rejects ambiguous calendar dates, arrays and truncated bcrypt inputs', async () => {
    await request(app).get('/api/rooms/available').query({ checkIn: `${checkIn}T00:00:00+05:30`, checkOut, guests: 1 }).expect(422);
    await request(app).get('/api/rooms?type=single&type=double').expect(422);
    await request(app).post('/api/auth/register').send({
      name: 'Guest', email: 'sample@example.invalid', password: 'अ'.repeat(25),
    }).expect(422);
  });

  await t.test('registration validates input and hides passwords', async () => {
    const invalid = await request(app).post('/api/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });
    assert.equal(invalid.status, 422);
    assert.equal(invalid.body.success, false);
    assert.ok(Array.isArray(invalid.body.errors));

    const response = await request(app).post('/api/auth/register').send({
      name: 'New Guest',
      email: 'newguest@test.local',
      password: 'NewGuest@1234',
    });
    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.user.email, 'newguest@test.local');
    assert.equal(response.body.data.user.role, 'guest');
    assert.equal(response.body.data.user.password, undefined);
  });

  await t.test('duplicate registration returns 409', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'New Guest',
      email: 'newguest@test.local',
      password: 'NewGuest@1234',
    });
    assert.equal(response.status, 409);
  });

  await t.test('wrong password returns generic 401', async () => {
    const response = await request(app).post('/api/auth/login').send({
      email: 'guest@test.local',
      password: 'WrongPassword1',
    });
    assert.equal(response.status, 401);
    assert.equal(response.body.message, 'Invalid credentials');

    const nonStringPassword = await request(app).post('/api/auth/login').send({
      email: 'guest@test.local',
      password: 12345678,
    });
    assert.equal(nonStringPassword.status, 422);
  });

  await t.test('guest and admin can log in', async () => {
    const guestLogin = await request(app).post('/api/auth/login').send({
      email: 'guest@test.local',
      password: 'Guest@1234',
    });
    assert.equal(guestLogin.status, 200);
    assert.equal(typeof guestLogin.body.data.token, 'string');
    assert.equal(guestLogin.body.data.user.password, undefined);
    guestToken = guestLogin.body.data.token;

    const otherLogin = await request(app).post('/api/auth/login').send({
      email: 'other@test.local',
      password: 'Guest@1234',
    });
    otherToken = otherLogin.body.data.token;

    const adminLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@test.local',
      password: 'Admin@1234',
    });
    assert.equal(adminLogin.status, 200);
    adminToken = adminLogin.body.data.token;
  });

  await t.test('/api/auth/me requires a valid token', async () => {
    const withoutToken = await request(app).get('/api/auth/me');
    assert.equal(withoutToken.status, 401);

    const withToken = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${guestToken}`);
    assert.equal(withToken.status, 200);
    assert.equal(withToken.body.data.user.email, 'guest@test.local');
  });

  await t.test('guest cannot access admin room management', async () => {
    await request(app).get('/api/cache-stats').set('Authorization', `Bearer ${guestToken}`).expect(403);
    await request(app).get('/api/cache-stats').set('Authorization', `Bearer ${adminToken}`).expect(200);
    const response = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        roomNumber: 'X1',
        type: 'single',
        pricePerNight: 100,
        capacity: 1,
      });
    assert.equal(response.status, 403);
  });

  await t.test('admin can create, update and list rooms', async () => {
    const created = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomNumber: 'T101',
        type: 'double',
        pricePerNight: 150,
        capacity: 2,
        amenities: ['Wi-Fi', 'TV'],
      });
    assert.equal(created.status, 201);
    roomId = created.body.data._id;

    const updated = await request(app)
      .put(`/api/rooms/${roomId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pricePerNight: 175 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.pricePerNight, 175);

    const list = await request(app).get(
      '/api/rooms?type=double&capacity=2&maxPrice=200&page=1&limit=5'
    );
    assert.equal(list.status, 200);
    assert.equal(list.body.success, true);
    assert.ok(Array.isArray(list.body.data));
    assert.equal(list.body.pagination.page, 1);

    const single = await request(app).get(`/api/rooms/${roomId}`);
    assert.equal(single.status, 200);
    assert.equal(single.body.data.roomNumber, 'T101');

    const emptyRoom = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomNumber: 'T999',
        type: 'single',
        pricePerNight: 80,
        capacity: 1,
      });
    emptyRoomId = emptyRoom.body.data._id;
  });

  await t.test('availability excludes inactive rooms and validates dates', async () => {
    const response = await request(app).get(
      `/api/rooms/available?checkIn=${checkIn}&checkOut=${checkOut}&guests=2`
    );
    assert.equal(response.status, 200);
    assert.ok(response.body.data.some((room) => room._id === roomId));

    const invalid = await request(app).get(
      `/api/rooms/available?checkIn=${checkOut}&checkOut=${checkIn}&guests=2`
    );
    assert.equal(invalid.status, 422);
  });

  await t.test('dated pagination and targeted availability preserve the original result', async () => {
    const url = `/api/rooms/available?checkIn=${checkIn}&checkOut=${checkOut}&guests=1`;
    const all = (await request(app).get(url).expect(200)).body.data;
    const page = (await request(app).get(`${url}&limit=1`).expect(200)).body;
    assert.equal(page.pagination.total, all.length);
    assert.deepEqual(page.data, all.slice(0, 1));
    const target = await request(app).get(`${url}&room=${roomId}`).expect(200);
    assert.deepEqual(target.body.data.map(r => r._id), [roomId]);
    await request(app).get(`${url}&room=oops`).expect(422);
  });

  await t.test('booking price is calculated by the server', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        room: roomId,
        checkIn,
        checkOut,
        guests: 1,
        totalPrice: 1, // must be ignored
      });
    assert.equal(response.status, 201);
    assert.equal(response.body.data.totalPrice, 525); // 3 nights x 175
    assert.equal(response.body.data.status, 'confirmed');
    assert.equal(response.body.data.room.roomNumber, 'T101');
    firstBookingId = response.body.data._id;
  });

  await t.test('overlapping booking returns 409 with next available range', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ room: roomId, checkIn, checkOut, guests: 1 });

    assert.equal(response.status, 409);
    assert.match(response.body.message, /not available/i);
    assert.equal(response.body.errors[0].nextAvailable.checkIn, checkOut);
    assert.equal(response.body.errors[0].nextAvailable.checkOut, turnoverCheckOut);
  });

  await t.test('same-day turnover is allowed', async () => {
    const response = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        room: roomId,
        checkIn: checkOut,
        checkOut: turnoverCheckOut,
        guests: 1,
      });

    assert.equal(response.status, 201);
    secondBookingId = response.body.data._id;
  });

  await t.test('modifying a booking excludes itself from the conflict check', async () => {
    const response = await request(app)
      .put(`/api/bookings/${firstBookingId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ guests: 2 });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.guests, 2);
    assert.equal(response.body.data.totalPrice, 525);
  });

  await t.test('modifying a booking into another booking returns 409', async () => {
    const response = await request(app)
      .put(`/api/bookings/${secondBookingId}`)
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ checkIn, checkOut });

    assert.equal(response.status, 409);
    assert.equal(await RoomOccupancy.countDocuments({ booking: secondBookingId }), 3);
  });

  await t.test('capacity and date validation return 422', async () => {
    const tooManyGuests = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        room: roomId,
        checkIn: toDateString(addDays(today, 60)),
        checkOut: toDateString(addDays(today, 62)),
        guests: 3,
      });
    assert.equal(tooManyGuests.status, 422);

    const pastCheckIn = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        room: roomId,
        checkIn: toDateString(addDays(today, -2)),
        checkOut: toDateString(addDays(today, 1)),
        guests: 1,
      });
    assert.equal(pastCheckIn.status, 422);

    const reversedDates = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        room: roomId,
        checkIn: toDateString(addDays(today, 70)),
        checkOut: toDateString(addDays(today, 69)),
        guests: 1,
      });
    assert.equal(reversedDates.status, 422);

    for (const invalidCheckOut of [checkIn, `${checkIn.slice(0, 4)}-02-30`, toDateString(addDays(today, 400))]) {
      const invalid = await request(app).get('/api/rooms/available')
        .query({ checkIn, checkOut: invalidCheckOut, guests: 1 });
      assert.equal(invalid.status, 422);
    }
  });

  await t.test('booking access is restricted to owner or admin', async () => {
    const mine = await request(app)
      .get('/api/bookings/my')
      .set('Authorization', `Bearer ${guestToken}`);
    assert.equal(mine.status, 200);
    assert.equal(mine.body.pagination.total, 2);

    const forbidden = await request(app)
      .get(`/api/bookings/${firstBookingId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(forbidden.status, 403);

    const forbiddenUpdate = await request(app)
      .put(`/api/bookings/${firstBookingId}`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ guests: 1 });
    const forbiddenCancel = await request(app)
      .patch(`/api/bookings/${firstBookingId}/cancel`)
      .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(forbiddenUpdate.status, 403);
    assert.equal(forbiddenCancel.status, 403);

    const adminView = await request(app)
      .get(`/api/bookings/${firstBookingId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(adminView.status, 200);
  });

  await t.test('admin booking list filters and paginates', async () => {
    const response = await request(app)
      .get(`/api/bookings?status=confirmed&room=${roomId}&page=1&limit=10`)
      .set('Authorization', `Bearer ${adminToken}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.pagination.total, 2);
    assert.ok(response.body.data.every((booking) => booking.status === 'confirmed'));

    const byDate = await request(app)
      .get(
        `/api/bookings?from=${toDateString(addDays(today, 29))}&to=${turnoverCheckOut}`
      )
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(byDate.status, 200);
    assert.equal(byDate.body.pagination.total, 2);

    const invalidRange = await request(app)
      .get(`/api/bookings?from=${checkOut}&to=${checkIn}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(invalidRange.status, 422);
  });

  await t.test('cancelling frees the dates so the guest can rebook', async () => {
    const cancel = await request(app)
      .patch(`/api/bookings/${firstBookingId}/cancel`)
      .set('Authorization', `Bearer ${guestToken}`);
    assert.equal(cancel.status, 200);
    assert.equal(cancel.body.data.status, 'cancelled');

    const available = await request(app).get(
      `/api/rooms/available?checkIn=${checkIn}&checkOut=${checkOut}&guests=1`
    );
    assert.ok(available.body.data.some((room) => room._id === roomId));

    const rebook = await request(app)
      .post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({ room: roomId, checkIn, checkOut, guests: 1 });
    assert.equal(rebook.status, 201);
    assert.equal(rebook.body.data.status, 'confirmed');
  });

  await t.test('cancelling an already cancelled booking returns 409', async () => {
    // A pre-transaction writer could die between saving status and releasing nights.
    const legacy = await Booking.findById(firstBookingId);
    const date = addDays(today, 250);
    await RoomOccupancy.create({ booking: legacy._id, room: legacy.room, date });
    const claimsBefore = await RoomOccupancy.countDocuments({ booking: { $ne: legacy._id } });
    const response = await request(app)
      .patch(`/api/bookings/${firstBookingId}/cancel`)
      .set('Authorization', `Bearer ${guestToken}`);
    assert.equal(response.status, 409);
    assert.equal(await RoomOccupancy.countDocuments({ booking: legacy._id }), 0);
    assert.equal(await RoomOccupancy.countDocuments(), claimsBefore);
  });

  await t.test('concurrent bookings for the same nights create exactly one stay', async () => {
    const room = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        roomNumber: 'T900',
        type: 'double',
        pricePerNight: 200,
        capacity: 2,
      });
    assert.equal(room.status, 201);

    const concurrentRoomId = room.body.data._id;
    const concurrentCheckIn = toDateString(addDays(today, 100));
    const concurrentCheckOut = toDateString(addDays(today, 103));

    const attempts = await Promise.all(
      Array.from({ length: 8 }, () =>
        request(app)
          .post('/api/bookings')
          .set('Authorization', `Bearer ${guestToken}`)
          .send({
            room: concurrentRoomId,
            checkIn: concurrentCheckIn,
            checkOut: concurrentCheckOut,
            guests: 1,
          })
      )
    );

    const created = attempts.filter((response) => response.status === 201);
    const conflicts = attempts.filter((response) => response.status === 409);

    assert.equal(created.length, 1, 'exactly one request should win');
    assert.equal(conflicts.length, attempts.length - 1);
    assert.equal(
      await Booking.countDocuments({
        room: concurrentRoomId,
        status: 'confirmed',
      }),
      1
    );
    assert.equal(
      await RoomOccupancy.countDocuments({ room: concurrentRoomId }),
      3,
      'one occupancy document per night'
    );

    const available = await request(app).get(
      `/api/rooms/available?checkIn=${concurrentCheckIn}&checkOut=${concurrentCheckOut}&guests=1`
    );
    assert.equal(available.status, 200);
    assert.ok(
      !available.body.data.some((item) => item._id === concurrentRoomId)
    );
  });

  await t.test('the occupancy unique index rejects duplicate room nights', async () => {
    await RoomOccupancy.init();

    const room = await Room.create({
      roomNumber: 'T901',
      type: 'double',
      pricePerNight: 200,
      capacity: 2,
    });
    const date = startOfUTCDay(addDays(today, 200));

    await RoomOccupancy.create({
      room: room._id,
      date,
      booking: new mongoose.Types.ObjectId(),
    });

    await assert.rejects(
      RoomOccupancy.create({
        room: room._id,
        date,
        booking: new mongoose.Types.ObjectId(),
      }),
      (error) => error.code === 11000
    );

    const blocked = await request(app).post('/api/bookings')
      .set('Authorization', `Bearer ${guestToken}`)
      .send({
        room: room.id,
        checkIn: toDateString(addDays(date, -1)),
        checkOut: toDateString(addDays(date, 2)),
        guests: 1,
      });
    assert.equal(blocked.status, 409);
    assert.equal(blocked.body.errors[0].nextAvailable.checkIn, toDateString(addDays(date, 1)));
    assert.equal(await RoomOccupancy.countDocuments({ room: room.id }), 1,
      'the failed request must release its partial claims');
  });

  await t.test('independent processes cannot both claim overlapping dates', async () => {
    const room = await Room.create({
      roomNumber: 'T902', type: 'double', pricePerNight: 123.45, capacity: 2,
    });
    const guest = await User.findOne({ email: 'guest@test.local' });
    const worker = `
      const mongoose = require('mongoose');
      require('./src/models/User');
      const { createBooking } = require('./src/services/bookingService');
      (async () => {
        await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.TEST_DB_NAME });
        try {
          const booking = await createBooking(JSON.parse(process.argv[1]));
          console.log(JSON.stringify({ status: 201, total: booking.totalPrice }));
        } catch (error) {
          if (error.statusCode !== 409) throw error;
          console.log(JSON.stringify({ status: 409 }));
        } finally {
          await mongoose.disconnect();
        }
      })().catch((error) => { console.error(error); process.exit(1); });
    `;
    const attempts = await Promise.all([140, 141].map(async (day) => {
      const input = JSON.stringify({
        roomId: room.id,
        userId: guest.id,
        checkIn: toDateString(addDays(today, day)),
        checkOut: toDateString(addDays(today, day + 3)),
        guests: 1,
      });
      const { stdout } = await runNode(process.execPath, ['-e', worker, input], {
        cwd: require('node:path').resolve(__dirname, '..'),
        env: { ...process.env, TEST_DB_NAME: databaseName },
        timeout: 10000,
      });
      return JSON.parse(stdout);
    }));

    assert.deepEqual(attempts.map(({ status }) => status).sort(), [201, 409]);
    assert.equal(attempts.find(({ status }) => status === 201).total, 370.35);
    assert.equal(await Booking.countDocuments({ room: room.id }), 1);
    assert.equal(await RoomOccupancy.countDocuments({ room: room.id }), 3);
  });

  await t.test('a concurrent change and cancellation leave no occupied nights', async () => {
    const room = await Room.create({
      roomNumber: 'T903', type: 'double', pricePerNight: 175, capacity: 2,
    });
    const guest = await User.findOne({ email: 'guest@test.local' });
    // Legacy bookings created before the occupancy collection still block.
    const legacy = await Booking.create({
      room: room.id, user: guest.id, checkIn, checkOut, guests: 1, totalPrice: 525,
    });
    const conflict = await request(app).post('/api/bookings')
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ room: room.id, checkIn, checkOut, guests: 1 });
    assert.equal(conflict.status, 409);

    const [changed, cancelled] = await Promise.all([
      request(app).put(`/api/bookings/${legacy.id}`)
        .set('Authorization', `Bearer ${guestToken}`)
        .send({ checkIn: checkOut, checkOut: turnoverCheckOut }),
      request(app).patch(`/api/bookings/${legacy.id}/cancel`)
        .set('Authorization', `Bearer ${guestToken}`),
    ]);
    assert.ok([200, 409].includes(changed.status));
    assert.equal(cancelled.status, 200);
    assert.equal((await Booking.findById(legacy.id)).status, 'cancelled');
    assert.equal(await RoomOccupancy.countDocuments({ room: room.id }), 0);
  });

  await t.test('reports are admin-only and use aggregation results', async () => {
    const forbidden = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${guestToken}`);
    assert.equal(forbidden.status, 403);

    const user = await User.findOne({ email: 'guest@test.local' });
    await Booking.create({
      room: roomId, user: user.id, checkIn: addDays(today, -2), checkOut: today,
      guests: 1, totalPrice: 350,
    });
    const summary = await request(app)
      .get('/api/reports/summary')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(summary.status, 200);
    assert.equal(summary.body.data.completed, 1, 'summary should not depend on a prior booking read');
    assert.equal(typeof summary.body.data.totalBookings, 'number');
    assert.equal(typeof summary.body.data.totalRevenue, 'number');

    const from = toDateString(today);
    const to = toDateString(addDays(today, 400));

    const revenue = await request(app)
      .get(`/api/reports/revenue?from=${from}&to=${to}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(revenue.status, 200);
    assert.ok(Array.isArray(revenue.body.data));
    assert.ok(revenue.body.data.every((row) => row.month && row.revenue >= 0));

    const occupancy = await request(app)
      .get(`/api/reports/occupancy?from=${from}&to=${to}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(occupancy.status, 200);
    assert.ok(Array.isArray(occupancy.body.data));
    assert.ok(
      occupancy.body.data.every(
        (row) => row.type && typeof row.occupancyRate === 'number'
      )
    );

    const popular = await request(app)
      .get('/api/reports/popular-rooms')
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(popular.status, 200);
    assert.ok(Array.isArray(popular.body.data));
    assert.ok(popular.body.data.length <= 5);
  });

  await t.test('soft delete is blocked by future confirmed bookings', async () => {
    const room = await Room.create({ roomNumber: 'Cap', type: 'suite', capacity: 4, pricePerNight: 100 });
    await request(app).post('/api/bookings').set('Authorization', `Bearer ${guestToken}`)
      .send({ room: room.id, checkIn, checkOut, guests: 4 }).expect(201);
    await request(app).put(`/api/rooms/${room.id}`).set('Authorization', `Bearer ${adminToken}`)
      .send({ capacity: 2 }).expect(409);
    const blocked = await request(app)
      .delete(`/api/rooms/${roomId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(blocked.status, 409);

    const allowed = await request(app)
      .delete(`/api/rooms/${emptyRoomId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(allowed.status, 200);

    const missing = await request(app).get(`/api/rooms/${emptyRoomId}`);
    assert.equal(missing.status, 404);
  });

  await t.test('invalid ids and unknown routes return consistent errors', async () => {
    const invalidId = await request(app).get('/api/rooms/not-an-object-id');
    assert.equal(invalidId.status, 422);
    assert.equal(invalidId.body.success, false);

    const unknown = await request(app).get('/api/does-not-exist');
    assert.equal(unknown.status, 404);
    assert.equal(unknown.body.success, false);
  });

  await t.test('booking write limiter is per account and leaves reads available', async () => {
    const user = await User.create({ name: 'Limit Guest', email: 'limit@example.invalid', password: randomUUID() });
    const token = require('../src/utils/generateToken')(user);
    const post = value => request(app).post('/api/bookings').set('Authorization', `Bearer ${value}`).send({});
    for (let i = 0; i < 60; i++) await post(token).expect(422);
    await post(token).expect(429);
    await post(otherToken).expect(422);
    await request(app).get('/api/bookings/my').set('Authorization', `Bearer ${token}`).expect(200);
  });
});
