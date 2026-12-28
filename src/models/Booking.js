const mongoose = require('mongoose');

const bookingSchema = new mongoose.Schema(
  {
    requestKey: { type: String, select: false, immutable: true },
    requestHash: { type: String, select: false, immutable: true },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Booking must belong to a user'],
    },
    room: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Room',
      required: [true, 'Booking must belong to a room'],
    },
    checkIn: {
      type: Date,
      required: [true, 'Check-in date is required'],
    },
    checkOut: {
      type: Date,
      required: [true, 'Check-out date is required'],
    },
    guests: {
      type: Number,
      required: [true, 'Number of guests is required'],
      min: [1, 'There must be at least 1 guest'],
      validate: {
        validator: Number.isInteger,
        message: 'Number of guests must be a whole number',
      },
    },
    totalPrice: {
      type: Number,
      required: [true, 'Total price is required'],
      min: [0, 'Total price cannot be negative'],
    },
    status: {
      type: String,
      enum: {
        values: ['confirmed', 'cancelled', 'completed'],
        message: 'Status must be confirmed, cancelled or completed',
      },
      default: 'confirmed',
    },
  },
  { timestamps: true }
);

bookingSchema.set('toJSON', {
  transform(_, value) {
    delete value.requestKey;
    delete value.requestHash;
    return value;
  },
});

bookingSchema.path('checkOut').validate(function validateStayLength(value) {
  return value > this.checkIn;
}, 'Check-out date must be after check-in date');

// Supports the overlap query used by the booking conflict check.
bookingSchema.index({ room: 1, checkIn: 1, checkOut: 1 });
// Supports "my bookings" queries.
bookingSchema.index({ user: 1, checkIn: -1, _id: -1 });
// Cross-room availability and completion sweeps. This is distinct from the
// room-leading conflict index; historical and cancelled rows are excluded.
bookingSchema.index({ checkOut: 1, checkIn: 1, room: 1 }, {
  partialFilterExpression: { status: 'confirmed' },
});
bookingSchema.index({ user: 1, requestKey: 1 }, {
  unique: true, partialFilterExpression: { requestKey: { $type: 'string' } },
});

module.exports = mongoose.model('Booking', bookingSchema);
