import api from './client';

export async function createBooking(payload, key) {
  const { data } = await api.post('/bookings', payload, {
    headers: { 'Idempotency-Key': key },
  });
  return data.data;
}

export async function getMyBookings(params = {}) {
  const { data } = await api.get('/bookings/my', { params });
  return data;
}

export async function getBooking(id) {
  const { data } = await api.get(`/bookings/${id}`);
  return data.data;
}

export async function getAllBookings(params = {}) {
  const { data } = await api.get('/bookings', { params });
  return data;
}

export async function updateBooking(id, payload) {
  const { data } = await api.put(`/bookings/${id}`, payload);
  return data.data;
}

export async function cancelBooking(id) {
  const { data } = await api.patch(`/bookings/${id}/cancel`);
  return data.data;
}
