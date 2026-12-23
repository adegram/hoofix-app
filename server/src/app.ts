import Fastify, { type FastifyRequest } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import limit from '@fastify/rate-limit';
import multipart from '@fastify/multipart';
import statics from '@fastify/static';
import { Server } from 'socket.io';
import crypto from 'node:crypto';
import fs from 'node:fs';
import type { Config } from './config.ts';
import { km, type Db } from './db.ts';
import { Push, isPushToken } from './push.ts';
import { notify, sendCode, type Ctx } from './services.ts';
import { Oops, bad, catalog, digits, isUuid, missing, money, phone, point, sha, str, token, trade, uuid, first } from './util.ts';
import * as J from './jobs.ts';
import { adminRoutes } from './admin.ts';
import { demoHooks } from './demo.ts';

declare module 'fastify' { interface FastifyRequest { user: J.User; tokenHash: string } }

export async function buildApp(c: Config, db: Db, quiet = false) {
  const app = Fastify({ logger: quiet ? false : { level: 'info', redact: ['req.headers.authorization'] }, trustProxy: c.production ? (_addr: string, hop: number) => hop < Number(process.env.TRUST_PROXY_HOPS || 1) : false, bodyLimit: 200_000 });
  const io = new Server(app.server, { path: '/api/live', cors: { origin: c.corsOrigins.length ? c.corsOrigins : !c.production }, maxHttpBufferSize: 10_000 });
  const push = new Push(c);
  app.addHook('onClose', async () => push.close());
  const x: Ctx = { c, db, push, log: app.log, emit: (u, e, d) => { io.to(u).emit(e, d); }, after: () => {} };
  if (c.demo) x.after = demoHooks(x);

  const bearer = (r: { headers: { authorization?: string } }) => r.headers.authorization?.replace(/^Bearer /, '');
  await app.register(helmet, { crossOriginResourcePolicy: { policy: 'cross-origin' }, crossOriginOpenerPolicy: false, contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:', 'blob:'], fontSrc: ["'self'", 'data:'], connectSrc: ["'self'", 'ws:', 'wss:', 'blob:', 'data:'], objectSrc: ["'none'"], baseUri: ["'self'"], frameAncestors: ["'self'"], formAction: ["'self'"] } } });
  await app.register(cors, { origin: c.corsOrigins.length ? c.corsOrigins : !c.production, methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] });
  // Many people share one address on mobile networks, so signed-in people are counted by session instead.
  await app.register(limit, { max: 600, keyGenerator: (r) => bearer(r) || r.ip, timeWindow: '1 minute', errorResponseBuilder: () => new Oops(429, 'Too many tries. Wait a minute and try again.') as any });
  await app.register(multipart, { limits: { fileSize: 8_000_000, files: 1, fields: 2 } });

  app.setErrorHandler((e: any, req, rep) => {
    if (e instanceof Oops) return rep.status(e.status).send({ error: e.message, code: e.code });
    if (e.statusCode && e.statusCode < 500) return rep.status(e.statusCode).send({ error: e.code === 'FST_REQ_FILE_TOO_LARGE' ? 'That photo is too big. Pick one under 8 MB.' : 'That request wasn’t valid.' });
    req.log.error(e); return rep.status(500).send({ error: 'Something went wrong on our side. Try again.' });
  });

  const who = async (t?: string): Promise<J.User | null> => {
    if (!t) return null;
    const [u] = await db.q<J.User>('select u.* from sessions s join users u on u.id = s.user_id where s.token_hash = $1 and s.expires_at > now() and u.deleted_at is null', [sha(t)]);
    return u && !u.suspended ? u : null;
  };
  io.use(async (s, next) => { const u = await who(s.handshake.auth?.token).catch(() => null); if (!u) return next(new Error('signed out')); s.join(u.id); next(); });

  // ---------- open to anyone
  // `ip` lets you check TRUST_PROXY_HOPS: it should be the visitor's own address, not the host's.
  app.get('/api/health', async (req) => { await db.q('select 1'); return { ok: true, ip: req.ip }; });
  app.get('/api/config', async () => ({ ...catalog, demo: c.demo, feePercent: c.feePercent, payMethods: c.paystackKey || c.demo ? ['transfer', 'card', 'cash'] : ['cash'], supportEmail: c.supportEmail }));

  const tight = (max: number, timeWindow = '1 minute', byIp = false) => ({ config: { rateLimit: { max, timeWindow, ...(byIp ? { keyGenerator: (r: any) => r.ip } : {}) } } });
  app.post('/api/auth/code', tight(20, '1 minute', true), async (req) => {
    const to = phone((req.body as any)?.phone), fixed = c.reviewLogins[to];
    const code = fixed || digits(6);
    if (c.termii && !fixed && !to.startsWith('+234')) throw bad('Hoofix works with Nigerian numbers for now.'); // texts abroad are costly and often abused
    {
      const [o] = await db.q(`select sent_at > now() - interval '40 seconds' as recent, window_start > now() - interval '1 hour' as inside, window_count from otps where phone = $1`, [to]);
      if (o?.recent && !fixed) throw new Oops(429, 'We just sent you a code. Wait a moment before asking for another.');
      if (o?.inside && o.window_count >= (fixed ? 20 : 5)) throw new Oops(429, 'That’s a lot of codes. Try again in an hour.');
    }
    await db.q(`insert into otps (phone, code_hash, expires_at) values ($1, $2, now() + interval '10 minutes') on conflict (phone) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, sent_at = now(),
      window_count = case when otps.window_start > now() - interval '1 hour' then otps.window_count + 1 else 1 end, window_start = case when otps.window_start > now() - interval '1 hour' then otps.window_start else now() end`, [to, sha(to + code)]);
    if (!fixed) await sendCode(x, to, code);
    // Shown on screen only for demos and local work, and never for an admin number on a public server.
    const show = !c.termii && !fixed && (!c.production || (c.demo && !c.adminPhones.includes(to)));
    if (c.demo && c.production && c.adminPhones.includes(to)) app.log.warn({ code }, 'admin login code');
    return { phone: to, ...(show ? { devCode: code } : {}) };
  });
  app.post('/api/auth/verify', tight(40, '1 minute', true), async (req) => {
    const b = req.body as any, to = phone(b?.phone);
    const [o] = await db.q('update otps set tries = tries + 1 where phone = $1 and expires_at > now() returning code_hash, tries', [to]);
    if (!o || o.tries > 5) throw bad('That code has expired. Ask for a new one.');
    if (o.code_hash !== sha(to + String(b?.code ?? ''))) throw bad('That code isn’t right. Check the text and try again.');
    await db.q('delete from otps where phone = $1', [to]);
    const [u] = await db.q(`insert into users (phone, is_admin) values ($1, $2) on conflict (phone) do update set is_admin = excluded.is_admin returning id, suspended`, [to, c.adminPhones.includes(to)]);
    if (u.suspended) throw new Oops(403, 'This account is on hold. Contact support.');
    const t = token();
    await db.q(`insert into sessions (token_hash, user_id, expires_at) values ($1, $2, now() + interval '90 days')`, [sha(t), u.id]);
    return { token: t, me: await me(u.id) };
  });

  app.get('/api/files/:id', async (req, rep) => {
    const id = uuid((req.params as any).id);
    const [f] = await db.q('select kind, mime, bytes from files where id = $1', [id]);
    if (!f) throw missing();
    if (f.kind === 'id') { const u = await who(bearer(req)); if (!u?.is_admin) throw missing(); }
    return rep.header('cache-control', f.kind === 'id' ? 'no-store' : 'public, max-age=31536000, immutable').header('x-content-type-options', 'nosniff').type(f.mime).send(Buffer.from(f.bytes));
  });

  // ---------- payments
  app.get('/api/payments/return', async (_q, rep) => rep.type('text/html').send(page('Payment received', 'Go back to the Hoofix app. Your job updates there in a few seconds.')));
  await app.register(async (r) => {
    r.addContentTypeParser('application/json', { parseAs: 'buffer' }, (_q, body, done) => done(null, body)); // the signature covers the exact bytes
    r.post('/api/payments/webhook', async (req, rep) => {
      const sig = Buffer.from(String(req.headers['x-paystack-signature'] ?? '')), want = Buffer.from(crypto.createHmac('sha512', c.paystackKey || 'unset').update(req.body as Buffer).digest('hex'));
      if (!c.paystackKey || sig.length !== want.length || !crypto.timingSafeEqual(sig, want)) return rep.status(401).send({ error: 'Bad signature' });
      const e = JSON.parse((req.body as Buffer).toString());
      if (e.event === 'charge.success' && e.data?.currency === 'NGN') await J.settle(x, String(e.data.reference), Number(e.data.amount));
      return { ok: true };
    });
  });
  if (c.demo) {
    app.get('/api/demo-pay/:ref', async (req, rep) => {
      const [p] = await db.q(`select reference, amount, status from payments where reference = $1 and provider = 'demo'`, [(req.params as any).ref]);
      if (!p) throw missing();
      return rep.type('text/html').send(p.status === 'pending' ? page('Demo payment', `No money moves. This stands in for the bank’s page.<form method="post"><button>Pay ₦${p.amount.toLocaleString('en-NG')}</button></form>`) : page('Payment received', 'You can close this page and go back to Hoofix.'));
    });
    app.addContentTypeParser('application/x-www-form-urlencoded', { parseAs: 'string' }, (_q, _b, done) => done(null, {}));
    app.post('/api/demo-pay/:ref', async (req, rep) => {
      const [p] = await db.q(`select amount from payments where reference = $1 and provider = 'demo'`, [(req.params as any).ref]);
      if (!p) throw missing();
      await J.settle(x, (req.params as any).ref, p.amount * 100);
      return rep.type('text/html').send(page('Payment received', 'You can close this page and go back to Hoofix.'));
    });
  }

  // ---------- signed in
  async function me(id: string) {
    const [u] = await db.q('select id, phone, name, area, lat, lng, is_admin from users where id = $1', [id]);
    const [f] = await db.q('select * from fixers where user_id = $1', [id]);
    const services = f ? await db.q('select name, price from services where fixer_id = $1 order by pos', [id]) : [];
    const work = f ? await db.q(`select id from files where owner_id = $1 and kind = 'work' order by created_at`, [id]) : [];
    const [{ n }] = await db.q(`select count(*)::int as n from messages m join threads t on t.id = m.thread_id where (t.client_id = $1 or t.fixer_id = $1) and m.sender_id <> $1 and m.read_at is null`, [id]);
    return { id: u.id, phone: u.phone, name: u.name, area: u.area, lat: u.lat, lng: u.lng, admin: u.is_admin, unread: n,
      fixer: f ? { trade: f.trade, bio: f.bio, visitFee: f.visit_fee, status: f.status, rejectReason: f.reject_reason, online: f.online, photo: f.face_file, hasId: !!f.id_file, work: work.map((w) => w.id), services, rating: f.rating_count ? Math.round((f.rating_sum / f.rating_count) * 10) / 10 : null, jobsDone: f.jobs_done } : null };
  }

  await app.register(async (r) => {
    r.addHook('preHandler', async (req) => { const t = bearer(req), u = await who(t); if (!u) throw new Oops(401, 'Sign in again to continue.', 'signin'); req.user = u; req.tokenHash = sha(t!); });
    const P = (q: FastifyRequest) => q.params as Record<string, string>, B = (q: FastifyRequest) => (q.body ?? {}) as any, Qs = (q: FastifyRequest) => q.query as Record<string, string>;

    r.get('/api/me', (q) => me(q.user.id));
    r.patch('/api/me', async (q) => {
      const b = B(q), u = q.user;
      const name = b.name === undefined ? u.name : str(b.name, 'your name', 2, 60), area = b.area === undefined ? u.area : str(b.area, 'your area', 2, 80);
      const known = catalog.areas.find((a) => a.name === area), at = b.lat === undefined ? known ?? { lat: u.lat, lng: u.lng } : point(b.lat, b.lng);
      await db.q('update users set name = $2, area = $3, lat = $4, lng = $5 where id = $1', [u.id, name, area, at.lat, at.lng]);
      if (area !== u.area || b.lat !== undefined) await db.q('update fixers set lat = $2, lng = $3 where user_id = $1', [u.id, at.lat, at.lng]);
      if (u.name && name !== u.name) await recheck(u.id); // clients trust that the name was checked
      return me(u.id);
    });
    const recheck = (id: string) => db.q(`update fixers set status = 'pending', online = false, submitted_at = now() where user_id = $1 and status = 'approved'`, [id]);

    r.post('/api/auth/logout', async (q) => { await db.q('delete from sessions where token_hash = $1', [q.tokenHash]); const t = B(q).pushToken; if (typeof t === 'string') await db.q('delete from push_tokens where token = $1 and user_id = $2', [t, q.user.id]); return { ok: true }; });
    r.delete('/api/me', async (q) => {
      const id = q.user.id;
      const [a] = await db.q(`select (select count(*)::int from jobs where (client_id = $1 or fixer_id = $1) and status in ('booked','on_way','arrived','working','finished')) as jobs, (select count(*)::int from withdrawals where user_id = $1 and status = 'pending') as w, (select coalesce(sum(amount),0)::int from ledger where user_id = $1) as bal`, [id]);
      if (a.jobs) throw new Oops(409, 'Finish or cancel your active jobs first, then delete your account.');
      if (a.w) throw new Oops(409, 'You have a withdrawal on its way. Delete your account once it arrives.');
      if (a.bal > 0 && !B(q).forfeit) throw new Oops(409, 'You still have money in your balance. Withdraw it first.', 'balance');
      await db.tx(async (t) => {
        await t.q(`update jobs set status = 'cancelled', cancelled_by = $1 where client_id = $1 and status = 'open'`, [id]);
        await t.q(`update jobs set address = 'Removed', description = 'Removed', photo_file = null, lat = 0, lng = 0 where client_id = $1`, [id]);
        await t.q(`update messages set body = 'Message deleted' where sender_id = $1`, [id]);
        await t.q(`update offers set status = 'withdrawn' where fixer_id = $1 and status = 'pending'`, [id]);
        await t.q(`update reviews set comment = '' where client_id = $1`, [id]);
        await t.q(`update withdrawals set account_number = 'Removed', account_name = 'Removed' where user_id = $1`, [id]);
        for (const s of ['delete from fixers where user_id = $1', 'delete from files where owner_id = $1', 'delete from sessions where user_id = $1', 'delete from push_tokens where user_id = $1', 'delete from blocks where blocker_id = $1']) await t.q(s, [id]);
        await t.q(`update users set phone = null, name = 'Deleted user', area = '', lat = null, lng = null, is_admin = false, deleted_at = now() where id = $1`, [id]);
      });
      io.in(id).disconnectSockets(true);
      return { ok: true };
    });
    r.post('/api/me/push', async (q) => { const t = str(B(q).token, 'a device token', 10, 520); if (!isPushToken(t)) throw bad('That device token isn’t valid.'); await db.q('insert into push_tokens values ($1,$2) on conflict (token) do update set user_id = excluded.user_id', [t, q.user.id]); return { ok: true }; });

    r.put('/api/me/location', async (q) => {
      const at = point(B(q).lat, B(q).lng);
      await db.q('update fixers set lat = $2, lng = $3 where user_id = $1', [q.user.id, at.lat, at.lng]);
      for (const j of await db.q(`select id, client_id from jobs where fixer_id = $1 and status = 'on_way'`, [q.user.id])) x.emit(j.client_id, 'fixer_at', { id: j.id, ...at });
      return { ok: true };
    });

    r.post('/api/files', tight(30), async (q) => {
      const kind = Qs(q).kind; if (!['id', 'face', 'work', 'job'].includes(kind)) throw bad('That kind of file isn’t accepted.');
      const f = await q.file(); if (!f) throw bad('Pick a photo first.');
      const bytes = await f.toBuffer(), mime = sniff(bytes);
      if (!mime) throw bad('Use a JPG, PNG or WebP photo.');
      const [{ n }] = await db.q(`select count(*)::int as n from files where owner_id = $1 and kind = 'work'`, [q.user.id]);
      if (kind === 'work' && n >= 12) throw bad('You can show up to 12 photos. Remove one first.');
      const [{ id }] = await db.q('insert into files (owner_id, kind, mime, bytes) values ($1,$2,$3,$4) returning id', [q.user.id, kind, mime, bytes]);
      return { id };
    });
    r.delete('/api/files/:id', async (q) => { await db.q(`delete from files where id = $1 and owner_id = $2 and kind = 'work'`, [uuid(P(q).id), q.user.id]); return { ok: true }; });

    // ---------- fixer profile
    r.put('/api/fixer', async (q) => {
      const b = B(q), u = q.user, t = trade(b.trade), fee = money(b.visitFee, 'your visit fee', 500, 100_000), bio = str(b.bio ?? '', 'your bio', 0, 400);
      const services = (Array.isArray(b.services) && b.services.length ? b.services : t.services).slice(0, 10).map((s: any) => ({ name: str(s?.name, 'a service name', 2, 60), price: money(s?.price, 'the service price') }));
      const own = async (id: unknown, kind: string) => { if (!id) return null; const [f] = isUuid(id) ? await db.q('select id from files where id = $1 and owner_id = $2 and kind = $3', [id, u.id, kind]) : []; if (!f) throw bad('Add the photo again.'); return f.id; };
      const face = await own(b.faceId, 'face'), idf = await own(b.idFileId, 'id');
      await db.tx(async (tx) => {
        const [old] = await tx.q('select * from fixers where user_id = $1 for update', [u.id]);
        if (old && old.trade !== t.key) { const [a] = await tx.q(`select 1 from jobs where fixer_id = $1 and status in ('booked','on_way','arrived','working','finished')`, [u.id]); if (a) throw new Oops(409, 'Finish your active jobs before changing your skill.'); }
        await tx.q(`insert into fixers (user_id, trade, bio, visit_fee, face_file, id_file, lat, lng) values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict (user_id) do update set trade = excluded.trade, bio = excluded.bio, visit_fee = excluded.visit_fee, face_file = coalesce(excluded.face_file, fixers.face_file), id_file = coalesce(excluded.id_file, fixers.id_file)`, [u.id, t.key, bio, fee, face, idf, u.lat, u.lng]);
        await tx.q('delete from services where fixer_id = $1', [u.id]);
        for (const [i, s] of services.entries()) await tx.q('insert into services (fixer_id, name, price, pos) values ($1,$2,$3,$4)', [u.id, s.name, s.price, i]);
        if (old?.status === 'approved' && ((face && face !== old.face_file) || (idf && idf !== old.id_file) || old.trade !== t.key)) await tx.q(`update fixers set status = 'pending', online = false, submitted_at = now() where user_id = $1`, [u.id]);
      });
      return me(u.id);
    });
    r.post('/api/fixer/submit', async (q) => {
      const u = q.user; if (!u.name) throw bad('Add your full name first.');
      const [f] = await db.q(`select f.*, (select count(*)::int from files where owner_id = $1 and kind = 'work') as work from fixers f where user_id = $1`, [u.id]);
      if (!f) throw bad('Pick your skill first.');
      if (!f.id_file || !f.face_file || !f.work) throw bad('Add your ID, a photo of you and at least one photo of your work.');
      if (f.status !== 'approved') { await db.q(`update fixers set status = 'pending', reject_reason = null, submitted_at = now() where user_id = $1`, [u.id]); x.after('submitted', u.id); }
      return me(u.id);
    });
    r.post('/api/fixer/online', async (q) => {
      await J.approvedFixer(db, q.user); const b = B(q);
      if (b.lat !== undefined) { const at = point(b.lat, b.lng); await db.q('update fixers set lat = $2, lng = $3 where user_id = $1', [q.user.id, at.lat, at.lng]); }
      await db.q('update fixers set online = $2 where user_id = $1', [q.user.id, b.online === true]);
      return me(q.user.id);
    });

    // ---------- finding fixers
    const card = (f: any) => ({ id: f.user_id, name: f.name, photo: f.face_file, trade: f.trade, visitFee: f.visit_fee, jobsDone: f.jobs_done, rating: f.rating_count ? Math.round((f.rating_sum / f.rating_count) * 10) / 10 : null, ratingCount: f.rating_count, online: f.online, km: f.km == null ? null : Math.round(f.km * 10) / 10 });
    r.get('/api/fixers', async (q) => {
      const s = Qs(q), at = s.lat ? point(Number(s.lat), Number(s.lng)) : { lat: q.user.lat, lng: q.user.lng }, term = (s.q ?? '').trim().toLowerCase().slice(0, 60);
      const byTrade = term ? catalog.trades.filter((t) => (t.name + ' ' + t.short + ' ' + t.plural).toLowerCase().includes(term)).map((t) => t.key) : [];
      const like = '%' + term.replace(/[\\%_]/g, '\\$&') + '%';
      const order = { top: 'rating desc nulls last, km nulls last', low: 'f.visit_fee, km nulls last' }[s.sort] ?? 'f.online desc, km nulls last';
      const rows = await db.q(`select * from (select f.*, u.name, ${km('$1::float8', '$2::float8', 'f.lat', 'f.lng')} as km, f.rating_sum::float / nullif(f.rating_count, 0) as rating from fixers f join users u on u.id = f.user_id
        where f.status = 'approved' and not u.suspended and f.user_id <> $3 and ($4 = '' or f.trade = $4) and ($5 = '' or f.trade = any($6::text[]) or lower(u.name) like $7 or exists (select 1 from services s where s.fixer_id = f.user_id and lower(s.name) like $7)) and ${J.notBlocked('f.user_id', '$3::uuid')}) f
        where km is null or km <= 60 order by ${order} limit 50`, [at.lat, at.lng, q.user.id, s.trade ?? '', term, byTrade, like]);
      return rows.map(card);
    });
    r.get('/api/fixers/:id', async (q) => {
      const id = uuid(P(q).id), u = q.user;
      const [f] = await db.q(`select f.*, u.name, ${km('$2::float8', '$3::float8', 'f.lat', 'f.lng')} as km from fixers f join users u on u.id = f.user_id where f.user_id = $1 and f.status = 'approved' and not u.suspended and ${J.notBlocked('f.user_id', '$4::uuid')}`, [id, u.lat, u.lng, u.id]);
      if (!f) throw missing('This Fixer isn’t available.');
      const [services, work, reviews] = await Promise.all([db.q('select name, price from services where fixer_id = $1 order by pos', [id]), db.q(`select id from files where owner_id = $1 and kind = 'work' order by created_at`, [id]),
        db.q(`select r.stars, r.tags, r.comment, r.created_at as at, split_part(u.name, ' ', 1) as by from reviews r join users u on u.id = r.client_id where r.fixer_id = $1 order by r.created_at desc limit 20`, [id])]);
      return { ...card(f), bio: f.bio, services, work: work.map((w) => w.id), reviews };
    });
    // A client can call any live Fixer. A Fixer can call a client only while they share an active job.
    r.get('/api/users/:id/phone', tight(20, '10 minutes'), async (q) => {
      const id = uuid(P(q).id), u = q.user;
      const [p] = await db.q(`select u.phone, u.name from users u where u.id = $1 and u.deleted_at is null and ${J.notBlocked('u.id', '$2::uuid')} and (exists (select 1 from fixers f where f.user_id = u.id and f.status = 'approved') or exists (select 1 from jobs j where j.client_id = u.id and j.fixer_id = $2 and j.status in ('booked','on_way','arrived','working','finished')))`, [id, u.id]);
      if (!p?.phone) throw missing('You can’t call this person right now.');
      return { phone: p.phone, name: p.name };
    });

    // ---------- jobs
    r.post('/api/jobs', tight(30), async (q) => J.readJob(x, q.user, await J.createJob(x, q.user, B(q))));
    r.get('/api/jobs', async (q) => { await J.expireJobs(x); return J.readJobs(x, q.user, 'j.client_id = $1', []); });
    r.get('/api/jobs/:id', async (q) => { await J.expireJobs(x); return J.readJob(x, q.user, P(q).id); });
    const act = (path: string, f: (q: FastifyRequest, id: string) => Promise<unknown>) => r.post('/api/jobs/:id/' + path, async (q) => { const extra = await f(q, P(q).id); const job = await J.readJob(x, q.user, P(q).id).catch(() => null); return { ...(extra as object ?? {}), job }; });
    act('offer', (q, id) => J.makeOffer(x, q.user, id, B(q).price));
    act('pass', (q, id) => J.pass(x, q.user, id));
    act('open', (q, id) => J.openToAll(x, q.user, id));
    act('leave', (q, id) => J.step(x, q.user, id, 'on_way'));
    act('arrived', (q, id) => J.step(x, q.user, id, 'arrived'));
    act('start', (q, id) => J.step(x, q.user, id, 'working', String(B(q).code ?? '')));
    act('finish', (q, id) => J.step(x, q.user, id, 'finished'));
    act('visit-only', (q, id) => J.visitOnly(x, q.user, id));
    act('cancel', (q, id) => J.cancel(x, q.user, id, B(q).reason));
    act('pay', (q, id) => J.pay(x, q.user, id, B(q).method));
    act('check-payment', async (q, id) => { await J.readJob(x, q.user, id); if (c.paystackKey) await J.checkPayment(x, id); });
    act('confirm-cash', (q, id) => J.confirmCash(x, q.user, id));
    act('rate', (q, id) => J.rate(x, q.user, id, B(q)));
    r.post('/api/offers/:id/accept', async (q) => { await J.answerOffer(x, q.user, P(q).id, true); return { ok: true }; });
    r.post('/api/offers/:id/decline', async (q) => { await J.answerOffer(x, q.user, P(q).id, false); return { ok: true }; });
    r.get('/api/fixer/requests', (q) => J.requests(x, q.user));
    r.get('/api/fixer/jobs', (q) => J.readJobs(x, q.user, 'j.fixer_id = $1', []));

    // ---------- earnings
    r.get('/api/fixer/earnings', async (q) => {
      const id = q.user.id;
      const [[b], days, history, withdrawals] = await Promise.all([
        db.q('select coalesce(sum(amount), 0)::int as balance from ledger where user_id = $1', [id]),
        db.q(`select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(j.price - j.fee), 0)::int as amount, count(j.id)::int as jobs from generate_series((now() at time zone 'Africa/Lagos')::date - 6, (now() at time zone 'Africa/Lagos')::date, interval '1 day') d left join jobs j on j.fixer_id = $1 and j.status = 'paid' and (j.paid_at at time zone 'Africa/Lagos')::date = d::date group by d order by d`, [id]),
        db.q(`select id, description, price, fee, pay_method as method, visit_only as "visitOnly", paid_at as at from jobs where fixer_id = $1 and status = 'paid' order by paid_at desc limit 40`, [id]),
        db.q(`select id, amount, bank, right(account_number, 4) as last4, status, created_at as at from withdrawals where user_id = $1 order by created_at desc limit 20`, [id])]);
      return { balance: b.balance, days, history, withdrawals, feePercent: c.feePercent };
    });
    r.post('/api/fixer/withdrawals', tight(6), async (q) => {
      const b = B(q), id = q.user.id, amount = money(b.amount, 'the amount', 1000), bank = str(b.bank, 'your bank', 2, 60), name = str(b.accountName, 'the account name', 2, 80), num = String(b.accountNumber ?? '').replace(/\s/g, '');
      if (!/^\d{10}$/.test(num)) throw bad('Account numbers have 10 digits.');
      await db.tx(async (t) => {
        await t.q('select id from users where id = $1 for update', [id]); // one withdrawal at a time per person
        const [{ balance }] = await t.q('select coalesce(sum(amount), 0)::int as balance from ledger where user_id = $1', [id]);
        if (balance < amount) throw bad('That’s more than your balance.');
        await t.q('insert into withdrawals (user_id, amount, bank, account_number, account_name) values ($1,$2,$3,$4,$5)', [id, amount, bank, num, name]);
        await t.q(`insert into ledger (user_id, kind, amount) values ($1, 'withdrawal', $2)`, [id, -amount]);
      });
      return { ok: true };
    });

    // ---------- chat
    r.get('/api/threads', async (q) => (await db.q(`select t.id, t.last_at as at, t.client_id = $1 as mine, o.id as other_id, o.name, f.face_file as photo, f.trade, (select body from messages m where m.thread_id = t.id order by created_at desc limit 1) as last,
      (select count(*)::int from messages m where m.thread_id = t.id and m.sender_id <> $1 and m.read_at is null) as unread from threads t join users o on o.id = case when t.client_id = $1 then t.fixer_id else t.client_id end left join fixers f on f.user_id = t.fixer_id and t.client_id = $1
      where (t.client_id = $1 or t.fixer_id = $1) and exists (select 1 from messages m where m.thread_id = t.id) and ${J.notBlocked('t.client_id', 't.fixer_id')} order by t.last_at desc limit 60`, [q.user.id])).map((t) => ({ id: t.id, at: t.at, role: t.mine ? 'client' : 'fixer', last: t.last, unread: t.unread, other: { id: t.other_id, name: t.name, photo: t.photo, trade: t.trade } })));
    r.post('/api/threads', async (q) => {
      const other = uuid(B(q).userId), u = q.user; if (other === u.id) throw bad('That’s you.');
      const [ok] = await db.q(`select ${J.notBlocked('$1::uuid', '$2::uuid')} as ok`, [u.id, other]); if (!ok.ok) throw missing('You can’t message this person.');
      const asFixer = B(q).as === 'fixer';
      if (asFixer) { const [r] = await db.q(`select 1 from jobs j where j.client_id = $1 and (j.fixer_id = $2 or j.direct_fixer = $2 or exists (select 1 from offers o where o.job_id = j.id and o.fixer_id = $2)) union select 1 from threads where client_id = $1 and fixer_id = $2`, [other, u.id]); if (!r) throw missing('You can message a client once you’ve sent them a price.'); }
      else { const [r] = await db.q(`select 1 from fixers f join users u on u.id = f.user_id where f.user_id = $1 and f.status = 'approved' and not u.suspended`, [other]); if (!r) throw missing('This Fixer isn’t available.'); }
      const [t] = await db.q('insert into threads (client_id, fixer_id) values ($1,$2) on conflict (client_id, fixer_id) do update set client_id = excluded.client_id returning id', asFixer ? [other, u.id] : [u.id, other]);
      return { id: t.id };
    });
    const thread = async (id: string, u: J.User) => { const [t] = await db.q('select * from threads where id = $1 and (client_id = $2 or fixer_id = $2)', [uuid(id), u.id]); if (!t) throw missing('We couldn’t find that chat.'); return { ...t, other: t.client_id === u.id ? t.fixer_id : t.client_id } as any; };
    r.get('/api/threads/:id', async (q) => {
      const t = await thread(P(q).id, q.user);
      await db.q('update messages set read_at = now() where thread_id = $1 and sender_id <> $2 and read_at is null', [t.id, q.user.id]);
      const [o] = await db.q('select u.id, u.name, f.face_file as photo from users u left join fixers f on f.user_id = u.id and $2 where u.id = $1', [t.other, t.client_id === q.user.id]);
      const rows = await db.q('select id, sender_id, body, created_at as at from messages where thread_id = $1 order by created_at desc limit 200', [t.id]);
      return { id: t.id, role: t.client_id === q.user.id ? 'client' : 'fixer', other: o, messages: rows.reverse().map((m) => ({ id: m.id, me: m.sender_id === q.user.id, text: m.body, at: m.at })) };
    });
    r.post('/api/threads/:id/messages', tight(60), async (q) => {
      const t = await thread(P(q).id, q.user), body = str(B(q).text, 'a message', 1, 2000);
      const [ok] = await db.q(`select ${J.notBlocked('$1::uuid', '$2::uuid')} as ok`, [q.user.id, t.other]); if (!ok.ok) throw new Oops(403, 'You can’t message this person.');
      const [m] = await db.q('insert into messages (thread_id, sender_id, body) values ($1,$2,$3) returning id, created_at as at', [t.id, q.user.id, body]);
      await db.q('update threads set last_at = now() where id = $1', [t.id]);
      x.emit(t.other, 'message', { thread: t.id, id: m.id, me: false, text: body, at: m.at });
      void notify(x, t.other, first(q.user.name), body.slice(0, 140), { screen: 'chat', id: t.id });
      return { id: m.id, me: true, text: body, at: m.at };
    });

    // ---------- safety
    r.post('/api/reports', tight(10), async (q) => {
      const b = B(q), id = uuid(b.userId); const [u] = await db.q('select id from users where id = $1', [id]); if (!u || id === q.user.id) throw missing();
      const job = isUuid(b.jobId) ? (await db.q('select id from jobs where id = $1 and (client_id = $2 or fixer_id = $2)', [b.jobId, q.user.id]))[0]?.id ?? null : null;
      await db.q('insert into reports (reporter_id, user_id, job_id, reason) values ($1,$2,$3,$4)', [q.user.id, id, job, str(b.reason, 'what happened', 5, 1000)]);
      return { ok: true };
    });
    r.get('/api/blocks', (q) => db.q('select u.id, u.name from blocks b join users u on u.id = b.blocked_id where b.blocker_id = $1 order by u.name', [q.user.id]));
    r.post('/api/blocks', async (q) => { const id = uuid(B(q).userId); if (id === q.user.id) throw bad('That’s you.'); const [u] = await db.q('select id from users where id = $1', [id]); if (!u) throw missing(); await db.q('insert into blocks values ($1,$2) on conflict do nothing', [q.user.id, id]); return { ok: true }; });
    r.delete('/api/blocks/:id', async (q) => { await db.q('delete from blocks where blocker_id = $1 and blocked_id = $2', [q.user.id, uuid(P(q).id)]); return { ok: true }; });

    await r.register(adminRoutes(x, io));
  });

  // ---------- website, and the app in a browser if it has been built
  const webapp = c.appDir;
  const hasApp = fs.existsSync(webapp + '/index.html');
  if (hasApp) await app.register(statics, { root: fs.realpathSync(webapp), prefix: '/app/', decorateReply: false });
  if (fs.existsSync(c.webDir)) await app.register(statics, { root: fs.realpathSync(c.webDir), prefix: '/', extensions: ['html'] });
  app.setNotFoundHandler((req, rep) => {
    if (req.url.startsWith('/api')) return rep.status(404).send({ error: 'Not found' });
    if (hasApp && /^\/app(\/|\?|$)/.test(req.url) && !/\.\w+(\?|$)/.test(req.url)) return rep.type('text/html').send(fs.createReadStream(webapp + '/index.html'));
    if (fs.existsSync(c.webDir + '/404.html')) return rep.status(404).type('text/html').send(fs.createReadStream(c.webDir + '/404.html'));
    return rep.status(404).type('text/plain').send('Not found');
  });
  const sweep = setInterval(() => void J.expireJobs(x).catch((e) => app.log.error(e)), 60_000); sweep.unref();
  app.addHook('preClose', async () => { clearInterval(sweep); io.disconnectSockets(true); });
  return { app, x, io };
}

function sniff(b: Buffer): string | null {
  if (b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}
const page = (title: string, body: string) => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${title}</title><style>body{font:18px/1.5 system-ui,sans-serif;background:#3A1236;color:#fff;min-height:90vh;display:grid;place-content:center;text-align:center;padding:24px}h1{font-size:34px;margin:0 0 8px}button{font:700 18px system-ui;background:#FF6B2C;color:#1E1420;border:0;border-radius:16px;padding:16px 28px;margin-top:24px;cursor:pointer}</style><main><h1>${title}</h1><div>${body}</div></main></html>`;
