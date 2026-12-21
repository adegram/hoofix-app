import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import { loadConfig, type Config } from '../src/config.ts';
import { openDb } from '../src/db.ts';
import { buildApp } from '../src/app.ts';

export const HOME = { lat: 6.5095, lng: 3.3711 };
export const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), Buffer.alloc(40)]);

export async function start(over: Partial<Config> = {}) {
  // TEST_DATABASE_URL runs the same suite on a real Postgres server.
  const c = loadConfig({ production: false, databaseUrl: process.env.TEST_DATABASE_URL || '', dataDir: 'memory://', demo: false, adminPhones: ['+2348099999999'], reviewLogins: { '+2348000000991': '482913' }, feePercent: 10, termii: null, paystackKey: '', logCodes: false, webDir: '/nonexistent', appDir: '/nonexistent', ...over });
  if (process.env.TEST_DATABASE_URL) { // a private corner of the shared test database for each run
    const { default: pg } = await import('pg'); const name = 't_' + crypto.randomBytes(6).toString('hex'), one = new pg.Client(c.databaseUrl); await one.connect(); await one.query(`create schema ${name}`); await one.end();
    c.databaseUrl += (c.databaseUrl.includes('?') ? '&' : '?') + 'options=' + encodeURIComponent(`-c search_path=${name}`);
  }
  const db = await openDb(c), { app, x, io } = await buildApp(c, db, true);
  await app.ready();
  let ip = 1;
  const call = async (method: string, url: string, body?: unknown, token?: string, headers: Record<string, string> = {}) => {
    const r = await app.inject({ method: method as any, url, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers }, payload: body as any, remoteAddress: `10.0.${(ip >> 8) & 255}.${ip++ & 255}` });
    let json: any = null; try { json = r.json(); } catch { /* not json */ }
    return { status: r.statusCode, body: json, raw: r };
  };
  const ok = async (...a: Parameters<typeof call>) => { const r = await call(...a); assert.ok(r.status < 300, `${a[0]} ${a[1]} -> ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
  const fails = async (status: number, ...a: Parameters<typeof call>) => { const r = await call(...a); assert.equal(r.status, status, `${a[0]} ${a[1]} -> ${r.status} ${JSON.stringify(r.body)}`); return r.body; };
  const login = async (phone: string) => { const { devCode } = await ok('POST', '/api/auth/code', { phone }); return (await ok('POST', '/api/auth/verify', { phone, code: devCode })) as { token: string; me: any }; };
  const upload = async (token: string, kind: string, bytes = PNG) => { const b = 'x-test-boundary'; return call('POST', '/api/files?kind=' + kind, Buffer.concat([Buffer.from(`--${b}\r\ncontent-disposition: form-data; name="file"; filename="a.png"\r\ncontent-type: image/png\r\n\r\n`), bytes, Buffer.from(`\r\n--${b}--\r\n`)]), token, { 'content-type': `multipart/form-data; boundary=${b}` }); };
  let n = 100 + Math.floor(Math.random() * 8_000_000);
  const client = async (name = 'Ada Eze') => { const s = await login('080' + String(10_000_000 + n++)); const me = await ok('PATCH', '/api/me', { name, area: 'Yaba, Lagos', ...HOME }, s.token); return { token: s.token, id: me.id as string, phone: me.phone as string }; };
  const draft = async (name = 'Tunde Bakare', trade = 'electric', visitFee = 3000) => {
    const p = await client(name);
    const face = (await upload(p.token, 'face')).body.id, idf = (await upload(p.token, 'id')).body.id; await upload(p.token, 'work');
    await ok('PUT', '/api/fixer', { trade, visitFee, faceId: face, idFileId: idf, services: [{ name: 'Repair a socket', price: 6000 }] }, p.token);
    await ok('POST', '/api/fixer/submit', {}, p.token);
    return { ...p, face, idf };
  };
  let adminToken = '';
  const admin = async () => (adminToken ||= (await login('+2348099999999')).token);
  const fixer = async (name?: string, trade?: string, visitFee?: number) => { const p = await draft(name, trade, visitFee); await ok('POST', `/api/admin/fixers/${p.id}/approve`, {}, await admin()); await ok('POST', '/api/fixer/online', { online: true, ...HOME }, p.token); return p; };
  const job = (over: any = {}) => ({ trade: 'electric', description: 'Sockets stopped working', price: 8000, when: 'now', area: 'Yaba, Lagos', address: '12 Herbert Macaulay Way', ...HOME, ...over });
  /** Post, offer, accept. Returns the job id with the fixer on the way. */
  const agreed = async (c1: any, f: any, price = 8000) => { const j = await ok('POST', '/api/jobs', job({ price }), c1.token); await ok('POST', `/api/jobs/${j.id}/offer`, { price }, f.token); const full = await ok('GET', `/api/jobs/${j.id}`, undefined, c1.token); await ok('POST', `/api/offers/${full.offers[0].id}/accept`, {}, c1.token); return j.id as string; };
  const finished = async (c1: any, f: any, price = 8000) => { const id = await agreed(c1, f, price); await ok('POST', `/api/jobs/${id}/arrived`, {}, f.token); const { code } = await ok('GET', `/api/jobs/${id}`, undefined, c1.token); await ok('POST', `/api/jobs/${id}/start`, { code }, f.token); await ok('POST', `/api/jobs/${id}/finish`, {}, f.token); return id; };
  return { c, db, app, x, io, call, ok, fails, login, upload, client, draft, fixer, admin, job, agreed, finished, stop: async () => { await app.close(); await db.close(); } };
}
