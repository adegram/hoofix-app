import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Server } from 'socket.io';
import { notify, type Ctx } from './services.ts';
import { Oops, missing, naira, str, uuid } from './util.ts';
import * as J from './jobs.ts';

export async function approve(x: Ctx, id: string) {
  const [f] = await x.db.q(`update fixers set status = 'approved', approved_at = now(), reject_reason = null where user_id = $1 and status in ('pending','rejected') returning user_id`, [id]);
  if (!f) throw missing('That profile isn’t waiting for a check.');
  x.emit(id, 'profile', {}); void notify(x, id, 'Your profile is live', 'Go online to see jobs near you.', { screen: 'fixer' });
}

export const adminRoutes = (x: Ctx, io: Server) => async (r: FastifyInstance) => {
  const { db } = x, P = (q: FastifyRequest) => q.params as Record<string, string>, B = (q: FastifyRequest) => (q.body ?? {}) as any;
  r.addHook('preHandler', async (q) => { if (!q.user.is_admin) throw new Oops(403, 'This area is for the Hoofix team.'); });

  r.get('/api/admin/stats', async () => (await db.q(`select
    (select count(*)::int from users where deleted_at is null) as users, (select count(*)::int from fixers where status = 'approved') as fixers, (select count(*)::int from fixers where status = 'pending') as pending,
    (select count(*)::int from fixers where online) as online, (select count(*)::int from jobs) as jobs, (select count(*)::int from jobs where status = 'paid') as paid,
    (select coalesce(sum(price),0)::int from jobs where status = 'paid') as value, (select coalesce(sum(fee),0)::int from jobs where status = 'paid') as fees,
    (select count(*)::int from withdrawals where status = 'pending') as withdrawals, (select count(*)::int from reports where status = 'open') as reports, (select count(*)::int from payments where status = 'refund_needed') as refunds`))[0]);
  r.get('/api/admin/fixers', (q) => db.q(`select f.user_id as id, u.name, u.phone, u.area, u.suspended, f.trade, f.bio, f.visit_fee as "visitFee", f.status, f.reject_reason as "rejectReason", f.face_file as face, f.id_file as "idFile", f.submitted_at as at, f.jobs_done as jobs,
    array(select id::text from files where owner_id = f.user_id and kind = 'work' order by created_at) as work from fixers f join users u on u.id = f.user_id where f.status = $1 order by f.submitted_at nulls last limit 200`, [(q.query as any).status ?? 'pending']));
  r.post('/api/admin/fixers/:id/approve', async (q) => { await approve(x, uuid(P(q).id)); return { ok: true }; });
  r.post('/api/admin/fixers/:id/reject', async (q) => {
    const id = uuid(P(q).id), why = str(B(q).reason, 'a reason', 5, 300);
    const [f] = await db.q(`update fixers set status = 'rejected', reject_reason = $2, online = false where user_id = $1 and status in ('pending','approved') returning user_id`, [id, why]); if (!f) throw missing();
    x.emit(id, 'profile', {}); void notify(x, id, 'Your profile needs a change', why, { screen: 'fixer' }); return { ok: true };
  });
  r.post('/api/admin/users/:id/suspend', async (q) => {
    const id = uuid(P(q).id), on = B(q).on === true; if (id === q.user.id) throw new Oops(400, 'You can’t put your own account on hold.');
    const [u] = await db.q('update users set suspended = $2 where id = $1 returning id', [id, on]); if (!u) throw missing();
    if (on) { await db.q('update fixers set online = false where user_id = $1', [id]); await db.q('delete from sessions where user_id = $1', [id]); io.in(id).disconnectSockets(true); }
    return { ok: true };
  });
  r.get('/api/admin/jobs', () => db.q(`select j.id, j.trade, j.description, j.price, j.fee, j.status, j.area, j.pay_method as method, j.created_at as at, c.name as client, c.phone as "clientPhone", f.name as fixer, f.phone as "fixerPhone" from jobs j join users c on c.id = j.client_id left join users f on f.id = j.fixer_id order by j.created_at desc limit 200`));
  r.post('/api/admin/jobs/:id/cancel', async (q) => { await J.cancel(x, q.user, P(q).id, B(q).reason); return { ok: true }; });
  r.get('/api/admin/reports', () => db.q(`select r.id, r.reason, r.status, r.created_at as at, r.job_id as job, a.name as by, a.phone as "byPhone", b.id as "userId", b.name as about, b.phone as "aboutPhone", b.suspended from reports r join users a on a.id = r.reporter_id join users b on b.id = r.user_id order by (r.status = 'open') desc, r.created_at desc limit 200`));
  r.post('/api/admin/reports/:id/close', async (q) => { await db.q(`update reports set status = 'closed' where id = $1`, [uuid(P(q).id)]); return { ok: true }; });
  r.get('/api/admin/withdrawals', () => db.q(`select w.id, w.amount, w.bank, w.account_number as number, w.account_name as name, w.status, w.created_at as at, u.name as fixer, u.phone from withdrawals w join users u on u.id = w.user_id order by (w.status = 'pending') desc, w.created_at desc limit 200`));
  r.post('/api/admin/withdrawals/:id/:to', async (q) => {
    const to = P(q).to; if (!['paid', 'rejected'].includes(to)) throw missing();
    const w = await db.tx(async (t) => {
      const [w] = await t.q(`update withdrawals set status = $2, done_at = now() where id = $1 and status = 'pending' returning *`, [uuid(P(q).id), to]); if (!w) throw missing('That withdrawal is already done.');
      if (to === 'rejected') await t.q(`insert into ledger (user_id, kind, amount) values ($1, 'withdrawal_returned', $2)`, [w.user_id, w.amount]);
      return w;
    });
    void notify(x, w.user_id, to === 'paid' ? 'Withdrawal sent' : 'Withdrawal returned', to === 'paid' ? `${naira(w.amount)} is on its way to your bank.` : `${naira(w.amount)} is back in your balance. Check your bank details.`, { screen: 'earnings' });
    return { ok: true };
  });
  r.get('/api/admin/refunds', () => db.q(`select p.reference, p.amount, p.method, p.settled_at as at, c.name as client, c.phone from payments p join jobs j on j.id = p.job_id join users c on c.id = j.client_id where p.status = 'refund_needed' order by p.settled_at desc`));
};
