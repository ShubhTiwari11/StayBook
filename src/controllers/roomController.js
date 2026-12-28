const roomService = require('../services/roomService');
const bookingService = require('../services/bookingService');
const asyncHandler = require('../utils/asyncHandler');
const { buildPagination } = require('../utils/pagination');

const getRooms = asyncHandler(async (req, res) => {
  const { rooms, total, page, limit } = await roomService.listRooms(req.query);

  res.status(200).json({
    success: true,
    count: rooms.length,
    pagination: buildPagination(page, limit, total),
    data: rooms,
  });
});

const getRoom = asyncHandler(async (req, res) => {
  const room = await roomService.getRoomById(req.params.id);

  res.status(200).json({
    success: true,
    data: room,
  });
});

const getAvailableRooms = asyncHandler(async (req, res) => {
  const { rooms, page, limit, total } = await bookingService.findAvailableRooms(req.query);

  res.status(200).json({
    success: true,
    count: rooms.length,
    ...(page && { pagination: buildPagination(page, limit, total) }),
    data: rooms,
  });
});

const createRoom = asyncHandler(async (req, res) => {
  const room = await roomService.createRoom(req.body);

  res.status(201).json({
    success: true,
    message: 'Room created successfully',
    data: room,
  });
});

const updateRoom = asyncHandler(async (req, res) => {
  const room = await roomService.updateRoom(req.params.id, req.body);

  res.status(200).json({
    success: true,
    message: 'Room updated successfully',
    data: room,
  });
});

const deleteRoom = asyncHandler(async (req, res) => {
  const room = await roomService.softDeleteRoom(req.params.id);

  res.status(200).json({
    success: true,
    message: 'Room deactivated successfully',
    data: room,
  });
});

module.exports = {
  getRooms,
  getRoom,
  getAvailableRooms,
  createRoom,
  updateRoom,
  deleteRoom,
};
