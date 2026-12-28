const { randomUUID } = require('node:crypto');
const uri = process.env.TEST_MONGO_URI || 'mongodb://127.0.0.1:27017/staybook_test';
if (!/^mongodb:\/\/127\.0\.0\.1:\d+\/\w+(\?directConnection=true)?$/.test(uri)) {
  throw new Error('Use a single loopback TEST_MONGO_URI');
}
Object.assign(process.env, {
  NODE_ENV: 'test', MONGO_URI: uri.includes('?') ? uri : `${uri}?directConnection=true`,
  REDIS_URL: '', JWT_SECRET: randomUUID(), JWT_EXPIRES_IN: '1d', LOG_LEVEL: 'silent',
});
