import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { start } from './kit.ts';
let k: Awaited<ReturnType<typeof start>>;
before(async () => { k = await start(); }); after(() => k.stop());

test('post a job, compare offers, choose one, start code, finish', async () => {
  const c = await k.client(), a = await k.fixer('Tunde Bakare'), b = await k.fixer('Grace Udo'), pl = await k.fixer('Chidi Nwosu', 'plumber');
  const j = await k.ok('POST', '/api/jobs', k.job(), c.token); assert.equal(j.status, 'open');
  const seen = await k.ok('GET', '/api/fixer/requests', undefined, a.token), r = seen.find((x: any) => x.id === j.id);
  assert.ok(r); assert.equal(r.address, undefined); assert.equal(r.lat, undefined); assert.equal(r.code, undefined); assert.equal(r.client.name, 'Ada E.'); // strangers don't get the address
  assert.ok(!(await k.ok('GET', '/api/fixer/requests', undefined, pl.token)).some((x: any) => x.id === j.id));
  await k.fails(404, 'POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, pl.token); await k.fails(404, 'GET', `/api/jobs/${j.id}`, undefined, pl.token);
  await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, a.token); await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 9500 }, b.token); await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 9000 }, b.token); // changed their mind
  const full = await k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token); assert.deepEqual(full.offers.map((o: any) => o.price).sort(), [8000, 9000]);
  const oa = full.offers.find((o: any) => o.fixer.id === a.id), ob = full.offers.find((o: any) => o.fixer.id === b.id);
  await k.fails(404, 'POST', `/api/offers/${oa.id}/accept`, {}, a.token); // a fixer can't accept for the client
  await k.ok('POST', `/api/offers/${ob.id}/accept`, {}, c.token); await k.fails(409, 'POST', `/api/offers/${oa.id}/accept`, {}, c.token);
  const mine = await k.ok('GET', `/api/jobs/${j.id}`, undefined, b.token); assert.equal(mine.status, 'on_way'); assert.equal(mine.price, 9000); assert.equal(mine.address, '12 Herbert Macaulay Way'); assert.equal(mine.code, undefined); assert.equal(mine.fee, 900);
  const lost = await k.ok('GET', `/api/jobs/${j.id}`, undefined, a.token); assert.equal(lost.myOffer.status, 'declined'); assert.equal(lost.address, undefined);
  await k.fails(404, 'POST', `/api/jobs/${j.id}/arrived`, {}, a.token); await k.fails(409, 'POST', `/api/jobs/${j.id}/start`, { code: '0000' }, b.token);
  await k.ok('POST', `/api/jobs/${j.id}/arrived`, {}, b.token);
  const { code } = await k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token); assert.match(code, /^\d{4}$/);
  assert.equal((await k.fails(400, 'POST', `/api/jobs/${j.id}/start`, { code: code === '1111' ? '2222' : '1111' }, b.token)).code, 'code');
  await k.ok('POST', `/api/jobs/${j.id}/start`, { code }, b.token); await k.fails(409, 'POST', `/api/jobs/${j.id}/cancel`, {}, c.token);
  assert.equal((await k.ok('POST', `/api/jobs/${j.id}/finish`, {}, b.token)).job.status, 'finished');
});
test('guessing the start code gives the client a new one', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.agreed(c, f); await k.ok('POST', `/api/jobs/${id}/arrived`, {}, f.token);
  await k.db.q(`update jobs set start_code = '4182' where id = $1`, [id]); for (let i = 0; i < 6; i++) await k.fails(400, 'POST', `/api/jobs/${id}/start`, { code: '0000' }, f.token);
  const { code } = await k.ok('GET', `/api/jobs/${id}`, undefined, c.token); await k.ok('POST', `/api/jobs/${id}/start`, { code }, f.token);
});
test('book one fixer directly: same price is a yes, a new price waits, no can go to everyone', async () => {
  const c = await k.client(), a = await k.fixer('Direct One'), b = await k.fixer('Other One');
  const j = await k.ok('POST', '/api/jobs', k.job({ fixerId: a.id }), c.token);
  assert.ok(!(await k.ok('GET', '/api/fixer/requests', undefined, b.token)).some((x: any) => x.id === j.id)); await k.fails(404, 'POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, b.token);
  assert.equal((await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, a.token)).accepted, true); assert.equal((await k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token)).status, 'on_way');
  const j2 = await k.ok('POST', '/api/jobs', k.job({ fixerId: a.id }), c.token); assert.equal((await k.ok('POST', `/api/jobs/${j2.id}/offer`, { price: 12000 }, a.token)).accepted, false); assert.equal((await k.ok('GET', `/api/jobs/${j2.id}`, undefined, c.token)).status, 'open');
  const j3 = await k.ok('POST', '/api/jobs', k.job({ fixerId: a.id }), c.token); await k.ok('POST', `/api/jobs/${j3.id}/pass`, {}, a.token); assert.equal((await k.ok('GET', `/api/jobs/${j3.id}`, undefined, c.token)).direct.declined, true);
  await k.ok('POST', `/api/jobs/${j3.id}/open`, {}, c.token); assert.ok((await k.ok('GET', '/api/fixer/requests', undefined, b.token)).some((x: any) => x.id === j3.id));
  await k.fails(400, 'POST', '/api/jobs', k.job({ fixerId: a.id, trade: 'plumber' }), c.token);
});
test('a job for later is booked first, then the fixer sets off', async () => {
  const c = await k.client(), f = await k.fixer(); const j = await k.ok('POST', '/api/jobs', k.job({ when: 'tomorrow', fixerId: f.id }), c.token); await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, f.token);
  assert.equal((await k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token)).status, 'booked'); await k.fails(409, 'POST', `/api/jobs/${j.id}/arrived`, {}, f.token); assert.equal((await k.ok('POST', `/api/jobs/${j.id}/leave`, {}, f.token)).job.status, 'on_way');
});
test('two people accepting at the same moment: only one wins', async () => {
  const c = await k.client(), a = await k.fixer('Race One'), b = await k.fixer('Race Two'), j = await k.ok('POST', '/api/jobs', k.job(), c.token);
  await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, a.token); await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, b.token);
  const { offers } = await k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token); const r = await Promise.all(offers.map((o: any) => k.call('POST', `/api/offers/${o.id}/accept`, {}, c.token)));
  assert.deepEqual(r.map((x) => x.status).sort(), [200, 409]);
});
test('declined, passed, cancelled and expired jobs behave', async () => {
  const c = await k.client(), f = await k.fixer(), g = await k.fixer('Passer');
  const j = await k.ok('POST', '/api/jobs', k.job(), c.token); await k.ok('POST', `/api/jobs/${j.id}/offer`, { price: 20000 }, f.token);
  const { offers } = await k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token); await k.ok('POST', `/api/offers/${offers[0].id}/decline`, {}, c.token); await k.fails(409, 'POST', `/api/jobs/${j.id}/offer`, { price: 9000 }, f.token);
  await k.ok('POST', `/api/jobs/${j.id}/pass`, {}, g.token); assert.ok(!(await k.ok('GET', '/api/fixer/requests', undefined, g.token)).some((x: any) => x.id === j.id));
  await k.ok('POST', `/api/jobs/${j.id}/cancel`, { reason: 'Changed my mind' }, c.token); const h = await k.fixer('Late'); await k.fails(409, 'POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, h.token);
  const j2 = await k.ok('POST', '/api/jobs', k.job(), c.token); await k.db.q(`update jobs set expires_at = now() - interval '1 minute' where id = $1`, [j2.id]); await k.fails(409, 'POST', `/api/jobs/${j2.id}/offer`, { price: 8000 }, h.token);
  assert.equal((await k.ok('GET', `/api/jobs/${j2.id}`, undefined, c.token)).status, 'expired');
});
test('offline and faraway fixers don’t see open jobs', async () => {
  const c = await k.client(), f = await k.fixer(), j = await k.ok('POST', '/api/jobs', k.job(), c.token), sees = async () => (await k.ok('GET', '/api/fixer/requests', undefined, f.token)).some((x: any) => x.id === j.id);
  assert.ok(await sees()); await k.ok('POST', '/api/fixer/online', { online: false }, f.token); assert.ok(!(await sees())); await k.ok('POST', '/api/fixer/online', { online: true, lat: 9.07, lng: 7.47 }, f.token); assert.ok(!(await sees()));
});
test('bad job details are refused with a clear message', async () => {
  const c = await k.client(), nameless = (await k.login('08012340000')).token;
  for (const o of [{ price: 0 }, { price: 1.5 }, { price: '8000' }, { price: 99_000_000 }, { trade: 'x' }, { when: 'later' }, { description: '' }, { address: '' }, { lat: 200 }, { lat: null }, { photoId: 'zzz' }]) assert.ok((await k.fails(400, 'POST', '/api/jobs', k.job(o), c.token)).error.length > 5);
  await k.fails(400, 'POST', '/api/jobs', k.job(), nameless); await k.fails(401, 'POST', '/api/jobs', k.job());
  for (let i = 0; i < 5; i++) await k.ok('POST', '/api/jobs', k.job(), c.token); await k.fails(429, 'POST', '/api/jobs', k.job(), c.token);
});
test('you can’t work on your own job', async () => { const f = await k.fixer('Self Dealer'); const j = await k.ok('POST', '/api/jobs', k.job(), f.token); await k.fails(400, 'POST', `/api/jobs/${j.id}/offer`, { price: 8000 }, f.token); await k.fails(400, 'POST', '/api/jobs', k.job({ fixerId: f.id }), f.token); });
