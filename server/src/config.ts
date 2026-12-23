import { fileURLToPath } from 'node:url';
import { readApns, readFcm, type Apns, type Fcm } from './push.ts';
const env = process.env;
const list = (v?: string) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

export function loadConfig(over: Partial<Config> = {}): Config {
  const production = env.NODE_ENV === 'production';
  const c: Config = {
    production,
    port: Number(env.PORT || 8080),
    publicUrl: (env.PUBLIC_URL || `http://localhost:${env.PORT || 8080}`).replace(/\/$/, ''),
    databaseUrl: env.DATABASE_URL || '',
    databaseSsl: env.DATABASE_SSL === 'true',
    dataDir: env.DATA_DIR || fileURLToPath(new URL('../.data/pg', import.meta.url)),
    demo: env.DEMO_MODE === 'true',
    adminPhones: list(env.ADMIN_PHONES),
    reviewLogins: Object.fromEntries(list(env.REVIEW_LOGINS).map((p) => p.split(':') as [string, string])),
    feePercent: Number(env.PLATFORM_FEE_PERCENT ?? 10),
    termii: env.TERMII_API_KEY ? { key: env.TERMII_API_KEY, base: (env.TERMII_BASE_URL || 'https://api.ng.termii.com').replace(/\/$/, ''), sender: env.TERMII_SENDER_ID || '', channel: env.TERMII_CHANNEL || 'dnd' } : null,
    paystackKey: env.PAYSTACK_SECRET_KEY || '',
    apns: readApns(env),
    fcm: readFcm(env),
    corsOrigins: list(env.CORS_ORIGINS),
    supportEmail: env.SUPPORT_EMAIL || '',
    appDir: env.APP_DIR || fileURLToPath(new URL('../../mobile/dist', import.meta.url)),
    webDir: env.WEB_DIR || fileURLToPath(new URL('../../website/dist', import.meta.url)),
    logCodes: !production,
    ...over,
  };
  // Refuse to start in a state that looks live but isn't.
  if (c.production && !c.databaseUrl) throw new Error('DATABASE_URL is required in production.');
  if (c.production && !c.demo && !c.termii) throw new Error('Set TERMII_API_KEY so login codes can be texted, or DEMO_MODE=true for a demo.');
  if (c.production && c.termii && !c.termii.sender) throw new Error('TERMII_SENDER_ID is required with TERMII_API_KEY.');
  if (c.demo && c.paystackKey.startsWith('sk_live')) throw new Error('DEMO_MODE cannot run with a live Paystack key.');
  if (!(c.feePercent >= 0 && c.feePercent <= 50)) throw new Error('PLATFORM_FEE_PERCENT must be between 0 and 50.');
  return c;
}
export interface Config {
  production: boolean; port: number; publicUrl: string; databaseUrl: string; databaseSsl: boolean; dataDir: string; demo: boolean;
  adminPhones: string[]; reviewLogins: Record<string, string>; feePercent: number;
  termii: { key: string; base: string; sender: string; channel: string } | null;
  apns: Apns | null; fcm: Fcm | null; paystackKey: string; corsOrigins: string[]; supportEmail: string; webDir: string; appDir: string; logCodes: boolean;
}
