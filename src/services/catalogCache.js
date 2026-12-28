const { createClient } = require('redis');
const { randomUUID } = require('node:crypto');
const mongoose = require('mongoose');

// Only room metadata. No guest, booking or availability data enters Redis.
let client;
let generation;
const counters = { hits: 0, misses: 0, bypasses: 0, failures: 0 };
const ready = () => Boolean(client?.isReady);

async function start() {
  if (!process.env.REDIS_URL || client) return;
  generation = `staybook:${mongoose.connection.name}:catalog`;
  try {
    client = createClient({
      url: process.env.REDIS_URL, disableOfflineQueue: true,
      commandsQueueMaxLength: 256, commandOptions: { timeout: 100 },
      socket: { connectTimeout: 500, reconnectStrategy: n => Math.min(5000, 250 * (n + 1)) },
    });
    client.on('error', () => { counters.failures++; });
    await client.connect();
  } catch {
    counters.failures++;
  }
}

function close() {
  if (client?.isOpen) client.destroy();
  client = undefined;
}

async function invalidate() {
  if (!ready()) return;
  try {
    await client.set(generation, randomUUID());
  } catch {
    counters.failures++;
  }
}

async function read(parts, load) {
  if (!ready()) {
    counters.bypasses++;
    return load();
  }
  let key;
  try {
    let version = await client.get(generation);
    if (!version) {
      await client.set(generation, randomUUID(), { NX: true });
      version = await client.get(generation);
      if (!version) return load();
    }
    // An in-flight reader can only fill its original generation.
    key = `${generation}:${version}:${JSON.stringify(parts)}`;
    const value = await client.get(key);
    if (value !== null) {
      const result = JSON.parse(value);
      counters.hits++;
      return result;
    }
    counters.misses++;
  } catch {
    counters.failures++;
    return load();
  }
  const result = await load();
  try {
    await client.set(key, JSON.stringify(result), { EX: 30 });
  } catch {
    counters.failures++;
  }
  return result;
}

module.exports = { read, invalidate, ready, start, close, stats: () => ({ ...counters }) };
