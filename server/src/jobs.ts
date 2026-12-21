import { km, type Q, type Row } from './db.ts';
import { notify, paystack, type Ctx } from './services.ts';
import { Oops, bad, digits, first, isUuid, missing, money, naira, point, shortName, str, timing, trade, catalog } from './util.ts';
import crypto from 'node:crypto';

export const RADIUS_KM = 25;
export type User = { id: string; phone: string; name: string; area: string; lat: number | null; lng: number | null; is_admin: boolean; suspended: boolean; demo: boolean };
const ACTIVE = ['booked', 'on_way', 'arrived', 'working', 'finished'];
const label = (k: string) => catalog.trades.find((t) => t.key === k)?.name ?? k;
export const notBlocked = (a: string, b: string) => `not exists (select 1 from blocks b where (b.blocker_id = ${a} and b.blocked_id = ${b}) or (b.blocker_id = ${b} and b.blocked_id = ${a}))`;

async function lockJob(t: Q, id: string): Promise<Row> {
  if (!isUuid(id)) throw missing('We couldn’t find that job.');
  const [j] = await t.q('select * from jobs where id = $1 for update', [id]);
  if (!j) throw missing('We couldn’t find that job.');
  return j;
}
const mustBe = (j: Row, who: 'client_id' | 'fixer_id', u: User) => { if (j[who] !== u.id) throw missing('We couldn’t find that job.'); };
const inState = (j: Row, ...s: string[]) => { if (!s.includes(j.status)) throw new Oops(409, 'This job has moved on. Pull down to refresh.', 'stale'); };
const ping = (x: Ctx, id: string, ...users: (string | null)[]) => { for (const u of new Set(users)) if (u) x.emit(u, 'job', { id }); };

export async function approvedFixer(q: Q, u: User) {
  const [f] = await q.q('select * from fixers where user_id = $1', [u.id]);
  if (f?.status !== 'approved') throw new Oops(403, 'Your Fixer profile isn’t live yet.');
  return f;
}

export async function expireJobs(x: Ctx) {
  const rows = await x.db.q(`update jobs set status = 'expired' where status = 'open' and expires_at < now() returning id, client_id`);
  for (const r of rows) ping(x, r.id, r.client_id);
}

export async function createJob(x: Ctx, u: User, b: any): Promise<string> {
  if (!u.name) throw bad('Add your name first.');
  const t = trade(b?.trade), when = timing(b.when), at = point(b.lat, b.lng);
  const description = str(b.description, 'what the job is', 5, 600), address = str(b.address, 'the address', 4, 200), area = str(b.area, 'your area', 2, 80), price = money(b.price, 'your price');
  let direct: string | null = null;
  if (b.fixerId) {
    if (b.fixerId === u.id) throw bad('You can’t book yourself.');
    const [f] = isUuid(b.fixerId) ? await x.db.q(`select f.user_id, f.trade from fixers f join users u on u.id = f.user_id where f.user_id = $1 and f.status = 'approved' and not u.suspended and ${notBlocked('f.user_id', '$2')}`, [b.fixerId, u.id]) : [];
    if (!f) throw bad('This Fixer isn’t taking jobs right now.');
    if (f.trade !== t.key) throw bad('This Fixer does a different kind of work.');
    direct = f.user_id;
  }
  let photo: string | null = null;
  if (b.photoId) { const [f] = isUuid(b.photoId) ? await x.db.q(`select id from files where id = $1 and owner_id = $2 and kind = 'job'`, [b.photoId, u.id]) : []; if (!f) throw bad('Add the photo again.'); photo = f.id; }
  const [{ n }] = await x.db.q<{ n: number }>(`select count(*)::int as n from jobs where client_id = $1 and status = 'open' and expires_at > now()`, [u.id]);
  if (n >= 5) throw new Oops(429, 'You already have 5 open jobs. Cancel one before posting another.');
  const [j] = await x.db.q(`insert into jobs (client_id, trade, description, photo_file, price, timing, scheduled_date, expires_at, area, address, lat, lng, direct_fixer, start_code)
    values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) returning id`,
    [u.id, t.key, description, photo, price, b.when, when.date, when.expires, area, address, at.lat, at.lng, direct, digits(4)]);
  await announce(x, j.id);
  x.after('job', j.id);
  return j.id;
}

