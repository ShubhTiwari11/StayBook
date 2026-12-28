const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema(
  {
    roomNumber: {
      type: String,
      required: [true, 'Room number is required'],
      unique: true,
      trim: true,
      minlength: [1, 'Room number cannot be empty'],
      maxlength: [10, 'Room number cannot exceed 10 characters'],
    },
    type: {
      type: String,
      required: [true, 'Room type is required'],
      enum: {
        values: ['single', 'double', 'suite'],
        message: 'Room type must be single, double or suite',
      },
    },
    pricePerNight: {
      type: Number,
      required: [true, 'Price per night is required'],
      min: [0, 'Price per night cannot be negative'],
    },
    capacity: {
      type: Number,
      required: [true, 'Capacity is required'],
      min: [1, 'Capacity must be at least 1'],
      validate: {
        validator: Number.isInteger,
        message: 'Capacity must be a whole number',
      },
    },
    amenities: {
      type: [String],
      default: [],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    inventoryRevision: { type: Number, select: false },
    writeLock: {
      type: mongoose.Schema.Types.ObjectId,
      select: false,
    },
  },
  { timestamps: true }
);

// Equality on type followed by the public sort. Inactive rooms are never listed.
roomSchema.index({ type: 1, pricePerNight: 1, roomNumber: 1 }, {
  partialFilterExpression: { isActive: true },
});

module.exports = mongoose.model('Room', roomSchema);
