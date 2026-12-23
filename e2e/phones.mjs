// A helper for the iPhone and Android app tests. It gives each test its own server and database, and plays the other person.
// Run it with `node phones.mjs`, then run the tests from Xcode or Gradle. It listens on port 8090, on this computer only.
process.env.DEMO_SPEED ||= '3';
import http from 'node:http';
import { loadConfig } from '../server/src/config.ts';
import { openDb } from '../server/src/db.ts';
import { buildApp } from '../server/src/app.ts';
import { seedDemo } from '../server/src/demo.ts';
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(40)]), YABA = { area: 'Yaba, Lagos', lat: 6.5095, lng: 3.3711 };
const servers = new Map(); let next = 8100;

async function open(demo, host = 'localhost') {
  const port = next++, c = loadConfig({ production: false, port, publicUrl: `http://${host}:${port}`, databaseUrl: '', dataDir: 'memory://', logCodes: false, adminPhones: ['+2348099999999'], termii: null, paystackKey: '', demo });
  const db = await openDb(c), { app, x } = await buildApp(c, db, true);
  if (demo) await seedDemo(x);
  await app.listen({ port, host: '127.0.0.1' });
  const call = async (method, path, body, token) => {
    const r = await fetch(`http://127.0.0.1:${port}/api${path}`, { method, headers: { ...(body && !(body instanceof FormData) ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    const j = await r.json(); if (!r.ok) throw new Error(`${method} ${path}: ${r.status} ${JSON.stringify(j)}`); return j;
  };
  const login = async (phone) => { const { devCode } = await call('POST', '/auth/code', { phone }); return (await call('POST', '/auth/verify', { phone, code: devCode })).token; };
  servers.set(port, { db, call, login, people: {} });
  return port;
}
const job = async (s) => (await s.db.q('select * from jobs order by created_at desc limit 1'))[0];
const until = async (f) => { for (let i = 0; i < 300; i++) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 100)); } throw new Error('waited too long'); };
const me = (s, who) => s.people[who];

// Each of these is one thing the other person, or the Hoofix team, does.
const acts = {
  /** Past jobs and a balance, so the Earnings tab has something to show. */
  async earnings(s, { phone }) {
    await s.db.q(`insert into jobs (client_id, trade, description, price, timing, scheduled_date, expires_at, area, address, lat, lng, status, fixer_id, start_code, pay_method, fee, paid_at) select (select id from users where demo limit 1), 'electric', d, p, 'now', current_date, now(), 'Yaba', 'x', 6.5, 3.4, 'paid', u.id, '0000', 'card', p / 10, now() - make_interval(days => n) from users u, (values ('Replaced a socket', 12000, 0), ('Installed ceiling fans', 17000, 1), ('Checked the wiring', 15000, 2), ('Changeover switch', 9000, 3), ('Rewired a kitchen', 26000, 4), ('New lights', 14000, 5)) v(d, p, n) where u.phone = $1`, [phone]);
    await s.db.q(`insert into ledger (user_id, kind, amount) select id, 'adjustment', 46500 from users where phone = $1`, [phone]);
  },
  async approve(s) { const t = await s.login('08099999999'), id = await until(async () => (await s.db.q(`select user_id from fixers where status = 'pending'`))[0]?.user_id); await s.call('POST', `/admin/fixers/${id}/approve`, {}, t); },
/** The start code of the job where the Fixer is at the door. */
  async code(s) { return { code: (await until(async () => (await s.db.q(`select start_code from jobs where status = 'arrived'`))[0])).start_code }; },
  /** A plumber called Chidi, approved and online. */
  async chidi(s) {
    const t = me(s, 'chidi') ?? (s.people.chidi = await s.login('08031110004')); await s.call('PATCH', '/me', { name: 'Chidi Nwosu', ...YABA }, t);
    const ids = {}; for (const kind of ['face', 'id', 'work']) { const f = new FormData(); f.append('file', new Blob([PNG], { type: 'image/png' }), 'a.png'); ids[kind] = (await s.call('POST', '/files?kind=' + kind, f, t)).id; }
    await s.call('PUT', '/fixer', { trade: 'plumber', visitFee: 3000, faceId: ids.face, idFileId: ids.id, services: [{ name: 'Fix a leaking tap', price: 5000 }] }, t); await s.call('POST', '/fixer/submit', {}, t); await acts.approve(s); await s.call('POST', '/fixer/online', { online: true, lat: 6.52, lng: 3.38 }, t);
  },
  async offer(s, { price }) { const j = await until(async () => { const j = await job(s); return j?.status === 'open' ? j : null; }); await s.call('POST', `/jobs/${j.id}/offer`, { price: Number(price || j.price) }, me(s, 'chidi')); },
  /** Chidi moves the job on: leave, arrived, finish, confirm-cash. */
  async step(s, { to }) { await s.call('POST', `/jobs/${(await job(s)).id}/${to}`, {}, me(s, 'chidi')); },
  async start(s) { const j = await job(s); await s.call('POST', `/jobs/${j.id}/start`, { code: j.start_code }, me(s, 'chidi')); },
  /** Ngozi, a client who needs a plumber. */
  async ngozi(s, { trade }) { const t = me(s, 'ngozi') ?? (s.people.ngozi = await s.login('08031110003')); await s.call('PATCH', '/me', { name: 'Ngozi Ade', ...YABA }, t); await s.call('POST', '/jobs', { trade: trade || 'plumber', description: 'Kitchen tap won’t stop dripping', price: 7000, when: 'now', address: '9 Commercial Avenue', ...YABA }, t); },
  async accept(s) { const t = me(s, 'ngozi'), j = await job(s), o = await until(async () => (await s.call('GET', `/jobs/${j.id}`, null, t)).offers?.[0]); await s.call('POST', `/offers/${o.id}/accept`, {}, t); },
  async cash(s) { await s.call('POST', `/jobs/${(await job(s)).id}/pay`, { method: 'cash' }, me(s, 'ngozi')); },
  async cancel(s, { who }) { await s.call('POST', `/jobs/${(await job(s)).id}/cancel`, {}, me(s, who)); },
  async say(s, { who, text }) { const j = await job(s), t = me(s, who), other = who === 'ngozi' ? j.fixer_id : j.client_id, th = await s.call('POST', '/threads', { userId: other, as: who === 'ngozi' ? 'client' : 'fixer' }, t); await s.call('POST', `/threads/${th.id}/messages`, { text }, t); },
  async state(s) { const j = await job(s); return { status: j?.status ?? '', price: j?.price ?? 0, reports: (await s.db.q('select count(*)::int as n from reports'))[0].n }; },
};

http.createServer(async (q, r) => {
  const u = new URL(q.url, 'http://x'), p = Object.fromEntries(u.searchParams); let out, status = 200;
  try { out = u.pathname === '/new' ? { port: await open(p.demo === '1', p.host) } : (await acts[u.pathname.slice(1)](servers.get(Number(p.port)), p)) ?? {}; } catch (e) { status = 500; out = { error: e.message }; console.log(u.pathname, e.message); }
  r.writeHead(status, { 'content-type': 'application/json' }); r.end(JSON.stringify(out));
}).listen(8090, '127.0.0.1', () => console.log('ready on 8090'));
