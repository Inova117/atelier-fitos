import { serve } from '@hono/node-server';
import { createApp } from './app.js';
import { AtelierDatabase } from './db.js';
import { logJson } from './logger.js';

const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || '127.0.0.1';
const DB_PATH = process.env.ATELIER_DB_PATH || './data/atelier-fitos.db';

const db = new AtelierDatabase(DB_PATH);
const app = createApp(db);

const server = serve(
  {
    fetch: app.fetch,
    port: PORT,
    hostname: HOST,
  },
  (info) => {
    logJson('info', 'server_started', {
      url: `http://${HOST}:${info.port}`,
      dbPath: DB_PATH,
      clothsyMode: process.env.CLOTHSY_API_KEY ? 'live-key' : 'local-physics-and-byok',
    });
  },
);

let shuttingDown = false;
function gracefulShutdown(signal: string): void {
  if (shuttingDown) return;
  shuttingDown = true;
  logJson('info', 'shutdown_initiated', { signal });

  server.close(() => {
    try {
      db.checkpointAndClose();
      logJson('info', 'shutdown_complete', { signal, sqliteCheckpoint: 'ok' });
      process.exit(0);
    } catch (err) {
      logJson('error', 'shutdown_db_error', {
        signal,
        message: err instanceof Error ? err.message : String(err),
      });
      process.exit(1);
    }
  });

  // Safety force-exit timer if keep-alive sockets linger
  setTimeout(() => {
    try {
      db.checkpointAndClose();
    } catch {
      // ignore on forced shutdown
    }
    process.exit(0);
  }, 4000).unref();
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