/** Tell the right Fixers about an open job. */
async function announce(x: Ctx, id: string) {
  const [j] = await x.db.q('select j.*, u.name from jobs j join users u on u.id = j.client_id where j.id = $1', [id]);
  if (j.direct_fixer) {
    x.emit(j.direct_fixer, 'requests', { id });
    void notify(x, j.direct_fixer, `${first(j.name)} wants to book you`, `${j.description.slice(0, 90)} · ${naira(j.price)}`, { screen: 'request', id });
    return;
  }
  const near = await x.db.q(`select f.user_id from fixers f join users u on u.id = f.user_id where f.trade = $1 and f.status = 'approved' and f.online and not u.suspended and f.user_id <> $2
    and f.lat is not null and ${km('f.lat', 'f.lng', '$3::float8', '$4::float8')} <= ${RADIUS_KM} and ${notBlocked('f.user_id', '$2')}
    order by ${km('f.lat', 'f.lng', '$3::float8', '$4::float8')} limit 60`, [j.trade, j.client_id, j.lat, j.lng]);
  for (const f of near) { x.emit(f.user_id, 'requests', { id }); void notify(x, f.user_id, `New job: ${label(j.trade)}`, `${j.description.slice(0, 90)} · ${naira(j.price)}`, { screen: 'request', id }); }
}

/** A direct booking that wasn't taken can be offered to everyone nearby. */
export async function openToAll(x: Ctx, u: User, id: string) {
  await x.db.tx(async (t) => { const j = await lockJob(t, id); mustBe(j, 'client_id', u); inState(j, 'open'); await t.q('update jobs set direct_fixer = null where id = $1', [id]); });
  await announce(x, id); ping(x, id, u.id); x.after('job', id);
}

export async function makeOffer(x: Ctx, u: User, jobId: string, price: unknown): Promise<{ accepted: boolean }> {
  const amount = money(price, 'your price');
  const r = await x.db.tx(async (t) => {
    const f = await approvedFixer(t, u), j = await lockJob(t, jobId);
    if (j.client_id === u.id) throw bad('This is your own job.');
    if (j.trade !== f.trade || (j.direct_fixer && j.direct_fixer !== u.id)) throw missing('We couldn’t find that job.');
    if (j.status !== 'open' || new Date(j.expires_at) < new Date()) throw new Oops(409, 'This job has already gone.', 'stale');
    const [ok] = await t.q(`select ${notBlocked('$1::uuid', '$2::uuid')} as ok`, [u.id, j.client_id]);
    if (!ok.ok) throw missing('We couldn’t find that job.');
    const [o] = await t.q(`insert into offers (job_id, fixer_id, price) values ($1,$2,$3) on conflict (job_id, fixer_id) do update set price = excluded.price, status = 'pending', created_at = now()
      where offers.status <> 'declined' returning id`, [jobId, u.id, amount]);
    if (!o) throw new Oops(409, 'The client turned down your offer for this job.');
    const now = j.direct_fixer === u.id && amount === j.price; // they were asked by name and said yes
    if (now) await take(t, j, o.id, u.id, amount);
    return { j, o, now };
  });
  ping(x, jobId, r.j.client_id, u.id);
  void notify(x, r.j.client_id, r.now ? `${first(u.name)} accepted your job` : `${first(u.name)} sent you a price`, r.now ? 'Open the app to see when they arrive.' : `${naira(amount)} for “${r.j.description.slice(0, 60)}”`, { screen: 'job', id: jobId });
  x.after(r.now ? 'accepted' : 'offer', r.now ? jobId : r.o.id);
  return { accepted: r.now };
}

