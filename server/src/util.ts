import crypto from 'node:crypto';
import catalog from './catalog.json' with { type: 'json' };
export { catalog };
export class Oops extends Error { status: number; code?: string; constructor(status: number, message: string, code?: string) { super(message); this.status = status; this.code = code; } }
export const bad = (m: string) => new Oops(400, m);
export const missing = (m = 'We couldn’t find that.') => new Oops(404, m);
export const sha = (s: string) => crypto.createHash('sha256').update(s).digest('hex');
export const digits = (n: number) => String(crypto.randomInt(0, 10 ** n)).padStart(n, '0');
export const token = () => crypto.randomBytes(32).toString('base64url');
export const naira = (n: number) => '₦' + String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const first = (n: string) => n.trim().split(/\s+/)[0] || 'Someone';
/** "Ngozi A." — enough for a stranger to see. */
export const shortName = (n: string) => { const p = n.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p.at(-1)![0].toUpperCase()}.` : p[0] || 'Someone'; };

export function str(v: unknown, label: string, min: number, max: number): string {
  const s = typeof v === 'string' ? v.trim().replace(/\u0000/g, '') : '';
  if (s.length < min) throw bad(min === 1 ? `Add ${label}.` : `${cap(label)} needs at least ${min} characters.`);
  if (s.length > max) throw bad(`${cap(label)} can be up to ${max} characters.`);
  return s;
}
export function money(v: unknown, label: string, min = 500, max = 5_000_000): number {
  if (typeof v !== 'number' || !Number.isInteger(v)) throw bad(`${cap(label)} must be a whole number in naira.`);
  if (v < min || v > max) throw bad(`${cap(label)} must be between ${naira(min)} and ${naira(max)}.`);
  return v;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
export const isUuid = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function uuid(v: unknown) { if (!isUuid(v)) throw missing(); return v; }
export function point(lat: unknown, lng: unknown) {
  if (typeof lat !== 'number' || typeof lng !== 'number' || !(Math.abs(lat) <= 90) || !(Math.abs(lng) <= 180)) throw bad('That location isn’t valid.');
  return { lat, lng };
}
export function phone(v: unknown): string {
  let s = String(v ?? '').replace(/[\s()-]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  if (/^0\d{10}$/.test(s)) s = '+234' + s.slice(1);
  else if (/^234\d{10}$/.test(s)) s = '+' + s;
  else if (/^[789]\d{9}$/.test(s)) s = '+234' + s;
  s = s.replace(/^\+2340/, '+234');
  if (!/^\+[1-9]\d{8,14}$/.test(s) || (s.startsWith('+234') && s.length !== 14)) throw bad('Check the phone number. It should look like 0801 555 0142.');
  return s;
}
export const trade = (k: unknown) => { const t = catalog.trades.find((x) => x.key === k); if (!t) throw bad('Pick a skill from the list.'); return t; };

/** When a job is for, and when it stops being offered. Nigeria is UTC+1 all year. */
export function timing(kind: unknown, now = new Date()) {
  const H = 3600_000, D = 24 * H, soon = new Date(now.getTime() + 3 * H);
  const local = new Date(now.getTime() + H), midnight = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate());
  const endOf = (days: number) => new Date(midnight + (days + 1) * D - H), date = (days: number) => new Date(midnight + days * D).toISOString().slice(0, 10);
  const dow = local.getUTCDay();
  switch (kind) {
    case 'now': return { date: date(0), expires: soon };
    case 'today': return { date: date(0), expires: endOf(0) > soon ? endOf(0) : soon };
    case 'tomorrow': return { date: date(1), expires: endOf(1) };
    case 'weekend': { const toSat = dow === 0 ? 0 : 6 - dow; return { date: date(toSat), expires: endOf(dow === 0 ? 0 : toSat + 1) }; }
    default: throw bad('Pick when you need the job done.');
  }
}
