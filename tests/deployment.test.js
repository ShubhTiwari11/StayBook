const assert = require('node:assert/strict');
const { existsSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const request = require('supertest');

process.env.NODE_ENV = 'production';
process.env.MONGO_URI = 'mongodb://127.0.0.1:27017/staybook_deployment_test';
process.env.JWT_SECRET = 'staybook-deployment-tests-only-not-a-real-secret';

const { confirmDatabase } = require('../src/seed/initialize');
const approvedSeedTarget = require('../src/seed/seedSafety');

test('Atlas initializer requires the explicit database and cannot use the destructive reset', () => {
  const uri = 'mongodb+srv://user:example@cluster.mongodb.net/staybook?retryWrites=true&w=majority';
  assert.equal(confirmDatabase(uri, ['--database=staybook']), 'staybook');
  assert.throws(() => confirmDatabase(uri, ['--database=another_db']), /must match/);
  assert.throws(() => confirmDatabase(uri, []), /Confirm/);
  assert.throws(() => confirmDatabase('mongodb+srv://cluster.mongodb.net/', ['--database=test']), /explicit/);
  assert.throws(() => approvedSeedTarget({
    mongoUri: uri,
    nodeEnv: 'test',
    args: ['--confirm-reset=staybook_test'],
  }), /loopback/);
  assert.throws(() => approvedSeedTarget({
    mongoUri: 'mongodb://127.0.0.1/staybook_dev',
    nodeEnv: 'production',
    args: ['--confirm-reset=staybook_dev'],
  }), /NODE_ENV/);
});

const hasBuild = existsSync(path.resolve(__dirname, '../client/dist/index.html'));

test('production serves the SPA, cacheable assets, and separate JSON API responses', {
  skip: hasBuild ? false : 'Run npm run build --prefix client to exercise the built frontend.',
}, async () => {
  const app = require('../src/app');
  const root = await request(app).get('/').set('Accept', 'text/html').expect(200);
  assert.match(root.text, /id="root"/);
  assert.match(root.headers['cache-control'], /no-cache/);
  assert.match(root.headers['content-security-policy'], /connect-src 'self'/);
  assert.match(root.headers['content-security-policy'], /img-src .*https:\/\/images\.unsplash\.com/);
  assert.match(root.headers['content-security-policy'], /font-src .*https:\/\/fonts\.gstatic\.com/);

  const script = root.text.match(/src="(\/assets\/[^"]+\.js)"/)?.[1];
  assert.ok(script, 'The HTML should reference a compiled script');
  const asset = await request(app).get(script).expect(200);
  assert.match(asset.headers['cache-control'], /immutable/);
  assert.match(asset.headers['content-type'], /javascript/);

  const deepLink = await request(app).get('/rooms/example?guests=2').set('Accept', 'text/html').expect(200);
  assert.equal(deepLink.text, root.text);
  for (const missing of ['/api/missing', '/assets/missing.js', '/missing.css']) {
    await request(app).get(missing).set('Accept', 'text/html').expect('Content-Type', /json/).expect(404);
  }
  await request(app).get('/rooms/example').set('Accept', 'application/json').expect(404);
  await request(app).post('/rooms/example').set('Accept', 'text/html').expect(404);

  const health = await request(app).get('/api/health').set('Origin', 'https://example.com')
    .expect('Cache-Control', 'no-store').expect(503);
  assert.equal(health.headers['access-control-allow-origin'], undefined);
  assert.equal(health.body.success, false);
});
