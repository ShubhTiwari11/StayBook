const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');
const cache = require('./services/catalogCache');
const logger = require('./config/logger');

let server;

async function startServer() {
  try {
    const connection = await connectDB();
    await Promise.all(Object.values(connection.models).map((model) => model.init()));

    void cache.start();
    server = app.listen(env.port, '0.0.0.0', () => {
      logger.info({ port: env.port }, 'StayBook listening');
    });
    server.on('error', () => shutdown('listen failure', 1));
  } catch {
    logger.fatal('Startup failed; check database connectivity and indexes');
    process.exit(1);
  }
}

let draining = false;
async function shutdown(signal, code = 0) {
  if (draining) return;
  draining = true;
  logger.info({ signal, cache: cache.stats() }, 'Draining');
  setTimeout(() => process.exit(1), 15000).unref();

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  cache.close();
  await disconnectDB();
  process.exit(code);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', () => shutdown('unhandled rejection', 1));

startServer();
