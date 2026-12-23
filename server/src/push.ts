import { createPrivateKey, sign } from 'node:crypto';
import http2 from 'node:http2';
import type { Config } from './config.ts';

export interface Note { title: string; body: string; data: Record<string, string> }
/** Apple: the .p8 key from developer.apple.com. `live` is for TestFlight and the App Store, `test` for builds run from Xcode. */
export interface Apns { key: string; keyId: string; teamId: string; topic: string; live: string; test: string }
/** Google: the service account file from Firebase. */
export interface Fcm { projectId: string; email: string; key: string; tokenUrl: string; api: string }
/** What happened to one phone's token. "gone" means the app was removed, so forget it. */
type Outcome = 'sent' | 'gone' | 'off' | { failed: string };

/** Which phone tokens we accept. The start says which service delivers to it. */
export const isPushToken = (t: string) => /^apns(-dev)?:[0-9a-f]{64,200}$/.test(t) || /^fcm:[\w:.-]{20,500}$/.test(t) || /^Expo(nent)?PushToken\[/.test(t);

const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
function jwt(alg: 'ES256' | 'RS256', key: string, head: object, claims: object) {
  const text = `${b64({ alg, ...head })}.${b64(claims)}`;
  return `${text}.${sign('sha256', Buffer.from(text), { key: createPrivateKey(key), dsaEncoding: 'ieee-p1363' }).toString('base64url')}`;
}

/** Sends notifications straight to Apple and Google. */
export class Push {
  private c: Config;
  private lines = new Map<string, http2.ClientHttp2Session>();
  private apple?: { jwt: string; until: number };
  private google?: { token: string; until: number };
  constructor(c: Config) { this.c = c; }

  async send(token: string, note: Note): Promise<Outcome> {
    try {
      if (token.startsWith('fcm:')) return this.c.fcm ? await this.toAndroid(this.c.fcm, token.slice(4), note) : 'off';
      const [where, id] = token.split(':');
      return this.c.apns ? await this.toIphone(this.c.apns, where === 'apns' ? this.c.apns.live : this.c.apns.test, id, note) : 'off';
    } catch (e: any) { return { failed: e.message }; }
  }

  close() { for (const l of this.lines.values()) l.close(); this.lines.clear(); }

  /** Apple wants one long-lived connection, not a new one per message. */
  private line(host: string) {
    const open = this.lines.get(host);
    if (open && !open.closed && !open.destroyed) return open;
    const s = http2.connect(host);
    const drop = () => { if (this.lines.get(host) === s) this.lines.delete(host); };
    s.on('error', drop); s.on('close', drop); s.on('goaway', drop);
    s.setTimeout(10 * 60_000, () => s.close());
    s.unref();
    this.lines.set(host, s);
    return s;
  }

  private toIphone(a: Apns, host: string, id: string, note: Note): Promise<Outcome> {
    const now = Math.floor(Date.now() / 1000);
    // Apple accepts a signature for an hour, and complains if it changes more than every 20 minutes.
    if (!this.apple || this.apple.until < now) this.apple = { jwt: jwt('ES256', a.key, { kid: a.keyId }, { iss: a.teamId, iat: now }), until: now + 45 * 60 };
    return new Promise((done) => {
      const r = this.line(host).request({
        ':method': 'POST', ':path': `/3/device/${id}`, authorization: `bearer ${this.apple!.jwt}`,
        'apns-topic': a.topic, 'apns-push-type': 'alert', 'apns-priority': '10', 'apns-expiration': String(now + 3600),
      });
      let status = 0, text = '';
      r.setEncoding('utf8');
      r.setTimeout(10_000, () => { r.close(); done({ failed: 'Apple didn’t answer' }); });
      r.on('response', (h) => { status = Number(h[':status']); });
      r.on('data', (d) => { text += d; });
      r.on('error', (e) => done({ failed: e.message }));
      r.on('end', () => {
        if (status === 200) return done('sent');
        const reason = (() => { try { return JSON.parse(text).reason as string; } catch { return ''; } })();
        if (status === 403) this.apple = undefined;
        done(status === 410 || reason === 'BadDeviceToken' || reason === 'Unregistered' ? 'gone' : { failed: `Apple said ${status} ${reason}` });
      });
      r.end(JSON.stringify({ aps: { alert: { title: note.title, body: note.body }, sound: 'default' }, ...note.data }));
    });
  }

  private async googleToken(f: Fcm) {
    const now = Math.floor(Date.now() / 1000);
    if (this.google && this.google.until > now) return this.google.token;
    const assertion = jwt('RS256', f.key, { typ: 'JWT' }, { iss: f.email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: f.tokenUrl, iat: now, exp: now + 3600 });
    const r = await fetch(f.tokenUrl, { method: 'POST', body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion }), signal: AbortSignal.timeout(10_000) });
    const j: any = await r.json().catch(() => null);
    if (!r.ok || !j?.access_token) throw new Error(`Google refused the service account (${r.status})`);
    this.google = { token: j.access_token, until: now + (j.expires_in ?? 3600) - 120 };
    return this.google.token;
  }

  private async toAndroid(f: Fcm, id: string, note: Note): Promise<Outcome> {
    const r = await fetch(`${f.api}/v1/projects/${f.projectId}/messages:send`, {
      method: 'POST', headers: { authorization: `Bearer ${await this.googleToken(f)}`, 'content-type': 'application/json' }, signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({ message: { token: id, notification: { title: note.title, body: note.body }, data: note.data, android: { priority: 'HIGH', ttl: '3600s', notification: { channel_id: 'jobs', sound: 'default' } } } }),
    });
    if (r.ok) return 'sent';
    const j: any = await r.json().catch(() => null), code = j?.error?.details?.find((d: any) => d.errorCode)?.errorCode;
    if (r.status === 401) this.google = undefined;
    return code === 'UNREGISTERED' ? 'gone' : { failed: `Google said ${r.status} ${code ?? j?.error?.status ?? ''}` };
  }
}

/** Keys often arrive with "\n" typed out, or as base64, because hosts only take one-line settings. */
const oneLine = (v: string) => (v.includes('-----BEGIN') || v.trimStart().startsWith('{') ? v : Buffer.from(v, 'base64').toString('utf8'));

export function readApns(env: NodeJS.ProcessEnv): Apns | null {
  if (!env.APNS_KEY) return null;
  if (!env.APNS_KEY_ID || !env.APNS_TEAM_ID) throw new Error('APNS_KEY also needs APNS_KEY_ID and APNS_TEAM_ID.');
  const key = oneLine(env.APNS_KEY).replace(/\\n/g, '\n');
  try { createPrivateKey(key); } catch { throw new Error('APNS_KEY is not a valid .p8 key.'); }
  return { key, keyId: env.APNS_KEY_ID, teamId: env.APNS_TEAM_ID, topic: env.APNS_TOPIC || 'com.hoofix.app', live: 'https://api.push.apple.com', test: 'https://api.sandbox.push.apple.com' };
}

export function readFcm(env: NodeJS.ProcessEnv): Fcm | null {
  if (!env.FIREBASE_SERVICE_ACCOUNT) return null;
  try {
    const j = JSON.parse(oneLine(env.FIREBASE_SERVICE_ACCOUNT));
    createPrivateKey(j.private_key);
    if (!j.project_id || !j.client_email) throw new Error();
    return { projectId: j.project_id, email: j.client_email, key: j.private_key, tokenUrl: j.token_uri || 'https://oauth2.googleapis.com/token', api: 'https://fcm.googleapis.com' };
  } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT is not a valid service account file.'); }
}
