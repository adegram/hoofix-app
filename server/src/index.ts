import { loadConfig } from './config.ts';
import { openDb } from './db.ts';
import { buildApp } from './app.ts';
import { seedDemo } from './demo.ts';

try { process.loadEnvFile(new URL('../.env', import.meta.url)); } catch { /* no .env file, use the real environment */ }
const c = loadConfig(), db = await openDb(c), { app, x } = await buildApp(c, db);
if (c.demo) await seedDemo(x);
await app.listen({ port: c.port, host: '0.0.0.0' });
let closing = false;
for (const s of ['SIGTERM', 'SIGINT'] as const) process.on(s, async () => { if (closing) return; closing = true; await app.close(); await db.close(); process.exit(0); });
