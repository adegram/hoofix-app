import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';
import Constants from 'expo-constants';
import * as SecureStore from 'expo-secure-store';
import { router, useFocusEffect } from 'expo-router';
import { io, type Socket } from 'socket.io-client';
import type { Config, Me } from './types';

// ---------- one small store
type Side = 'client' | 'fixer';
type State = { ready: boolean; token: string | null; me: Me | null; config: Config | null; side: Side; joinAs: Side; toast: string; ask: Ask | null; pushToken: string | null; offline: boolean };
export type Ask = { title: string; body?: string; yes: string; no?: string; danger?: boolean; go: () => void | Promise<void> };
let S: State = { ready: false, token: null, me: null, config: null, side: 'client', joinAs: 'client', toast: '', ask: null, pushToken: null, offline: false };
const subs = new Set<() => void>();
export const get = () => S;
export const set = (p: Partial<State>) => { S = { ...S, ...p }; subs.forEach((f) => f()); };
export const useStore = <T,>(pick: (s: State) => T): T => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => pick(S), () => pick(S));
export const useMe = () => useStore((s) => s.me)!;

let toastTimer: ReturnType<typeof setTimeout>;
export const say = (toast: string) => { set({ toast }); clearTimeout(toastTimer); toastTimer = setTimeout(() => set({ toast: '' }), 3400); };
export const ask = (a: Ask) => set({ ask: a });

// ---------- saved on the phone. Tokens go in the Keychain / Keystore.
export const save = async (k: string, v: string | null) => {
  if (Platform.OS === 'web') { try { v === null ? localStorage.removeItem('hoofix.' + k) : localStorage.setItem('hoofix.' + k, v); } catch { /* private window */ } return; }
  await (v === null ? SecureStore.deleteItemAsync('hoofix.' + k) : SecureStore.setItemAsync('hoofix.' + k, v)).catch(() => {});
};
const load = async (k: string) => { if (Platform.OS === 'web') { try { return localStorage.getItem('hoofix.' + k); } catch { return null; } } return SecureStore.getItemAsync('hoofix.' + k).catch(() => null); };

// ---------- server
function findServer() {
  const set = process.env.EXPO_PUBLIC_API_URL; if (set) return set.replace(/\/$/, '');
  if (Platform.OS === 'web') return window.location.origin;
  const host = Constants.expoConfig?.hostUri?.split(':')[0]; // the computer running Expo during development
  return host ? `http://${host}:8080` : 'http://localhost:8080';
}
export const API = findServer();
export const fileUrl = (id: string) => `${API}/api/files/${id}`;

export class ApiError extends Error { status: number; code?: string; constructor(m: string, status: number, code?: string) { super(m); this.status = status; this.code = code; } }
export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const form = typeof FormData !== 'undefined' && body instanceof FormData;
  const stop = new AbortController(), timer = setTimeout(() => stop.abort(), form ? 60_000 : 20_000);
  let r: Response;
  try {
    r = await fetch(API + '/api' + path, { method, signal: stop.signal, headers: { ...(S.token ? { authorization: `Bearer ${S.token}` } : {}), ...(body !== undefined && !form ? { 'content-type': 'application/json' } : {}) }, body: body === undefined ? undefined : form ? (body as FormData) : JSON.stringify(body) });
  } catch { set({ offline: true }); throw new ApiError('We can’t reach Hoofix. Check your internet and try again.', 0); } finally { clearTimeout(timer); }
  if (S.offline) set({ offline: false });
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    if (r.status === 401 && S.token) { await signOut(false); say(j?.error ?? 'Sign in again to continue.'); }
    throw new ApiError(j?.error ?? 'Something went wrong. Try again.', r.status, j?.code);
  }
  return j as T;
}
/** Run something from a button: shows problems as a short message and says whether it worked. */
export async function attempt(f: () => Promise<unknown>): Promise<boolean> { try { await f(); return true; } catch (e: any) { say(e?.message ?? 'Something went wrong. Try again.'); return false; } }

// ---------- signing in and out
export async function boot() {
  const [token, side] = await Promise.all([load('token'), load('side')]);
  S = { ...S, token, side: side === 'fixer' ? 'fixer' : 'client' };
  await Promise.all([api<Config>('/config').then((config) => set({ config })).catch(() => {}), token ? refreshMe().catch(() => {}) : null]);
  if (S.token) connect();
  set({ ready: true });
}
export const refreshMe = async () => { const me = await api<Me>('/me'); set({ me }); return me; };
export async function signIn(token: string, me: Me) { set({ token, me }); await save('token', token); connect(); }
export function setSide(side: Side) { set({ side }); void save('side', side); }
export async function signOut(tell = true) {
  const pushToken = S.pushToken; if (tell) await api('/auth/logout', 'POST', { pushToken }).catch(() => {});
  socket?.close(); socket = null; set({ token: null, me: null, pushToken: null, side: 'client' }); await Promise.all([save('token', null), save('side', null)]);
  if (router.canDismiss()) router.dismissAll(); router.replace('/welcome');
}
export const home = () => (S.side === 'fixer' && S.me?.fixer?.status && S.me.fixer.status !== 'draft' ? '/work' : '/home');
export const goHome = () => { if (router.canDismiss()) router.dismissAll(); router.replace(home()); };
export const goBack = () => (router.canGoBack() ? router.back() : goHome());

// ---------- live updates
let socket: Socket | null = null;
type Live = 'job' | 'requests' | 'message' | 'fixer_at' | 'profile' | 'online';
const ears = new Map<Live, Set<(d: any) => void>>();
const tell = (e: Live, d?: any) => ears.get(e)?.forEach((f) => f(d));
function connect() {
  socket?.close();
  socket = io(API, { path: '/api/live', auth: { token: S.token }, transports: ['websocket', 'polling'] });
  let before = false;
  socket.on('connect', () => { if (before) tell('online'); before = true; }); // catch up on anything missed
  for (const e of ['job', 'requests', 'message', 'fixer_at', 'profile'] as const) socket.on(e, (d) => tell(e, d));
}
export function useLive(e: Live, f: (d: any) => void) {
  const now = useRef(f); now.current = f;
  useEffect(() => { const h = (d: any) => now.current(d); if (!ears.has(e)) ears.set(e, new Set()); ears.get(e)!.add(h); return () => { ears.get(e)!.delete(h); }; }, [e]);
}

/** Load something from the server and keep it fresh: on return to the screen, on live updates, and when the app reopens. */
export function useLoad<T>(path: string | null, live: Live[] = []) {
  const [data, setData] = useState<T | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const at = useRef(0), seen = useRef(path); if (seen.current !== path) { seen.current = path; at.current++; }
  const load = useCallback(async (quiet = true) => {
    if (!path || !S.token) return; const mine = ++at.current; if (!quiet) setBusy(true);
    try { const d = await api<T>(path); if (mine === at.current) { setData(d); setError(''); } } catch (e: any) { if (mine === at.current) setError(e.message); } finally { if (!quiet) setBusy(false); }
  }, [path]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));
  const has = (e: Live) => live.includes(e);
  useLive('job', () => { if (has('job')) void load(); }); useLive('requests', () => { if (has('requests')) void load(); }); useLive('message', () => { if (has('message')) void load(); }); useLive('profile', () => { if (has('profile')) void load(); });
  useLive('online', () => void load());
  useEffect(() => { const s = AppState.addEventListener('change', (v) => { if (v === 'active') void load(); }); return () => s.remove(); }, [load]);
  return { data, setData, error, busy, reload: load, refresh: () => load(false) };
}
