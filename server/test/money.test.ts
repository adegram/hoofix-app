import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { start } from './kit.ts';
let k: Awaited<ReturnType<typeof start>>;
const real = globalThis.fetch, sent: any[] = [];
before(async () => {
  k = await start({ paystackKey: 'sk_test_unit' });
  globalThis.fetch = (async (url: any, init: any) => { sent.push({ url: String(url), body: init?.body && JSON.parse(init.body) }); return new Response(JSON.stringify({ status: true, data: { authorization_url: 'https://checkout.paystack.com/abc' } }), { status: 200 }); }) as any;
});
after(async () => { globalThis.fetch = real; await k.stop(); });
const hook = (event: any, key = 'sk_test_unit') => { const raw = JSON.stringify(event); return k.call('POST', '/api/payments/webhook', raw, undefined, { 'content-type': 'application/json', 'x-paystack-signature': crypto.createHmac('sha512', key).update(raw).digest('hex') }); };
const earn = (f: any) => k.ok('GET', '/api/fixer/earnings', undefined, f.token);
const paidBy = (reference: string, amount: number) => ({ event: 'charge.success', data: { reference, amount, currency: 'NGN' } });

test('cash: the fixer confirms, and owes only the fee', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.finished(c, f);
  await k.fails(409, 'POST', `/api/jobs/${id}/confirm-cash`, {}, f.token); await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'cash' }, c.token);
  await k.fails(404, 'POST', `/api/jobs/${id}/confirm-cash`, {}, c.token); await k.ok('POST', `/api/jobs/${id}/confirm-cash`, {}, f.token); await k.fails(409, 'POST', `/api/jobs/${id}/confirm-cash`, {}, f.token);
  const e = await earn(f); assert.equal(e.balance, -800); assert.equal(e.days.at(-1).amount, 7200); assert.equal(e.days.length, 7);
});
test('card: a signed notice from Paystack pays the job once', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.finished(c, f, 10_000);
  const { url } = await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'card' }, c.token); assert.match(url, /paystack/);
  const init = sent.at(-1); assert.equal(init.body.amount, 1_000_000); assert.ok(!JSON.stringify(init.body).includes(c.phone.slice(-8)));
  const before = sent.length; await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'card' }, c.token); assert.equal(sent.length, before); // double tap reuses the same charge
  const ev = paidBy(init.body.reference, 1_000_000);
  assert.equal((await hook(ev, 'wrong')).status, 401); assert.equal((await k.call('POST', '/api/payments/webhook', JSON.stringify(ev), undefined, { 'content-type': 'application/json' })).status, 401); assert.equal((await earn(f)).balance, 0);
  await Promise.all([hook(ev), hook(ev), hook(ev)]); assert.equal((await earn(f)).balance, 9000);
  assert.equal((await k.ok('GET', `/api/jobs/${id}`, undefined, c.token)).status, 'paid');
});
test('paying too little, or twice, is flagged for a refund and not credited', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.finished(c, f, 10_000); await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'transfer' }, c.token); await hook(paidBy(sent.at(-1).body.reference, 100));
  assert.equal((await k.ok('GET', `/api/jobs/${id}`, undefined, c.token)).status, 'finished'); assert.equal((await earn(f)).balance, 0);
  await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'card' }, c.token); const ref = sent.at(-1).body.reference; await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'cash' }, c.token); await k.ok('POST', `/api/jobs/${id}/confirm-cash`, {}, f.token); await hook(paidBy(ref, 1_000_000));
  assert.equal((await earn(f)).balance, -1000); assert.equal((await k.ok('GET', '/api/admin/refunds', undefined, await k.admin())).length, 2);
});
test('visit only: the visit fee is due, never more than the job', async () => {
  for (const [price, fee, want] of [[8000, 3000, 3000], [1000, 3000, 1000]]) { const c = await k.client(), f = await k.fixer('Visitor', 'electric', fee), id = await k.agreed(c, f, price); await k.fails(409, 'POST', `/api/jobs/${id}/visit-only`, {}, c.token); await k.ok('POST', `/api/jobs/${id}/arrived`, {}, f.token);
    const { job } = await k.ok('POST', `/api/jobs/${id}/visit-only`, {}, c.token); assert.equal(job.price, want); assert.equal(job.status, 'finished'); await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'cash' }, c.token); await k.ok('POST', `/api/jobs/${id}/confirm-cash`, {}, f.token); assert.equal((await k.ok('GET', '/api/me', undefined, f.token)).fixer.jobsDone, 0); }
});
test('withdrawals can’t exceed the balance, even at the same moment, and come back if refused', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.finished(c, f, 10_000); await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'card' }, c.token); await hook(paidBy(sent.at(-1).body.reference, 1_000_000));
  const w = { amount: 6000, bank: 'GTBank', accountNumber: '0123456789', accountName: 'Tunde Bakare' }, post = (o = {}) => k.call('POST', '/api/fixer/withdrawals', { ...w, ...o }, f.token);
  assert.equal((await post({ accountNumber: '123' })).status, 400); assert.equal((await post({ amount: -5000 })).status, 400); assert.equal((await post({ amount: 9001 })).status, 400);
  assert.deepEqual((await Promise.all([post(), post()])).map((r) => r.status).sort(), [200, 400]); assert.equal((await earn(f)).balance, 3000);
  const a = await k.admin(), [row] = (await k.ok('GET', '/api/admin/withdrawals', undefined, a)).filter((r: any) => r.phone === f.phone); await k.fails(403, 'POST', `/api/admin/withdrawals/${row.id}/paid`, {}, f.token);
  await k.ok('POST', `/api/admin/withdrawals/${row.id}/rejected`, {}, a); await k.fails(404, 'POST', `/api/admin/withdrawals/${row.id}/rejected`, {}, a); assert.equal((await earn(f)).balance, 9000);
  await k.fails(409, 'DELETE', '/api/me', {}, f.token);
});
test('ratings: once, only by the client, only after payment', async () => {
  const c = await k.client(), f = await k.fixer(), id = await k.finished(c, f); await k.fails(409, 'POST', `/api/jobs/${id}/rate`, { stars: 5 }, c.token); await k.ok('POST', `/api/jobs/${id}/pay`, { method: 'cash' }, c.token); await k.ok('POST', `/api/jobs/${id}/confirm-cash`, {}, f.token);
  await k.fails(404, 'POST', `/api/jobs/${id}/rate`, { stars: 5 }, f.token); for (const stars of [0, 6, 4.5, '5']) await k.fails(400, 'POST', `/api/jobs/${id}/rate`, { stars }, c.token);
  await k.ok('POST', `/api/jobs/${id}/rate`, { stars: 4, tags: ['On time', 'Hacked'], comment: 'Good' }, c.token); await k.fails(409, 'POST', `/api/jobs/${id}/rate`, { stars: 5 }, c.token);
  const p = await k.ok('GET', '/api/fixers/' + f.id, undefined, c.token); assert.equal(p.rating, 4); assert.equal(p.jobsDone, 1); assert.deepEqual(p.reviews[0].tags, ['On time']); assert.equal(p.reviews[0].by, 'Ada');
});
test('without a payment key, only cash is offered', async () => { const n = await start(); assert.deepEqual((await n.ok('GET', '/api/config')).payMethods, ['cash']); const c = await n.client(), f = await n.fixer(), id = await n.finished(c, f); await n.fails(400, 'POST', `/api/jobs/${id}/pay`, { method: 'card' }, c.token); await n.stop(); });