async function take(t: Q, j: Row, offerId: string, fixerId: string, price: number) {
  await t.q(`update offers set status = case when id = $2 then 'accepted' else 'declined' end where job_id = $1 and (status = 'pending' or id = $2)`, [j.id, offerId]);
  await t.q(`update jobs set status = $2, fixer_id = $3, price = $4, accepted_at = now() where id = $1`, [j.id, j.timing === 'now' ? 'on_way' : 'booked', fixerId, price]);
}

export async function answerOffer(x: Ctx, u: User, offerId: string, yes: boolean) {
  if (!isUuid(offerId)) throw missing();
  const [pre] = await x.db.q('select job_id from offers where id = $1', [offerId]);
  if (!pre) throw missing('That offer is gone.');
  const { j, o, others } = await x.db.tx(async (t) => {
    const j = await lockJob(t, pre.job_id); mustBe(j, 'client_id', u); inState(j, 'open');
    const [o] = await t.q('select * from offers where id = $1', [offerId]);
    if (o.status !== 'pending') throw new Oops(409, 'That offer is no longer available.', 'stale');
    if (!yes) { await t.q(`update offers set status = 'declined' where id = $1`, [offerId]); return { j, o, others: [] as Row[] }; }
    const [f] = await t.q(`select 1 from fixers f join users u on u.id = f.user_id where f.user_id = $1 and f.status = 'approved' and not u.suspended`, [o.fixer_id]);
    if (!f) throw new Oops(409, 'This Fixer isn’t available any more.', 'stale');
    const others = await t.q(`select fixer_id from offers where job_id = $1 and status = 'pending' and id <> $2`, [j.id, offerId]);
    await take(t, j, offerId, o.fixer_id, o.price);
    return { j, o, others };
  });
  ping(x, j.id, u.id, o.fixer_id, ...others.map((r) => r.fixer_id));
  if (yes) { void notify(x, o.fixer_id, `${first(u.name)} accepted your offer`, `${naira(o.price)} · ${j.area}`, { screen: 'fixjob', id: j.id }); x.after('accepted', j.id); }
}

export async function pass(x: Ctx, u: User, id: string) {
  const j = await x.db.tx(async (t) => {
    await approvedFixer(t, u); const j = await lockJob(t, id); inState(j, 'open');
    if (j.direct_fixer && j.direct_fixer !== u.id) throw missing();
    await t.q('insert into passes values ($1,$2) on conflict do nothing', [id, u.id]);
    await t.q(`update offers set status = 'withdrawn' where job_id = $1 and fixer_id = $2 and status = 'pending'`, [id, u.id]);
    return j;
  });
  ping(x, id, j.client_id);
  if (j.direct_fixer) void notify(x, j.client_id, `${first(u.name)} can’t take this job`, 'You can ask other Fixers nearby instead.', { screen: 'job', id });
}

export async function step(x: Ctx, u: User, id: string, to: 'on_way' | 'arrived' | 'working' | 'finished', code?: unknown) {
  const from = { on_way: 'booked', arrived: 'on_way', working: 'arrived', finished: 'working' }[to];
  const r = await x.db.tx(async (t) => {
    const j = await lockJob(t, id); mustBe(j, 'fixer_id', u); inState(j, from);
    if (to === 'working' && code !== j.start_code) {
      const fresh = j.code_tries + 1 >= 6; // too many guesses: the client gets a new code
      await t.q('update jobs set code_tries = $2, start_code = $3 where id = $1', [id, fresh ? 0 : j.code_tries + 1, fresh ? digits(4) : j.start_code]);
      return { j, wrong: fresh ? 'Too many tries. We’ve given the client a new code, ask them for it.' : 'That code isn’t right. Ask the client to read it out again.' };
    }
    await t.q(`update jobs set status = $2 ${to === 'finished' ? ', finished_at = now()' : ''} where id = $1`, [id, to]);
    return { j, wrong: '' };
  });
  ping(x, id, r.j.client_id, u.id);
  if (r.wrong) throw new Oops(400, r.wrong, 'code');
  const me = first(u.name);
  const say = { on_way: [`${me} is on the way`, 'Open the app to follow them.'], arrived: [`${me} is at your door`, 'Check the face and name, then share your start code.'], working: [`${me} has started`, 'You can call or message any time.'], finished: ['Job finished', `Pay ${me} ${naira(r.j.price)} to close the job.`] }[to];
  void notify(x, r.j.client_id, say[0], say[1], { screen: 'job', id });
  if (to !== 'on_way') x.after(to, id);
}

