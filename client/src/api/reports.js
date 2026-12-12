import api from './client';

export async function getSummary() {
  const { data } = await api.get('/reports/summary');
  return data.data;
}

export async function getRevenue(params = {}) {
  const { data } = await api.get('/reports/revenue', { params });
  return data.data;
}

export async function getOccupancy(params = {}) {
  const { data } = await api.get('/reports/occupancy', { params });
  return data.data;
}

export async function getPopularRooms() {
  const { data } = await api.get('/reports/popular-rooms');
  return data.data;
}
