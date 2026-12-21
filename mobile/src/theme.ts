import catalog from './catalog.json';
export const C = { ink: '#1E1420', sub: '#665A67', line: '#E8E1E7', surf: '#F6F2F5', org: '#FF6B2C', plum: '#3A1236', plum2: '#55284F', peach: '#FFE3D4', green: '#0B6E43', greenbg: '#DDF3E6', lilac: '#CDB9CB', pale: '#E5D6E3', red: '#B3261E', white: '#FFFFFF' };
export const F = { 400: 'Onest_400Regular', 500: 'Onest_500Medium', 600: 'Onest_600SemiBold', 700: 'Onest_700Bold', 800: 'Onest_800ExtraBold' } as const;
export type Trade = (typeof catalog.trades)[number];
export const TRADES = catalog.trades, AREAS = catalog.areas;
export const tradeOf = (k: string): Trade => TRADES.find((t) => t.key === k) ?? TRADES[0];
export const N = (n: number) => (n < 0 ? '-' : '') + '₦' + String(Math.abs(Math.round(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export const first = (n: string) => n.trim().split(/\s+/)[0] || '';
export const WHEN: Record<string, string> = { now: 'Now', today: 'Today', tomorrow: 'Tomorrow', weekend: 'This weekend' };
const lagos = (d = new Date()) => new Date(d.getTime() + 3600_000).toISOString().slice(0, 10);
/** "Tomorrow" stops being true the next day, so work it out from the date. */
export function whenText(j: { when: string; day: string; status?: string }) {
  if (j.when === 'now') return 'Now';
  const days = Math.round((Date.parse(j.day) - Date.parse(lagos())) / 864e5);
  if (j.when === 'weekend' && days > 0) return 'This weekend';
  return days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : dateText(j.day);
}
const MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
export const DAY = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
export function dateText(v: string) { const d = lagos(new Date(v.length === 10 ? v + 'T12:00:00Z' : v)); if (d === lagos()) return 'Today'; return `${Number(d.slice(8))} ${MON[Number(d.slice(5, 7)) - 1]}`; }
export function clock(v: string) { const d = new Date(v), h = d.getHours(), m = String(d.getMinutes()).padStart(2, '0'); return `${h % 12 || 12}:${m} ${h < 12 ? 'am' : 'pm'}`; }
/** Rough city travel time. */
export const mins = (km: number | null) => (km == null ? null : Math.max(3, Math.round(km * 5 + 3)));
export const away = (km: number | null) => (km == null ? 'Distance not known' : `${km < 0.1 ? 0.1 : km} km away`);
