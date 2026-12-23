import type { Config } from './config.ts';
import type { Db } from './db.ts';
import type { Push } from './push.ts';
import { Oops } from './util.ts';

/** Everything a route needs. `emit` is replaced by the real socket hub once the server is up. */
export interface Ctx {
  c: Config; db: Db; push: Push; log: { info(o: any, m?: string): void; error(o: any, m?: string): void };
  emit(userId: string, event: string, data: unknown): void;
  after(event: 'job' | 'offer' | 'arrived' | 'working' | 'accepted' | 'finished' | 'cash' | 'submitted', id: string): void;
}

export async function sendCode(x: Ctx, to: string, code: string) {
  if (!x.c.termii) { if (x.c.logCodes) x.log.info({ code, to }, 'login code'); return; }
  const t = x.c.termii;
  const r = await fetch(t.base + '/api/sms/send', {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(12_000),
    body: JSON.stringify({ api_key: t.key, to: to.slice(1), from: t.sender, sms: `Your Hoofix code is ${code}. Don't share it with anyone.`, type: 'plain', channel: t.channel }),
  }).catch((e) => { x.log.error({ err: e.message }, 'sms failed'); return null; });
  if (!r?.ok) { if (r) x.log.error({ status: r.status }, 'sms refused'); throw new Oops(502, 'We couldn’t send the text. Try again in a minute.'); }
}

/** Phone notification plus a live update to any open app. Never throws: a missed push must not undo a job step. */
export async function notify(x: Ctx, userId: string, title: string, body: string, data: Record<string, string>) {
  try {
    const rows = await x.db.q<{ token: string }>('select token from push_tokens where user_id = $1', [userId]);
    const gone = (token: string) => x.db.q('delete from push_tokens where token = $1', [token]);
    const old = rows.filter((r) => r.token.startsWith('Expo'));
    await Promise.all([
      ...rows.filter((r) => !old.includes(r)).map(async ({ token }) => {
        const out = await x.push.send(token, { title, body, data });
        if (out === 'gone') await gone(token);
        else if (typeof out === 'object') x.log.error({ err: out.failed }, 'push failed');
      }),
      old.length ? toExpo(old.map((r) => r.token), { title, body, data }, gone) : null,
    ]);
  } catch (e: any) { x.log.error({ err: e.message }, 'push failed'); }
}

/** The first Hoofix app got its notifications through Expo. Phones that still have it keep working. */
async function toExpo(tokens: string[], note: { title: string; body: string; data: Record<string, string> }, gone: (token: string) => Promise<unknown>) {
  const r = await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST', headers: { 'content-type': 'application/json' }, signal: AbortSignal.timeout(10_000),
    body: JSON.stringify(tokens.map((to) => ({ to, ...note, sound: 'default', channelId: 'jobs', priority: 'high' }))),
  });
  const out: any = await r.json().catch(() => null);
  for (const [i, d] of (out?.data ?? []).entries()) if (d.details?.error === 'DeviceNotRegistered') await gone(tokens[i]);
}

export async function paystack(x: Ctx, path: string, body?: unknown): Promise<any> {
  const r = await fetch('https://api.paystack.co' + path, {
    method: body ? 'POST' : 'GET', headers: { authorization: `Bearer ${x.c.paystackKey}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  const j: any = await r?.json().catch(() => null);
  if (!r?.ok || !j?.status) { x.log.error({ status: r?.status, message: j?.message }, 'paystack refused'); throw new Oops(502, 'The payment service didn’t answer. Try again, or pay with cash.'); }
  return j.data;
}
