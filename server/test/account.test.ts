import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './kit.ts';
import { loadConfig } from '../src/config.ts';
import { phone, timing } from '../src/util.ts';
let k: Awaited<ReturnType<typeof start>>;
before(async () => { k = await start(); }); after(() => k.stop());

test('phone numbers in every common form end up the same', () => {
  for (const p of ['08015550142', '0801 555 0142', '+2348015550142', '2348015550142', '8015550142', '+23408015550142', '002348015550142']) assert.equal(phone(p), '+2348015550142');
  for (const p of ['', '123', '0801555', '+234801555', 'abc', '+23480155501429']) assert.throws(() => phone(p));
});
test('job times follow Lagos time', () => {
  const at = new Date('2026-12-21T23:30:00Z'); // 00:30 on Tuesday 22nd in Lagos
  assert.equal(timing('today', at).date, '2026-12-22'); assert.equal(timing('tomorrow', at).date, '2026-12-23'); assert.equal(timing('weekend', at).date, '2026-12-26');
  assert.equal(timing('weekend', at).expires.toISOString(), '2026-12-27T23:00:00.000Z');
  assert.equal(timing('weekend', new Date('2026-12-27T10:00:00Z')).date, '2026-12-27');
  assert.throws(() => timing('never'));
});
test('sign in, wrong code, code used once', async () => {
  const { devCode } = await k.ok('POST', '/api/auth/code', { phone: '08011110001' });
  await k.fails(429, 'POST', '/api/auth/code', { phone: '08011110001' });
  await k.fails(400, 'POST', '/api/auth/verify', { phone: '08011110001', code: devCode === '000000' ? '111111' : '000000' });
  const s = await k.ok('POST', '/api/auth/verify', { phone: '08011110001', code: devCode });
  assert.equal(s.me.phone, '+2348011110001'); assert.equal(s.me.admin, false); assert.equal(s.me.fixer, null);
  await k.fails(400, 'POST', '/api/auth/verify', { phone: '08011110001', code: devCode });
  await k.ok('POST', '/api/auth/logout', {}, s.token); await k.fails(401, 'GET', '/api/me', undefined, s.token);
});
test('five wrong guesses lock the code', async () => {
  const { devCode } = await k.ok('POST', '/api/auth/code', { phone: '08011110002' });
  for (let i = 0; i < 5; i++) await k.fails(400, 'POST', '/api/auth/verify', { phone: '08011110002', code: 'nope' });
  await k.fails(400, 'POST', '/api/auth/verify', { phone: '08011110002', code: devCode });
});
test('store reviewers can sign in with their fixed code, and it is never shown', async () => {
  const r = await k.ok('POST', '/api/auth/code', { phone: '+2348000000991' }); assert.equal(r.devCode, undefined);
  assert.ok((await k.ok('POST', '/api/auth/verify', { phone: '+2348000000991', code: '482913' })).token);
});
test('a live server refuses unsafe settings and never shows codes', async () => {
  const base = { production: true, databaseUrl: 'postgres://x' };
  assert.throws(() => loadConfig({ ...base, databaseUrl: '', demo: true })); assert.throws(() => loadConfig({ ...base, demo: false, termii: null }));
  assert.throws(() => loadConfig({ ...base, demo: true, paystackKey: 'sk_live_abc' }));
  const p = await start(); p.c.production = true; p.c.demo = true;
  assert.equal((await p.ok('POST', '/api/auth/code', { phone: '+2348099999999' })).devCode, undefined);
  p.c.demo = false; assert.equal((await p.ok('POST', '/api/auth/code', { phone: '08011110003' })).devCode, undefined);
  await p.stop();
});
test('fixer profile: needs documents, waits for a check, then goes live', async () => {
  const p = await k.client('Grace Udo');
  await k.fails(400, 'POST', '/api/fixer/submit', {}, p.token);
  await k.ok('PUT', '/api/fixer', { trade: 'electric', visitFee: 2500 }, p.token);
  await k.fails(400, 'POST', '/api/fixer/submit', {}, p.token);
  await k.fails(400, 'PUT', '/api/fixer', { trade: 'wizard', visitFee: 2500 }, p.token);
  await k.fails(400, 'PUT', '/api/fixer', { trade: 'electric', visitFee: -5 }, p.token);
  const d = await k.draft('Femi Alade'); await k.fails(403, 'POST', '/api/fixer/online', { online: true }, d.token);
  const looker = await k.client('Looker'); await k.fails(404, 'GET', '/api/fixers/' + d.id, undefined, looker.token);
  await k.fails(403, 'POST', `/api/admin/fixers/${d.id}/approve`, {}, d.token); // can't approve yourself
  await k.ok('POST', `/api/admin/fixers/${d.id}/approve`, {}, await k.admin());
  assert.equal((await k.ok('GET', '/api/fixers/' + d.id, undefined, looker.token)).name, 'Femi Alade');
  assert.equal((await k.ok('PATCH', '/api/me', { name: 'Someone Else' }, d.token)).fixer.status, 'pending'); // new name, new check
});
test('admin can send a profile back with a reason', async () => {
  const d = await k.draft('Yusuf Bello', 'tiler');
  await k.ok('POST', `/api/admin/fixers/${d.id}/reject`, { reason: 'The ID photo is blurred' }, await k.admin());
  const me = await k.ok('GET', '/api/me', undefined, d.token); assert.equal(me.fixer.status, 'rejected'); assert.match(me.fixer.rejectReason, /blurred/);
  assert.equal((await k.ok('POST', '/api/fixer/submit', {}, d.token)).fixer.status, 'pending');
});
test('ID photos are only for the team; other files must be real pictures', async () => {
  const d = await k.draft('Private Person'), other = await k.client('Nosy');
  await k.fails(404, 'GET', '/api/files/' + d.idf); await k.fails(404, 'GET', '/api/files/' + d.idf, undefined, other.token); await k.fails(404, 'GET', '/api/files/' + d.idf, undefined, d.token);
  await k.ok('GET', '/api/files/' + d.idf, undefined, await k.admin()); await k.ok('GET', '/api/files/' + d.face);
  assert.equal((await k.upload(d.token, 'work', Buffer.from('<script>alert(1)</script> not a picture'))).status, 400);
  await k.fails(400, 'PUT', '/api/fixer', { trade: 'electric', visitFee: 2000, faceId: d.face }, other.token); // someone else's photo
});
test('search finds by skill, name and service, and respects distance', async () => {
  const f = await k.fixer('Zainab Musa', 'hair'), c = await k.client('Searcher'); await k.ok('PUT', '/api/fixer', { trade: 'hair', visitFee: 2000, services: [{ name: 'Knotless braids', price: 18000 }] }, f.token);
  const ids = async (qs: string) => (await k.ok('GET', '/api/fixers?' + qs, undefined, c.token)).map((r: any) => r.id);
  for (const q of ['q=hair', 'q=zain', 'q=BRAID', 'trade=hair', 'trade=hair&sort=top', 'trade=hair&sort=low']) assert.ok((await ids(q)).includes(f.id), q);
  assert.ok(!(await ids('q=100%25')).includes(f.id)); assert.ok(!(await ids('trade=plumber')).includes(f.id)); assert.ok(!(await ids('trade=hair&lat=9.07&lng=7.47')).includes(f.id));
});
test('deleting an account removes personal details and signs out', async () => {
  const c = await k.client('Gone Soon'), f = await k.fixer('Stays Here'), id = await k.agreed(c, f);
  await k.fails(409, 'DELETE', '/api/me', {}, c.token); await k.ok('POST', `/api/jobs/${id}/cancel`, {}, c.token); await k.ok('DELETE', '/api/me', {}, c.token);
  await k.fails(401, 'GET', '/api/me', undefined, c.token);
  const [u] = await k.db.q('select * from users where id = $1', [c.id]); assert.equal(u.phone, null); assert.equal(u.name, 'Deleted user');
  const [j] = await k.db.q('select address, description, lat from jobs where id = $1', [id]); assert.deepEqual(j, { address: 'Removed', description: 'Removed', lat: 0 });
  await k.ok('DELETE', '/api/me', {}, f.token); assert.equal((await k.db.q('select count(*)::int as n from files where owner_id = $1', [f.id]))[0].n, 0);
  assert.ok((await k.login(c.phone)).me.name === ''); // the number can start fresh
});
