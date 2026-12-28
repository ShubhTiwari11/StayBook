require('./local');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { fork } = require('node:child_process');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const mongoose = require('mongoose');
const request = require('supertest');
const Room = require('../src/models/Room');
const User = require('../src/models/User');
const Booking = require('../src/models/Booking');
const Night = require('../src/models/RoomOccupancy');
const sign = require('../src/utils/generateToken');
const { addDays, toDateString } = require('../src/utils/dates');

test('independent HTTP processes share booking and claim invariants', { timeout: 150000 }, async t => {
  const dbName = `staytest_${randomUUID().replaceAll('-', '')}`;
  await mongoose.connect(process.env.MONGO_URI, { dbName });
  const children = [];
  t.after(async () => {
    for (const child of children) {
      if (!child.killed) {
        child.kill();
        await once(child, 'exit');
      }
    }
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const replica = (await mongoose.connection.db.admin().command({ hello: 1 })).setName;
  if (process.env.REQUIRE_REPLICA) assert(replica);
  await Promise.all([Room.init(), Booking.init(), User.init(), Night.init()]);
  async function worker(pause = false) {
    const child = fork(require.resolve('./worker'), pause ? ['--pause'] : [], {
      env: { ...process.env, TEST_DB_NAME: dbName },
    });
    children.push(child);
    const [port] = await once(child, 'message');
    return { api: request(`http://127.0.0.1:${port}`), child };
  }
  const [{ api: a }, { api: b }] = await Promise.all([worker(), worker()]);
  const user = await User.create({ name: 'Guest', email: 'guest@example.invalid', password: randomUUID() });
  const auth = `Bearer ${sign(user)}`;
  const rooms = await Room.create(['A', 'B', 'C', 'D'].map(roomNumber => ({
    roomNumber, type: 'double', pricePerNight: 2500, capacity: 2,
  })));
  const date = n => toDateString(addDays(new Date(), 20 + n));
  const stay = { room: rooms[0].id, checkIn: date(0), checkOut: date(3), guests: 1 };
  const post = (api, payload, key) => api.post('/api/bookings').set('Authorization', auth)
    .set(key ? { 'Idempotency-Key': key } : {}).send(payload);
  await t.test('eight keyed retries return one resource; cancellation does not reset the key', async () => {
    const responses = await Promise.all(Array.from({ length: 8 }, (_, i) => post(i % 2 ? a : b, stay, 'retry')));
    const id = responses[0].body.data._id;
    for (const r of responses) {
      assert.equal(r.status, 201);
      assert.equal(r.body.data._id, id);
      assert(!('requestHash' in r.body.data || 'requestKey' in r.body.data));
    }
    assert.equal(await Booking.countDocuments(), 1);
    assert.equal(await Night.countDocuments(), 3);
    await post(b, { ...stay, guests: 2 }, 'retry').expect(409);
    await post(a, stay, 'invalid key').expect(422);
    const [cancel, create] = await Promise.all([
      a.patch(`/api/bookings/${id}/cancel`).set('Authorization', auth), post(b, stay),
    ]);
    assert.equal(cancel.status, 200);
    assert([201, 409].includes(create.status));
    assert.equal(await Night.countDocuments(), create.status === 201 ? 3 : 0);
    const replay = await post(a, stay, 'retry').expect(201);
    assert.equal(replay.body.data.status, 'cancelled');
    assert.equal(replay.body.data._id, id);
  });
  await t.test('same key racing across rooms leaves no orphan claims', async () => {
    const result = await Promise.all([a, b].map((api, i) => post(api, { ...stay, room: rooms[i + 1].id }, 'race')));
    assert.deepEqual(result.map(r => r.status).sort(), [201, 409]);
    const winner = result.find(r => r.status === 201).body.data;
    const claims = await Night.find({ room: { $in: rooms.slice(1, 3).map(r => r.id) } });
    assert.equal(claims.length, 3);
    assert(claims.every(n => String(n.booking) === winner._id));
  });
  if (replica) await t.test('process death after claim rolls back and permits rebooking', async () => {
    const { api, child } = await worker(true);
    const payload = { ...stay, room: rooms[3].id };
    const paused = once(child, 'message');
    const pending = post(api, payload).then(() => assert.fail('unexpected response'), e => assert.equal(e.code, 'ECONNRESET'));
    assert.deepEqual(await paused, ['claimed']);
    child.kill('SIGKILL');
    await once(child, 'exit');
    await pending;
    assert.equal(await Night.countDocuments({ room: payload.room }), 0);
    assert.equal(await Booking.countDocuments({ room: payload.room }), 0);
    const deadline = Date.now() + 110000;
    while (true) {
      const r = await post(b, payload, 'recover');
      if (r.status === 201) break;
      assert([503, 504].includes(r.status) && Date.now() < deadline, `unexpected recovery status ${r.status}`);
      await delay(500);
    }
    assert.equal(await Night.countDocuments({ room: payload.room }), 3);
    assert.equal(await Booking.countDocuments({ room: payload.room }), 1);
  });
});
