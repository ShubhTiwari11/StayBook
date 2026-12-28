// Isolated HTTP worker. The crash fixture pauses after the bulk claim.
const mongoose = require('mongoose');
const app = require('../src/app');
const Booking = require('../src/models/Booking');

async function start() {
  await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.TEST_DB_NAME });
  if (process.argv.includes('--pause')) {
    Booking.prototype.save = async () => {
      process.send('claimed');
      await new Promise(() => {});
    };
  }
  const server = app.listen(0, '127.0.0.1', () => process.send(server.address().port));
}
start();
