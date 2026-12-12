import api from './client';

export async function getRooms(params = {}) {
  const { data } = await api.get('/rooms', { params });
  return data;
}

export async function getAvailableRooms(params = {}) {
  const { data } = await api.get('/rooms/available', { params });
  return data;
}

export async function getRoom(id) {
  const { data } = await api.get(`/rooms/${id}`);
  return data.data;
}

export async function createRoom(payload) {
  const { data } = await api.post('/rooms', payload);
  return data.data;
}

export async function updateRoom(id, payload) {
  const { data } = await api.put(`/rooms/${id}`, payload);
  return data.data;
}

export async function deactivateRoom(id) {
  const { data } = await api.delete(`/rooms/${id}`);
  return data.data;
}