/** The Fixer came, but the client isn't going ahead: only the visit fee is due. */
export async function visitOnly(x: Ctx, u: User, id: string) {
  const j = await x.db.tx(async (t) => {
    const j = await lockJob(t, id); mustBe(j, 'client_id', u); inState(j, 'arrived');
    await t.q(`update jobs set status = 'finished', finished_at = now(), visit_only = true, price = least(price, (select visit_fee from fixers where user_id = $2)) where id = $1`, [id, j.fixer_id]);
    return j;
  });
  ping(x, id, u.id, j.fixer_id);
  void notify(x, j.fixer_id, 'Visit only', `${first(u.name)} isn’t going ahead. They’ll pay your visit fee.`, { screen: 'fixjob', id });
}

export async function cancel(x: Ctx, u: User, id: string, reason: unknown) {
  const why = typeof reason === 'string' ? reason.trim().slice(0, 200) : '';
  const j = await x.db.tx(async (t) => {
    const j = await lockJob(t, id);
    const mine = j.client_id === u.id, theirs = j.fixer_id === u.id;
    if (!mine && !theirs && !u.is_admin) throw missing('We couldn’t find that job.');
    if (u.is_admin && !mine && !theirs) inState(j, 'open', ...ACTIVE); else if (['working', 'finished'].includes(j.status)) throw new Oops(409, 'Work has started, so this job can’t be cancelled here. Use “Report a problem” and we’ll help.');
    else inState(j, 'open', 'booked', 'on_way', 'arrived');
    await t.q(`update jobs set status = 'cancelled', cancelled_by = $2, cancel_reason = $3 where id = $1`, [id, u.id, why]);
    await t.q(`update offers set status = 'declined' where job_id = $1 and status = 'pending'`, [id]);
    return j;
  });
  const bidders = await x.db.q('select fixer_id from offers where job_id = $1', [id]);
  ping(x, id, j.client_id, j.fixer_id, j.direct_fixer, ...bidders.map((b) => b.fixer_id));
  for (const o of [j.client_id, j.fixer_id]) if (o && o !== u.id) void notify(x, o, 'Job cancelled', `${u.is_admin && o !== u.id && u.id !== j.client_id && u.id !== j.fixer_id ? 'Hoofix' : first(u.name)} cancelled “${j.description.slice(0, 60)}”.`, { screen: o === j.client_id ? 'job' : 'fixjob', id });
}

// ---------- money

async function markPaid(t: Q, x: Ctx, j: Row, method: 'card' | 'transfer' | 'cash') {
  const fee = Math.round((j.price * x.c.feePercent) / 100);
  await t.q(`update jobs set status = 'paid', paid_at = now(), pay_method = $2, fee = $3 where id = $1`, [j.id, method, fee]);
  // Paid online, Hoofix holds the money and owes the Fixer. Paid in cash, the Fixer already has it and owes only the fee.
  if (method !== 'cash') await t.q(`insert into ledger (user_id, job_id, kind, amount) values ($1,$2,'earning',$3)`, [j.fixer_id, j.id, j.price]);
  if (fee) await t.q(`insert into ledger (user_id, job_id, kind, amount) values ($1,$2,'fee',$3)`, [j.fixer_id, j.id, -fee]);
  if (!j.visit_only) await t.q('update fixers set jobs_done = jobs_done + 1 where user_id = $1', [j.fixer_id]);
}
const paidNews = (x: Ctx, j: Row) => { ping(x, j.id, j.client_id, j.fixer_id); void notify(x, j.fixer_id, 'You’ve been paid', `${naira(j.price)} for “${j.description.slice(0, 60)}”`, { screen: 'fixjob', id: j.id }); };

