const env = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { startDeadlineCron, stopDeadlineCron } = require('./jobs/deadlineNotifier');
const { createApp } = require('./app');

async function start() {
  try {
    await connectDatabase();
    startDeadlineCron();

    const app = createApp();
    const server = app.listen(env.port, () => {
      console.log(`[Server] TenantOS Module 3 API listening on http://localhost:${env.port}`);
    });

    const shutdown = async () => {
      stopDeadlineCron();
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
  } catch (err) {
    console.error('[Server] Startup failed:', err.message);
    process.exit(1);
  }
}

start();
