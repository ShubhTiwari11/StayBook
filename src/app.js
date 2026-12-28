const { existsSync } = require('node:fs');
const path = require('node:path');
const express = require('express');
const { randomUUID } = require('node:crypto');
const logger = require('./config/logger');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
app.set('query parser', 'simple');
const isProduction = env.nodeEnv === 'production';
const clientDist = path.resolve(__dirname, '../client/dist');
const clientIndex = path.join(clientDist, 'index.html');

// Render's public proxy is one hop in front of the application port.
if (process.env.RENDER === 'true') app.set('trust proxy', 1);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      connectSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'https://images.unsplash.com'],
      fontSrc: ["'self'", 'https://fonts.gstatic.com'],
      // Toasts and charts use inline styles. Scripts remain same-origin.
      styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
      upgradeInsecureRequests: null, // Render handles the HTTPS redirect.
    },
  },
  strictTransportSecurity: isProduction ? undefined : false,
}));

if (!isProduction) app.use('/api', cors());
app.use(
  '/api',
  (req, res, next) => {
    const started = performance.now();
    const requestId = randomUUID();
    res.set('X-Request-Id', requestId);
    res.on('finish', () => logger.info({
      requestId, method: req.method, route: req.route?.path,
      status: res.statusCode, ms: Math.round(performance.now() - started),
    }, 'api'));
    res.set('Cache-Control', 'no-store');
    next();
  },
  express.json({ limit: '100kb' }),
  express.urlencoded({ extended: false }),
  (req, res, next) => {
    // Validators that coerce strings must never receive arrays or objects.
    const invalid = Object.values(req.query).some(v => typeof v !== 'string') ||
      Array.isArray(req.body) || Object.entries(req.body || {}).some(([key, v]) =>
        v !== null && typeof v === 'object' && !(key === 'amenities' && Array.isArray(v)));
    if (invalid) return res.status(422).json({ success: false, message: 'Expected scalar fields' });
    return next();
  },
  apiRoutes,
  notFound
);

if (existsSync(clientIndex)) {
  app.use('/assets', express.static(path.join(clientDist, 'assets'), {
    immutable: true,
    maxAge: '1y',
  }), notFound);
  app.use(express.static(clientDist, { index: false, redirect: false }));
  app.get('*', (req, res, next) => {
    if (path.extname(req.path) || !req.accepts('html')) return next();
    res.vary('Accept').set('Cache-Control', 'no-cache').sendFile(clientIndex);
  });
} else if (isProduction) {
  throw new Error('Missing client/dist/index.html. Run npm run build --prefix client before starting production.');
}

app.use(notFound);
app.use(errorHandler);

module.exports = app;
