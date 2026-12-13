const { existsSync } = require('node:fs');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const apiRoutes = require('./routes');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();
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
  (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  },
  express.json({ limit: '100kb' }),
  express.urlencoded({ extended: false }),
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
