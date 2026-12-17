import { createApp } from './app.js';
import { attachAnalyticsGatewayUpgrade } from './features/analytics/analytics.gateway.js';
import { pool } from './shared/db.js';
import { env } from './shared/env.js';
import { logger } from './shared/logger.js';

const app = createApp();

const server = app.listen(env.PORT, env.HOST, async () => {
  logger.info({ host: env.HOST, port: env.PORT }, 'Kiyaku-be server started');
  try {
    const { rows } = await pool.query(
      `SELECT current_database() AS "database", current_user AS "dbRole"`
    );
    if (rows[0]) {
      logger.info({ database: rows[0].database, dbRole: rows[0].dbRole }, 'Database runtime identity verified');
    }
  } catch (err) {
    logger.warn({ err }, 'Could not verify database runtime identity at startup');
  }
});

attachAnalyticsGatewayUpgrade(server);

async function shutdown(signal) {
  logger.info({ signal }, 'Shutting down server gracefully');
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error({ err: reason }, 'Unhandled promise rejection');
});
process.on('uncaughtException', (err) => {
  logger.fatal({ err }, 'Uncaught exception, shutting down');
  process.exit(1);
});
