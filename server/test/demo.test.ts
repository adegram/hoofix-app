import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './kit.ts';
import { seedDemo } from '../src/demo.ts';
process.env.DEMO_SPEED = '25';
const until = async (what: string, f: () => Promise<any>) => { for (let i = 0; i < 150; i++) { const v = await f(); if (v) return v; await new Promise((r) => setTimeout(r, 60)); } assert.fail('never happened: ' + what); };

test('demo: sample people answer, so one person can try both sides', async () => {
  const k = await start({ demo: true }); await seedDemo(k.x); await seedDemo(k.x); // running twice adds nothing twice
  assert.equal((await k.db.q('select count(*)::int as n from fixers'))[0].n, 17);
  const c = await k.client('Demo Visitor'), j = await k.ok('POST', '/api/jobs', k.job(), c.token), get = () => k.ok('GET', `/api/jobs/${j.id}`, undefined, c.token);
  const { offers } = await until('three offers', async () => { const v = await get(); return v.offers.length === 3 && v; }); await k.ok('POST', `/api/offers/${offers[0].id}/accept`, {}, c.token);
  await until('arrived', async () => (await get()).status === 'arrived'); await until('finished', async () => (await get()).status === 'finished');
  const { url } = await k.ok('POST', `/api/jobs/${j.id}/pay`, { method: 'card' }, c.token), path = new URL(url).pathname; assert.equal((await k.call('GET', path)).status, 200); await k.call('POST', path, '', undefined, { 'content-type': 'application/x-www-form-urlencoded' }); assert.equal((await get()).status, 'paid');
  const f = await k.draft('Demo Fixer', 'plumber'); await until('auto check', async () => (await k.ok('GET', '/api/me', undefined, f.token)).fixer.status === 'approved'); await k.ok('POST', '/api/fixer/online', { online: true, lat: 6.5095, lng: 3.3711 }, f.token);
  const list = await k.ok('GET', '/api/fixer/requests', undefined, f.token); assert.equal(list.length, 3); await k.ok('POST', `/api/jobs/${list[0].id}/offer`, { price: 9000 }, f.token); const mine = () => k.ok('GET', `/api/jobs/${list[0].id}`, undefined, f.token);
  const st = (await until('client says yes', async () => { const v = await mine(); return v.status !== 'open' && v; })).status; if (st === 'booked') await k.ok('POST', `/api/jobs/${list[0].id}/leave`, {}, f.token); await k.ok('POST', `/api/jobs/${list[0].id}/arrived`, {}, f.token);
  const text = await until('code by chat', async () => { const [t] = await k.ok('GET', '/api/threads', undefined, f.token); return t?.last.includes('start code') && t.last; }); await k.ok('POST', `/api/jobs/${list[0].id}/start`, { code: text.match(/\d{4}/)[0] }, f.token); await k.ok('POST', `/api/jobs/${list[0].id}/finish`, {}, f.token);
  await until('cash chosen', async () => (await mine()).payMethod === 'cash'); await k.ok('POST', `/api/jobs/${list[0].id}/confirm-cash`, {}, f.token);
  await k.stop();
});
