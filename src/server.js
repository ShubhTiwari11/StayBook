const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const app = require('./app');
const cache = require('./services/catalogCache');

let server;

async function startServer() {
  try {
    const connection = await connectDB();
    await Promise.all(Object.values(connection.models).map((model) => model.init()));

    void cache.start();
    server = app.listen(env.port, '0.0.0.0', () => {
      console.log(`StayBook listening on port ${env.port} (health: /api/health)`);
    });
  } catch (error) {
    console.error('Failed to start StayBook:', error.message);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down gracefully...`);

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  cache.close();
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (error) => {
  console.error('Unhandled promise rejection:', error);
  if (server) {
    server.close(() => process.exit(1));
  } else {
    process.exit(1);
  }
});

startServer();
