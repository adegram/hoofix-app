import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { io as connect } from 'socket.io-client';
import { start, HOME } from './kit.ts';
let k: Awaited<ReturnType<typeof start>>, url = '';
before(async () => { k = await start(); url = await k.app.listen({ port: 0, host: '127.0.0.1' }); }); after(() => k.stop());

test('chat: private to two people, unread counts, live delivery', async () => {
  const c = await k.client(), f = await k.fixer(), z = await k.client('Nosy');
  const { id } = await k.ok('POST', '/api/threads', { userId: f.id }, c.token); await k.fails(404, 'GET', `/api/threads/${id}`, undefined, z.token); await k.fails(404, 'POST', `/api/threads/${id}/messages`, { text: 'hi' }, z.token);
  const s = connect(url, { path: '/api/live', auth: { token: f.token }, transports: ['websocket'] }); await new Promise((r, j) => { s.on('connect', () => r(0)); s.on('connect_error', j); });
  const got = new Promise<any>((r) => s.on('message', r)); await k.ok('POST', `/api/threads/${id}/messages`, { text: '  Are you free? ' }, c.token); assert.equal((await got).text, 'Are you free?'); s.close();
  assert.equal((await k.ok('GET', '/api/me', undefined, f.token)).unread, 1); const t = await k.ok('GET', `/api/threads/${id}`, undefined, f.token); assert.equal(t.messages[0].me, false); assert.equal(t.other.name, 'Ada Eze'); assert.equal((await k.ok('GET', '/api/me', undefined, f.token)).unread, 0);
  assert.equal((await k.ok('GET', '/api/threads', undefined, c.token))[0].last, 'Are you free?'); await k.fails(400, 'POST', `/api/threads/${id}/messages`, { text: '   ' }, c.token);
});
test('live connection needs a valid sign-in', async () => { const s = connect(url, { path: '/api/live', auth: { token: 'nope' }, transports: ['websocket'], reconnection: false }); assert.match(await new Promise<string>((r) => { s.on('connect_error', (e) => r(e.message)); s.on('connect', () => r('connected')); }), /signed out/); s.close(); });
test('the client sees the fixer move only while they’re on the way', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.agreed(c, f); const s = connect(url, { path: '/api/live', auth: { token: c.token }, transports: ['websocket'] }); await new Promise((r) => s.on('connect', () => r(0)));
  const at = new Promise<any>((r) => s.on('fixer_at', r)); await k.ok('PUT', '/api/me/location', { lat: 6.51, lng: 3.37 }, f.token); assert.deepEqual(await at, { id, lat: 6.51, lng: 3.37 });
  assert.ok((await k.ok('GET', `/api/jobs/${id}`, undefined, c.token)).fixerAt); await k.ok('POST', `/api/jobs/${id}/arrived`, {}, f.token); await k.ok('POST', `/api/jobs/${id}/start`, { code: (await k.ok('GET', `/api/jobs/${id}`, undefined, c.token)).code }, f.token);
  assert.equal((await k.ok('GET', `/api/jobs/${id}`, undefined, c.token)).fixerAt, undefined); s.close();
});
test('phone numbers: a client can call a fixer; a fixer only during a job', async () => {
  const c = await k.client(), f = await k.fixer(), other = await k.client('Other'); assert.equal((await k.ok('GET', `/api/users/${f.id}/phone`, undefined, c.token)).phone, f.phone); await k.fails(404, 'GET', `/api/users/${c.id}/phone`, undefined, f.token); await k.fails(404, 'GET', `/api/users/${c.id}/phone`, undefined, other.token);
  const id = await k.agreed(c, f); assert.equal((await k.ok('GET', `/api/users/${c.id}/phone`, undefined, f.token)).phone, c.phone); await k.ok('POST', `/api/jobs/${id}/cancel`, {}, c.token); await k.fails(404, 'GET', `/api/users/${c.id}/phone`, undefined, f.token);
});
test('blocking cuts contact both ways, and can be undone', async () => {
  const c = await k.client(), f = await k.fixer(), { id } = await k.ok('POST', '/api/threads', { userId: f.id }, c.token); await k.ok('POST', '/api/blocks', { userId: f.id }, c.token);
  await k.fails(403, 'POST', `/api/threads/${id}/messages`, { text: 'hello' }, f.token); await k.fails(404, 'GET', '/api/fixers/' + f.id, undefined, c.token); await k.fails(404, 'GET', `/api/users/${f.id}/phone`, undefined, c.token);
  const j = await k.ok('POST', '/api/jobs', k.job(), c.token); assert.ok(!(await k.ok('GET', '/api/fixer/requests', undefined, f.token)).some((x: any) => x.id === j.id)); await k.fails(404, 'POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, f.token);
  await k.ok('DELETE', '/api/blocks/' + f.id, undefined, c.token); await k.ok('GET', '/api/fixers/' + f.id, undefined, c.token);
});
test('reports reach the team, who can put an account on hold', async () => {
  const c = await k.client(), f = await k.fixer('Bad Actor'), a = await k.admin(); await k.fails(400, 'POST', '/api/reports', { userId: f.id, reason: '' }, c.token); await k.ok('POST', '/api/reports', { userId: f.id, reason: 'Asked for money outside the app' }, c.token);
  for (const p of ['stats', 'fixers', 'jobs', 'reports', 'withdrawals', 'refunds']) { await k.fails(403, 'GET', '/api/admin/' + p, undefined, c.token); await k.fails(401, 'GET', '/api/admin/' + p); await k.ok('GET', '/api/admin/' + p, undefined, a); }
  const r = (await k.ok('GET', '/api/admin/reports', undefined, a)).find((x: any) => x.userId === f.id); assert.match(r.reason, /outside the app/); await k.ok('POST', `/api/admin/users/${f.id}/suspend`, { on: true }, a); await k.fails(401, 'GET', '/api/me', undefined, f.token);
  assert.ok(!(await k.ok('GET', '/api/fixers', undefined, c.token)).some((x: any) => x.id === f.id)); await k.ok('POST', `/api/admin/reports/${r.id}/close`, {}, a); await k.ok('POST', `/api/admin/users/${f.id}/suspend`, { on: false }, a);
});
test('a fixer can’t message clients they have no job with', async () => { const c = await k.client(), f = await k.fixer(); await k.fails(404, 'POST', '/api/threads', { userId: c.id, as: 'fixer' }, f.token); await k.agreed(c, f); await k.ok('POST', '/api/threads', { userId: c.id, as: 'fixer' }, f.token); });
test('one address asking for many codes is slowed down', async () => { const hit = () => k.app.inject({ method: 'POST', url: '/api/auth/code', payload: { phone: '0' }, remoteAddress: '10.9.9.9' }); const r = []; for (let i = 0; i < 25; i++) r.push((await hit()).statusCode); assert.ok(r.includes(429)); });
