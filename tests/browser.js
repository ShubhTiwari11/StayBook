// Optional local check: run after the SPA build with Playwright and Chrome.
require('./local');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { once } = require('node:events');
const { chromium } = require('playwright');
const mongoose = require('mongoose');
const app = require('../src/app');
const Room = require('../src/models/Room');
const User = require('../src/models/User');
const sign = require('../src/utils/generateToken');
const { addDays, toDateString } = require('../src/utils/dates');

async function check() {
  const dbName = `browser_${randomUUID().replaceAll('-', '')}`;
  let server;
  let browser;
  try {
    await mongoose.connect(process.env.MONGO_URI, { dbName });
    const admin = await User.create({
      name: 'Admin', email: 'admin@example.invalid', password: randomUUID(), role: 'admin',
    });
    await Room.insertMany(Array.from({ length: 101 }, (_, i) => ({
      roomNumber: `T${100 + i}`, pricePerNight: 100 + i, type: 'double', capacity: 2,
    })));
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ channel: 'chrome' });
    const page = await browser.newPage();
    await page.route('**/*', route => new URL(route.request().url()).origin === origin
      ? route.continue() : route.abort());
    await page.addInitScript(token => localStorage.setItem('staybook_token', token), sign(admin));
    await page.goto(`${origin}/admin/rooms`);
    await page.getByText('101 active rooms').waitFor();
    await page.getByRole('button', { name: 'Next' }).click();
    await page.getByLabel('Edit room T200').waitFor();
    assert.equal(await page.locator('tbody tr').count(), 1);
    const date = offset => toDateString(addDays(new Date(), offset));
    await page.goto(`${origin}/rooms?checkIn=${date(10)}&checkOut=${date(12)}&guests=2`);
    const more = page.getByRole('button', { name: 'Load more rooms' });
    await more.waitFor();
    const cards = page.locator('a[href^="/rooms/"]');
    const before = await cards.count();
    assert(before > 0);
    await more.click();
    await cards.nth(before).waitFor();
    assert.equal(await cards.count(), before * 2);
    await cards.first().click();
    const submitted = page.waitForRequest(r => r.method() === 'POST' && r.url() === `${origin}/api/bookings`);
    await page.getByRole('button', { name: 'Reserve your stay' }).click();
    assert.match((await submitted).headers()['idempotency-key'], /^[\da-f-]{36}$/);
    await page.waitForURL(/\/bookings\/[a-f\d]{24}$/);
    await page.getByRole('button', { name: 'Cancel booking' }).click();
    const cancelled = page.waitForResponse(r => r.url().endsWith('/cancel'));
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel booking' }).click();
    assert.equal((await (await cancelled).json()).data.status, 'cancelled');
    await page.getByText('Booking cancelled.').waitFor();
    console.log('Inventory, dated search, keyed reservation and cancellation passed');
  } finally {
    await browser?.close();
    server?.close();
    if (mongoose.connection.name === dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
}
check();
