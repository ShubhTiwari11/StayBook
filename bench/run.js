// Fixed-count, closed-loop HTTP benchmark. No caller-supplied service URLs.
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const mode = process.argv[2];
assert(['baseline', 'indexed', 'cold', 'warm'].includes(mode));
const cached = ['cold', 'warm'].includes(mode);
const database = `staybench_${randomUUID().replaceAll('-', '')}`;
Object.assign(process.env, {
  NODE_ENV: 'test', JWT_SECRET: randomUUID(), LOG_LEVEL: 'silent',
  MONGO_URI: `mongodb://127.0.0.1:27941/${database}?directConnection=true`,
  REDIS_URL: cached ? 'redis://127.0.0.1:16394' : '',
});
const app = require('../src/app');
const Room = require('../src/models/Room');
const Booking = require('../src/models/Booking');
const Night = require('../src/models/RoomOccupancy');
const User = require('../src/models/User');
const sign = require('../src/utils/generateToken');
const { startOfUTCDay, addDays, toDateString } = require('../src/utils/dates');
const today = startOfUTCDay(new Date());
const day = n => addDays(today, n);
const date = n => toDateString(day(n));
const id = () => new mongoose.Types.ObjectId();
const rows = [];
let server;
let cache;
let commands = [];

async function seed() {
  const users = Array.from({ length: 200 }, (_, i) => ({
    _id: id(), name: `Guest ${i}`, email: `g${i}@example.invalid`, role: 'guest',
  }));
  await User.collection.insertMany(users);
  const rooms = Array.from({ length: 3000 }, (_, i) => ({
    _id: id(), roomNumber: `R${10000 + i}`, type: ['single', 'double', 'suite'][i % 3],
    pricePerNight: 1500 + (i * 71) % 9000, capacity: [1, 2, 4][i % 3],
    isActive: i % 37 !== 0, amenities: ['WiFi', 'Breakfast', 'Air conditioning'],
  }));
  await Room.collection.insertMany(rooms);
  const bookings = [];
  const nights = [];
  rooms.forEach((room, i) => {
    if (!room.isActive) return;
    for (const offset of [-60, -30, 10, 30, 60]) {
      const start = offset + i % 9;
      const booking = {
        _id: id(), user: users[i % users.length]._id, room: room._id,
        checkIn: day(start), checkOut: day(start + 3), guests: 1,
        status: offset < 0 ? 'completed' : 'confirmed', totalPrice: room.pricePerNight * 3,
      };
      bookings.push(booking);
      if (offset > 0) {
        for (let n = 0; n < 3; n++) nights.push({ room: room._id, booking: booking._id, date: day(start + n) });
      }
    }
  });
  await Booking.collection.insertMany(bookings);
  await Night.collection.insertMany(nights);
  return { rooms: rooms.filter(r => r.isActive), tokens: users.map(sign), counts: [rooms.length, bookings.length, nights.length] };
}

async function explain() {
  const plans = {};
  const queries = {
    listing: Room.find({ isActive: true, type: 'double', pricePerNight: { $lte: 8000 } })
      .sort({ pricePerNight: 1, roomNumber: 1 }).limit(10),
    overlap: Booking.distinct('room', { status: 'confirmed', checkIn: { $lt: day(15) }, checkOut: { $gt: day(13) } }),
    nights: Night.distinct('room', { date: { $gte: day(13), $lt: day(15) } }),
  };
  for (const [name, query] of Object.entries(queries)) {
    const { executionStats: s, queryPlanner } = await query.explain('executionStats');
    plans[name] = {
      documents: s.totalDocsExamined, keys: s.totalKeysExamined, ms: s.executionTimeMillis,
      plan: queryPlanner.winningPlan.queryPlan || queryPlanner.winningPlan,
    };
  }
  return plans;
}

async function run() {
  await mongoose.connect(process.env.MONGO_URI, { monitorCommands: true, maxPoolSize: 10 });
  const db = mongoose.connection;
  assert.equal((await db.db.admin().command({ hello: 1 })).setName, 'staytest');
  await Promise.all(Object.values(db.models).map(m => m.init()));
  const { rooms, tokens, counts } = await seed();
  const plans = await explain();
  if (cached) {
    cache = require('../src/services/catalogCache');
    await cache.start();
    assert(cache.ready());
  }
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}/api`;
  db.getClient().on('commandSucceeded', e => {
    if (!['hello', 'endSessions'].includes(e.commandName)) commands.push(e.duration);
  });
  let write = 0;
  for (const workload of cached ? ['listing', 'detail'] : ['listing', 'detail', 'search', 'booking']) {
    for (const concurrency of [1, 8]) {
      for (let trial = 0; trial < 3; trial++) {
        const batch = async (count, warmup) => {
          const times = [];
          let errors = 0;
          let cursor = 0;
          commands = [];
          const stats = cache?.stats();
          const start = performance.now();
          async function worker() {
            while (cursor < count) {
              const i = cursor++;
              const key = (concurrency === 1 ? 0 : 1200) + trial * 360 + i + (warmup && mode !== 'warm' ? 300 : 0);
              let path;
              let options;
              if (workload === 'listing') path = `/rooms?type=double&maxPrice=${8000 + key / 10}&limit=10`;
              if (workload === 'detail') path = `/rooms/${rooms[key]._id}`;
              if (workload === 'search') path = `/rooms/available?type=double&guests=2&maxPrice=3500&checkIn=${date(10 + i % 9)}&checkOut=${date(12 + i % 9)}`;
              if (workload === 'booking') {
                path = '/bookings';
                const token = tokens[write % tokens.length];
                options = {
                  method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
                  body: JSON.stringify({ room: rooms[write++]._id, checkIn: date(90), checkOut: date(92), guests: 1 }),
                };
              }
              const t = performance.now();
              const response = await fetch(base + path, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
              const body = await response.json();
              times.push(+(performance.now() - t).toFixed(3));
              if (response.status !== (options ? 201 : 200) || !body.success || !body.data ||
                  (Array.isArray(body.data) && !body.data.length)) errors++;
            }
          }
          await Promise.all(Array.from({ length: concurrency }, worker));
          const elapsed = performance.now() - start;
          if (!warmup) rows.push({
            workload, concurrency, trial, elapsed, errors, times,
            dbCommands: commands.length, dbMs: commands.reduce((a, b) => a + b, 0),
            hits: cache ? cache.stats().hits - stats.hits : 0,
            misses: cache ? cache.stats().misses - stats.misses : 0,
          });
          assert.equal(errors, 0);
        };
        await batch(20, true);
        if (mode === 'warm') await batch(300, true);
        await batch(workload === 'booking' ? 120 : 300, false);
      }
    }
  }
  console.log(JSON.stringify({ mode, counts, node: process.version, mongo: (await db.db.admin().serverInfo()).version, plans, rows }));
}

run().finally(async () => {
  server?.close();
  cache?.close();
  if (mongoose.connection.name === database) await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
});