export async function pay(x: Ctx, u: User, id: string, method: unknown): Promise<{ url?: string }> {
  const online = !!x.c.paystackKey || x.c.demo;
  if (method !== 'cash' && !(online && (method === 'card' || method === 'transfer'))) throw bad('Pick how you want to pay.');
  const j = await x.db.tx(async (t) => {
    const j = await lockJob(t, id); mustBe(j, 'client_id', u); inState(j, 'finished');
    await t.q('update jobs set pay_method = $2 where id = $1', [id, method]);
    return j;
  });
  if (method === 'cash') {
    ping(x, id, u.id, j.fixer_id);
    void notify(x, j.fixer_id, `${first(u.name)} is paying in cash`, `Confirm once you have ${naira(j.price)} in hand.`, { screen: 'fixjob', id });
    x.after('cash', id);
    return {};
  }
  // Reuse an unfinished attempt so a double tap can't open two charges.
  const [old] = await x.db.q(`select url from payments where job_id = $1 and method = $2 and amount = $3 and status = 'pending' and url is not null and created_at > now() - interval '20 minutes' order by created_at desc limit 1`, [id, method, j.price]);
  if (old) return { url: old.url };
  const reference = 'hfx_' + crypto.randomBytes(12).toString('hex');
  let url = `${x.c.publicUrl}/api/demo-pay/${reference}`;
  await x.db.q('insert into payments (reference, job_id, amount, provider, method) values ($1,$2,$3,$4,$5)', [reference, id, j.price, x.c.paystackKey ? 'paystack' : 'demo', method]);
  if (x.c.paystackKey) {
    const d = await paystack(x, '/transaction/initialize', {
      amount: j.price * 100, currency: 'NGN', reference, email: `client-${u.id.slice(0, 13)}@${new URL(x.c.publicUrl).hostname.replace(/^localhost$/, 'example.com')}`,
      channels: method === 'card' ? ['card'] : ['bank_transfer', 'bank'], callback_url: `${x.c.publicUrl}/api/payments/return`, metadata: { job_id: id },
    });
    url = d.authorization_url;
  }
  await x.db.q('update payments set url = $2 where reference = $1', [reference, url]);
  return { url };
}

/** Called by the payment provider's webhook and by our own check. Safe to call many times for one payment. */
export async function settle(x: Ctx, reference: string, paidKobo: number): Promise<string> {
  const r = await x.db.tx(async (t) => {
    const [p] = await t.q('select * from payments where reference = $1 for update', [reference]);
    if (!p) return { state: 'unknown' };
    if (p.status !== 'pending') return { state: p.status };
    const j = await lockJob(t, p.job_id);
    const good = j.status === 'finished' && paidKobo >= j.price * 100;
    await t.q('update payments set status = $2, settled_at = now() where reference = $1', [reference, good ? 'success' : 'refund_needed']);
    if (good) await markPaid(t, x, j, p.method);
    return { state: good ? 'success' : 'refund_needed', j: good ? j : undefined };
  });
  if (r.j) paidNews(x, r.j);
  if (r.state === 'refund_needed') x.log.error({ reference }, 'payment needs a refund, see admin');
  return r.state;
}

