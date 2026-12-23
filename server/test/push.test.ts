import { after, before, test } from 'node:test';
import assert from 'node:assert/strict';
import { generateKeyPairSync, verify } from 'node:crypto';
import http from 'node:http';
import http2 from 'node:http2';
import type { AddressInfo } from 'node:net';
import { readApns, readFcm } from '../src/push.ts';
import { start, HOME } from './kit.ts';

// Stand-ins for Apple and Google, so we can see exactly what they would receive.
const apple = generateKeyPairSync('ec', { namedCurve: 'P-256' }), google = generateKeyPairSync('rsa', { modulusLength: 2048 });
const pem = (k: any) => k.export({ type: 'pkcs8', format: 'pem' }) as string;
const got: { to: string; head: any; body: any }[] = [];
let connections = 0, tokens = 0, appleAnswer: [number, object | null] = [200, null], googleAnswer: [number, object] = [200, {}];
const fakeApple = http2.createServer(), fakeGoogle = http.createServer();
fakeApple.on('session', () => { connections++; });
fakeApple.on('stream', (s: http2.ServerHttp2Stream, head) => { let t = ''; s.on('data', (d) => { t += d; }); s.on('end', () => { got.push({ to: String(head[':path']), head, body: JSON.parse(t) }); s.respond({ ':status': appleAnswer[0] }); s.end(appleAnswer[1] ? JSON.stringify(appleAnswer[1]) : ''); }); });
fakeGoogle.on('request', (q, r) => { let t = ''; q.on('data', (d) => { t += d; }); q.on('end', () => {
  r.setHeader('content-type', 'application/json');
  if (q.url === '/token') { tokens++; got.push({ to: 'token', head: q.headers, body: new URLSearchParams(t) }); return r.end(JSON.stringify({ access_token: 'google-pass', expires_in: 3600 })); }
  got.push({ to: q.url!, head: q.headers, body: JSON.parse(t) }); r.statusCode = googleAnswer[0]; r.end(JSON.stringify(googleAnswer[1]));
}); });
const at = (s: any) => `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
const parts = (jwt: string) => { const [h, b, s] = jwt.split('.'); return { head: JSON.parse(Buffer.from(h, 'base64url').toString()), body: JSON.parse(Buffer.from(b, 'base64url').toString()), signed: Buffer.from(`${h}.${b}`), sig: Buffer.from(s, 'base64url') }; };
const wait = async (n: number) => { for (let i = 0; i < 100 && got.length < n; i++) await new Promise((r) => setTimeout(r, 20)); assert.equal(got.length, n, JSON.stringify(got.map((g) => g.to))); };

const IPHONE = 'apns:' + 'a1'.repeat(32), ANDROID = 'fcm:' + 'Tok_en-1:x'.repeat(8);
let k: Awaited<ReturnType<typeof start>>;
before(async () => {
  await new Promise<void>((r) => fakeApple.listen(0, '127.0.0.1', r)); await new Promise<void>((r) => fakeGoogle.listen(0, '127.0.0.1', r));
  k = await start({
    apns: { key: pem(apple.privateKey), keyId: 'KEY1234567', teamId: 'TEAM123456', topic: 'com.hoofix.app', live: at(fakeApple), test: 'http://127.0.0.1:1' },
    fcm: { projectId: 'hoofix-test', email: 'push@hoofix.test', key: pem(google.privateKey), tokenUrl: at(fakeGoogle) + '/token', api: at(fakeGoogle) },
  });
});
after(async () => { await k.stop(); fakeApple.close(); fakeGoogle.close(); });

test('a booking reaches the Fixer’s iPhone and Android phone', async () => {
  const f = await k.fixer(), c = await k.client();
  for (const token of [IPHONE, ANDROID]) await k.ok('POST', '/api/me/push', { token }, f.token);
  got.length = 0;
  const j = await k.ok('POST', '/api/jobs', { trade: 'electric', description: 'Two sockets stopped working', price: 8000, when: 'now', area: 'Yaba, Lagos', address: '12 Herbert Macaulay Way', ...HOME, fixerId: f.id }, c.token);
  await wait(3);
  const a = got.find((g) => g.to.startsWith('/3/device/'))!, g = got.find((x) => x.to.startsWith('/v1/'))!, t = got.find((x) => x.to === 'token')!;
  assert.equal(a.to, '/3/device/' + 'a1'.repeat(32));
  assert.equal(a.head['apns-topic'], 'com.hoofix.app');
  assert.equal(a.head['apns-push-type'], 'alert');
  assert.ok(a.body.aps.alert.title && a.body.aps.alert.body);
  assert.equal(a.body.screen, 'request');
  assert.equal(a.body.id, j.id);
  const signed = parts(String(a.head.authorization).replace('bearer ', ''));
  assert.deepEqual([signed.head.alg, signed.head.kid, signed.body.iss], ['ES256', 'KEY1234567', 'TEAM123456']);
  assert.ok(verify('sha256', signed.signed, { key: apple.publicKey, dsaEncoding: 'ieee-p1363' }, signed.sig), 'Apple can check the signature');
  assert.equal(g.to, '/v1/projects/hoofix-test/messages:send');
  assert.equal(g.head.authorization, 'Bearer google-pass');
  assert.equal(g.body.message.token, ANDROID.slice(4));
  assert.deepEqual(g.body.message.data, { screen: 'request', id: j.id });
  assert.equal(g.body.message.android.notification.channel_id, 'jobs');
  const asked = parts(t.body.get('assertion'));
  assert.ok(verify('sha256', asked.signed, google.publicKey, asked.sig), 'Google can check the signature');
  assert.equal(asked.body.iss, 'push@hoofix.test');
});

test('one connection and one Google pass are reused, and removed apps are forgotten', async () => {
  const f = await k.fixer(), other = await k.fixer();
  const apns = 'apns:' + 'b2'.repeat(32), fcm = 'fcm:' + 'other_phone'.repeat(4);
  for (const token of [apns, fcm]) await k.ok('POST', '/api/me/push', { token }, f.token);
  const ring = () => k.x.push.send(apns, { title: 'Hi', body: 'There', data: {} });
  assert.equal(await ring(), 'sent'); assert.equal(await ring(), 'sent');
  assert.equal(connections, 1); assert.equal(tokens, 1);
  const left = async () => (await k.db.q('select token from push_tokens where user_id = $1', [f.id])).length;
  const { notify } = await import('../src/services.ts');
  // A passing problem at Apple or Google must not lose the phone.
  appleAnswer = [500, { reason: 'InternalServerError' }]; googleAnswer = [503, { error: { status: 'UNAVAILABLE' } }];
  await notify(k.x, f.id, 'Hi', 'There', {}); assert.equal(await left(), 2);
  appleAnswer = [410, { reason: 'Unregistered' }]; googleAnswer = [404, { error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }];
  await notify(k.x, f.id, 'Hi', 'There', {}); assert.equal(await left(), 0);
  appleAnswer = [200, null]; googleAnswer = [200, {}];
  await notify(k.x, other.id, 'Hi', 'There', {});
});

test('a token moves with the phone, leaves on log out, and nonsense is refused', async () => {
  const a = await k.client('Ada Eze'), b = await k.client('Bola Ade'), token = 'apns-dev:' + 'c3'.repeat(32);
  await k.ok('POST', '/api/me/push', { token }, a.token);
  await k.ok('POST', '/api/me/push', { token }, b.token);
  assert.deepEqual((await k.db.q('select user_id from push_tokens where token = $1', [token])).map((r: any) => r.user_id), [b.id]);
  await k.ok('POST', '/api/auth/logout', { pushToken: token }, b.token);
  assert.equal((await k.db.q('select 1 from push_tokens where token = $1', [token])).length, 0);
  await k.ok('POST', '/api/me/push', { token: 'ExponentPushToken[abcdefghijk]' }, a.token);
  for (const bad of ['apns:not-hex-not-hex', 'fcm:short', 'https://example.com/x', 'apns:../../../3/device/' + 'a'.repeat(64)]) await k.fails(400, 'POST', '/api/me/push', { token: bad }, a.token);
});

test('without keys nothing is sent, and half-filled settings stop the server', async () => {
  const { Push } = await import('../src/push.ts');
  const off = new Push({ apns: null, fcm: null } as any);
  assert.equal(await off.send(IPHONE, { title: '', body: '', data: {} }), 'off');
  assert.equal(await off.send(ANDROID, { title: '', body: '', data: {} }), 'off');
  const key = pem(apple.privateKey), account = JSON.stringify({ project_id: 'p', client_email: 'e@x', private_key: pem(google.privateKey) });
  assert.equal(readApns({}), null); assert.equal(readFcm({}), null);
  for (const v of [key, key.replace(/\n/g, '\\n'), Buffer.from(key).toString('base64')]) assert.equal(readApns({ APNS_KEY: v, APNS_KEY_ID: 'K', APNS_TEAM_ID: 'T' })?.key.trim(), key.trim());
  for (const v of [account, Buffer.from(account).toString('base64')]) assert.equal(readFcm({ FIREBASE_SERVICE_ACCOUNT: v })?.projectId, 'p');
  assert.throws(() => readApns({ APNS_KEY: key }), /APNS_KEY_ID/);
  assert.throws(() => readApns({ APNS_KEY: 'rubbish', APNS_KEY_ID: 'K', APNS_TEAM_ID: 'T' }), /not a valid/);
  assert.throws(() => readFcm({ FIREBASE_SERVICE_ACCOUNT: '{}' }), /not a valid/);
});
