const mongoose = require('mongoose');

/**
 * One document per booked night (room + UTC midnight date).
 *
 * The unique index is the database-level guarantee against double booking.
 * It works on a standalone MongoDB server, unlike multi-document transactions,
 * and protects against races even when more than one Node process is running.
 * A booking of N nights therefore owns N occupancy documents.
 */
const roomOccupancySchema = new mongoose.Schema(
  {
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: true,
    },
    date: {
      type: Date,
      required: true,
    },
    booking: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Booking',
      required: true,
    },
  },
  { timestamps: true }
);

// The hard constraint: a room can only be occupied once on any given night.
roomOccupancySchema.index({ room: 1, date: 1 }, { unique: true });
// Supports releasing a booking's nights in one query.
roomOccupancySchema.index({ booking: 1 });
// Supports date-based searches across every room.
roomOccupancySchema.index({ date: 1, room: 1 });

module.exports = mongoose.model('RoomOccupancy', roomOccupancySchema);