/** Ask Paystack directly, for when the client is back before the webhook. */
export async function checkPayment(x: Ctx, jobId: string) {
  const rows = await x.db.q(`select reference from payments where job_id = $1 and status = 'pending' and provider = 'paystack' and created_at > now() - interval '1 day'`, [jobId]);
  for (const p of rows) { const d = await paystack(x, '/transaction/verify/' + encodeURIComponent(p.reference)).catch(() => null); if (d?.status === 'success' && d.currency === 'NGN') await settle(x, p.reference, d.amount); }
}

export async function confirmCash(x: Ctx, u: User, id: string) {
  const j = await x.db.tx(async (t) => {
    const j = await lockJob(t, id); mustBe(j, 'fixer_id', u); inState(j, 'finished');
    if (j.pay_method !== 'cash') throw new Oops(409, 'The client hasn’t chosen cash. Ask them to pick how they’re paying in the app.');
    await markPaid(t, x, j, 'cash'); return j;
  });
  ping(x, id, j.client_id, u.id);
  void notify(x, j.client_id, 'Payment confirmed', `${first(u.name)} has your cash. How did it go?`, { screen: 'job', id });
}

const TAGS = ['On time', 'Neat work', 'Fair price', 'Friendly'];
export async function rate(x: Ctx, u: User, id: string, b: any) {
  const stars = b?.stars; if (!Number.isInteger(stars) || stars < 1 || stars > 5) throw bad('Pick 1 to 5 stars.');
  const tags = Array.isArray(b.tags) ? TAGS.filter((t) => b.tags.includes(t)) : [], comment = str(b.comment ?? '', 'your comment', 0, 500);
  const j = await x.db.tx(async (t) => {
    const j = await lockJob(t, id); mustBe(j, 'client_id', u); inState(j, 'paid');
    const [r] = await t.q('insert into reviews (job_id, client_id, fixer_id, stars, tags, comment) values ($1,$2,$3,$4,$5,$6) on conflict do nothing returning job_id', [id, u.id, j.fixer_id, stars, tags, comment]);
    if (!r) throw new Oops(409, 'You’ve already rated this job.');
    await t.q('update fixers set rating_sum = rating_sum + $2, rating_count = rating_count + 1 where user_id = $1', [j.fixer_id, stars]);
    return j;
  });
  ping(x, id, u.id, j.fixer_id);
}

// ---------- reading

const fixerCard = `json_build_object('id', fu.id, 'name', fu.name, 'photo', ff.face_file, 'trade', ff.trade, 'visitFee', ff.visit_fee, 'jobsDone', ff.jobs_done, 'rating', case when ff.rating_count > 0 then round(ff.rating_sum::numeric / ff.rating_count, 1)::float end, 'ratingCount', ff.rating_count)`;

