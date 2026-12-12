const reportService = require('../services/reportService');
const asyncHandler = require('../utils/asyncHandler');

const getSummary = asyncHandler(async (_req, res) => {
  const summary = await reportService.getSummary();

  res.status(200).json({
    success: true,
    data: summary,
  });
});

const getRevenue = asyncHandler(async (req, res) => {
  const revenue = await reportService.getRevenueByMonth(req.query.from, req.query.to);

  res.status(200).json({
    success: true,
    data: revenue,
  });
});

const getOccupancy = asyncHandler(async (req, res) => {
  const occupancy = await reportService.getOccupancyByRoomType(
    req.query.from,
    req.query.to
  );

  res.status(200).json({
    success: true,
    data: occupancy,
  });
});

const getPopularRooms = asyncHandler(async (_req, res) => {
  const rooms = await reportService.getPopularRooms();

  res.status(200).json({
    success: true,
    data: rooms,
  });
});

module.exports = {
  getSummary,
  getRevenue,
  getOccupancy,
  getPopularRooms,
};
