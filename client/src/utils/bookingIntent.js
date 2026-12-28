const PREFIX = 'staybook:pending-booking:';

function createKey() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

export function pendingBookingKey(storage, roomId, intent) {
  const name = `${PREFIX}${roomId}`;
  try {
    const saved = JSON.parse(storage.getItem(name) || 'null');
    if (saved?.intent === intent && typeof saved.key === 'string' && saved.key) {
      return saved.key;
    }
  } catch {
    // Corrupt or unavailable storage should not block a fresh attempt.
  }
  const key = createKey();
  try {
    storage.setItem(name, JSON.stringify({ intent, key }));
  } catch {
    // Storage may be blocked or full; the booking attempt can still proceed.
  }
  return key;
}

export function clearPendingBookingKey(storage, roomId) {
  try {
    storage.removeItem(`${PREFIX}${roomId}`);
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}