/** What one person may see of a job. Address and code only go to the people who need them. */
export async function readJobs(x: Ctx, u: User, where: string, params: unknown[], tail = 'order by j.created_at desc limit 60'): Promise<any[]> {
  const rows = await x.db.q(`select j.*, to_char(j.scheduled_date, 'YYYY-MM-DD') as day, cu.name as client_name, case when j.fixer_id is not null then ${fixerCard} end as fixer,
      du.name as direct_name, ff.lat as flat, ff.lng as flng, r.stars, r.tags, r.comment,
      (select count(*)::int from offers o where o.job_id = j.id and o.status = 'pending') as offer_count,
      exists (select 1 from passes p where p.job_id = j.id and p.fixer_id = j.direct_fixer) as direct_no,
      (select json_build_object('price', o.price, 'status', o.status) from offers o where o.job_id = j.id and o.fixer_id = $1) as my_offer,
      ${km('j.lat', 'j.lng', 'mf.lat', 'mf.lng')} as my_km
    from jobs j join users cu on cu.id = j.client_id left join users fu on fu.id = j.fixer_id left join fixers ff on ff.user_id = j.fixer_id left join users du on du.id = j.direct_fixer
    left join reviews r on r.job_id = j.id left join fixers mf on mf.user_id = $1 where ${where} ${tail}`, [u.id, ...params]);
  return rows.map((j) => {
    const client = j.client_id === u.id, mine = j.fixer_id === u.id, live = ACTIVE.includes(j.status);
    return {
      id: j.id, role: client ? 'client' : 'fixer', status: j.status, trade: j.trade, description: j.description, photo: j.photo_file, price: j.price, when: j.timing, day: j.day, area: j.area,
      createdAt: j.created_at, expiresAt: j.expires_at, paidAt: j.paid_at, payMethod: j.pay_method, visitOnly: j.visit_only, cancelReason: j.cancel_reason, cancelledByMe: j.cancelled_by === u.id,
      client: { id: j.client_id, name: client || mine ? j.client_name : shortName(j.client_name) }, fixer: j.fixer,
      km: j.my_km == null ? null : Math.round(j.my_km * 10) / 10,
      ...(client ? { code: ['booked', 'on_way', 'arrived'].includes(j.status) ? j.start_code : undefined, offerCount: j.offer_count, direct: j.direct_fixer ? { id: j.direct_fixer, name: j.direct_name, declined: j.direct_no } : null, review: j.stars ? { stars: j.stars, tags: j.tags, comment: j.comment } : null } : { direct: j.direct_fixer === u.id ? { id: u.id, name: '', declined: false } : null, myOffer: j.my_offer }),
      ...(client || (mine && live) ? { address: j.address, lat: j.lat, lng: j.lng } : {}),
      ...((client && ['on_way', 'arrived'].includes(j.status)) || mine ? { fixerAt: j.flat == null ? null : { lat: j.flat, lng: j.flng } } : {}),
      ...(mine ? { fee: j.status === 'paid' ? j.fee : Math.round((j.price * x.c.feePercent) / 100), stars: j.stars } : {}),
    };
  });
}

export async function readJob(x: Ctx, u: User, id: string) {
  if (!isUuid(id)) throw missing('We couldn’t find that job.');
  const [f] = await x.db.q(`select trade from fixers where user_id = $1 and status = 'approved'`, [u.id]);
  const [job] = await readJobs(x, u, `j.id = $2 and (j.client_id = $1 or j.fixer_id = $1 or j.direct_fixer = $1 or exists (select 1 from offers o where o.job_id = j.id and o.fixer_id = $1)
    or (j.trade = $3 and j.direct_fixer is null and j.status = 'open' and ${notBlocked('j.client_id', '$1::uuid')}))`, [id, f?.trade ?? '']);
  if (!job) throw missing('We couldn’t find that job.');
  if (job.role === 'client' && job.status === 'open') job.offers = (await x.db.q(`select o.id, o.price, ${fixerCard} as fixer, ${km('ff.lat', 'ff.lng', 'j.lat', 'j.lng')} as km
    from offers o join jobs j on j.id = o.job_id join users fu on fu.id = o.fixer_id join fixers ff on ff.user_id = o.fixer_id where o.job_id = $1 and o.status = 'pending' and not fu.suspended order by o.created_at`, [id]))
    .map((o) => ({ ...o, km: o.km == null ? null : Math.round(o.km * 10) / 10 }));
  return job;
}

export async function requests(x: Ctx, u: User) {
  const f = await approvedFixer(x.db, u);
  await expireJobs(x);
  return readJobs(x, u, `j.status = 'open' and j.client_id <> $1 and j.trade = $2 and not exists (select 1 from passes p where p.job_id = j.id and p.fixer_id = $1)
    and not exists (select 1 from offers o where o.job_id = j.id and o.fixer_id = $1 and o.status = 'declined') and not cu.suspended and ${notBlocked('j.client_id', '$1::uuid')}
    and (j.direct_fixer = $1 or (j.direct_fixer is null and $3 and mf.lat is not null and ${km('j.lat', 'j.lng', 'mf.lat', 'mf.lng')} <= ${RADIUS_KM}))`, [f.trade, f.online],
    `order by (j.direct_fixer is not null) desc, my_km nulls last limit 50`);
}
