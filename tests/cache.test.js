require('./local');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const net = require('node:net');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const cache = require('../src/services/catalogCache');
const rooms = require('../src/services/roomService');
const { createBooking } = require('../src/services/bookingService');
const User = require('../src/models/User');
const { toDateString, addDays } = require('../src/utils/dates');

test('catalog cache never grants availability', { timeout: 20000 }, async t => {
  const dbName = `cache_${randomUUID().replaceAll('-', '')}`;
  await mongoose.connect(process.env.MONGO_URI, { dbName });
  t.after(async () => {
    cache.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const room = await rooms.createRoom({ roomNumber: 'A', type: 'double', pricePerNight: 500, capacity: 2 });
  if (process.env.TEST_REDIS_URL) {
    assert.match(process.env.TEST_REDIS_URL, /^redis:\/\/127\.0\.0\.1:\d+$/);
    process.env.REDIS_URL = process.env.TEST_REDIS_URL;
    await cache.start();
    assert(cache.ready());
    const list = () => request(app).get('/api/rooms?type=double').expect(200);
    const detail = () => request(app).get(`/api/rooms/${room.id}`).expect(200);
    await list();
    await detail();
    await list();
    await detail();
    assert.equal(cache.stats().hits, 2);
    await rooms.updateRoom(room.id, { pricePerNight: 600 });
    assert.equal((await detail()).body.data.pricePerNight, 600);
    assert.equal((await list()).body.data[0].pricePerNight, 600);
    const second = await rooms.createRoom({ roomNumber: 'B', type: 'double', pricePerNight: 600, capacity: 2 });
    assert.equal((await list()).body.pagination.total, 2);
    await rooms.softDeleteRoom(second.id);
    assert.equal((await list()).body.pagination.total, 1);
    const user = await User.create({ name: 'Guest', email: 'a@example.invalid', password: randomUUID() });
    const stay = {
      roomId: room.id, userId: user.id, guests: 1,
      checkIn: toDateString(addDays(new Date(), 5)), checkOut: toDateString(addDays(new Date(), 7)),
    };
    const available = () => request(app).get('/api/rooms/available')
      .query({ room: room.id, checkIn: stay.checkIn, checkOut: stay.checkOut, guests: 1 }).expect(200);
    assert.equal((await available()).body.count, 1);
    await createBooking(stay);
    assert.equal((await available()).body.count, 0);
    await assert.rejects(createBooking(stay), { statusCode: 409 });
    cache.close();

    // Redis can accept a connection but stop returning replies after the
    // handshake. A queue timeout alone does not protect an in-flight GET.
    const upstream = new URL(process.env.TEST_REDIS_URL);
    let stalled = false;
    const proxy = net.createServer(socket => {
      const redis = net.connect(Number(upstream.port), upstream.hostname);
      socket.on('close', () => redis.destroy());
      socket.on('error', () => socket.destroy());
      redis.on('error', () => socket.destroy());
      socket.pipe(redis);
      redis.on('data', chunk => { if (!stalled) socket.write(chunk); });
    });
    proxy.listen(0, '127.0.0.1');
    await once(proxy, 'listening');
    try {
      process.env.REDIS_URL = `redis://127.0.0.1:${proxy.address().port}`;
      await cache.start();
      stalled = true;
      const result = await Promise.race([rooms.getRoomById(room.id), delay(1000, null, { ref: false })]);
      assert.equal(result?.roomNumber, 'A', 'stalled Redis must fall back to MongoDB');
    } finally {
      cache.close();
      proxy.close();
    }
  }
  process.env.REDIS_URL = 'redis://127.0.0.1:1';
  void cache.start();
  await delay(150);
  assert(!cache.ready());
  assert(cache.stats().failures > 0);
  assert.equal((await rooms.getRoomById(room.id)).roomNumber, 'A');
  assert(cache.stats().bypasses > 0);
});
