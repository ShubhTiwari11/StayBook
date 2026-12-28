require('./local');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../src/app');
const Booking = require('../src/models/Booking');
const Night = require('../src/models/RoomOccupancy');
const sign = require('../src/utils/generateToken');
const { startOfUTCDay, addDays, toDateString } = require('../src/utils/dates');

test('startup adds indexes without rewriting legacy bookings or stealing locks', async t => {
  const name = `upgrade_${randomUUID().replaceAll('-', '')}`;
  const client = new mongoose.mongo.MongoClient(process.env.MONGO_URI);
  const db = client.db(name);
  t.after(async () => {
    await mongoose.disconnect();
    await db.dropDatabase();
    await client.close();
  });
  const id = () => new mongoose.Types.ObjectId();
  const guest = { _id: id(), role: 'guest', name: 'Legacy Guest', email: 'guest@example.invalid' };
  const room = { _id: id(), roomNumber: 'L1', type: 'double', capacity: 2, pricePerNight: 100, isActive: true };
  const locked = { ...room, _id: id(), roomNumber: 'L2', writeLock: id() };
  const day = n => addDays(startOfUTCDay(new Date()), n);
  const legacy = [10, 20].map(n => ({
    _id: id(), user: guest._id, room: room._id, checkIn: day(n), checkOut: day(n + 2),
    totalPrice: 200, guests: 1, status: 'confirmed',
  }));
  await db.collection('users').insertOne(guest);
  await db.collection('rooms').insertMany([room, locked]);
  const bookings = db.collection('bookings');
  await bookings.createIndex({ user: 1 });
  await bookings.createIndex({ room: 1, checkIn: 1, checkOut: 1 });
  await bookings.insertMany(legacy);
  const nights = db.collection(Night.collection.name);
  await nights.createIndex({ room: 1, date: 1 }, { unique: true });
  await nights.insertMany([10, 11].map(n => ({ room: room._id, date: day(n), booking: legacy[0]._id })));

  await mongoose.connect(process.env.MONGO_URI, { dbName: name });
  await Promise.all(Object.values(mongoose.connection.models).map(model => model.init()));
  assert.deepEqual(await bookings.find().sort({ checkIn: 1 }).toArray(), legacy);
  const indexes = await bookings.indexes();
  assert(indexes.some(i => i.name === 'user_1'));
  assert(indexes.some(i => i.name === 'user_1_requestKey_1' && i.unique && i.partialFilterExpression));
  assert((await nights.indexes()).some(i => i.name === 'room_1_date_1' && i.unique));
  const auth = `Bearer ${sign(guest)}`;
  const payload = { room: String(room._id), checkIn: toDateString(day(20)), checkOut: toDateString(day(22)), guests: 1 };
  const reserve = body => request(app).post('/api/bookings').set('Authorization', auth)
    .set('Idempotency-Key', 'upgrade').send(body);
  await reserve(payload).expect(409); // No occupancy rows, but the legacy booking still blocks.
  await reserve({ ...payload, room: String(locked._id) }).expect(503);
  assert.deepEqual((await db.collection('rooms').findOne({ _id: locked._id })).writeLock, locked.writeLock);
  await request(app).patch(`/api/bookings/${legacy[1]._id}/cancel`).set('Authorization', auth).expect(200);
  const created = (await reserve(payload).expect(201)).body.data;
  await request(app).put(`/api/bookings/${created._id}`).set('Authorization', auth).send({ guests: 2 }).expect(200);
  const replay = (await reserve(payload).expect(201)).body.data;
  assert.equal(replay._id, created._id);
  assert.equal(replay.guests, 2);
  assert.equal(await Booking.countDocuments(), 3);
  assert.equal(await nights.countDocuments(), 4);
  // Scope keys by authenticated user, not by room or globally.
  const second = { ...guest, _id: id(), email: 'second@example.invalid' };
  await db.collection('users').insertOne(second);
  await request(app).post('/api/bookings').set('Authorization', `Bearer ${sign(second)}`)
    .set('Idempotency-Key', 'upgrade')
    .send({ ...payload, checkIn: toDateString(day(22)), checkOut: toDateString(day(23)) }).expect(201);
  assert.equal(await nights.countDocuments(), 5);
});
