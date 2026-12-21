import type { Config } from './config.ts';
import fs from 'node:fs';

export type Row = Record<string, any>;
export interface Q { q<T = Row>(sql: string, params?: unknown[]): Promise<T[]> }
export interface Db extends Q { tx<T>(fn: (q: Q) => Promise<T>): Promise<T>; close(): Promise<void> }

/** Real Postgres when DATABASE_URL is set; otherwise PGlite, which is Postgres running inside Node. Same SQL either way. */
export async function openDb(c: Config): Promise<Db> {
  let db: Db;
  if (c.databaseUrl) {
    const { default: pg } = await import('pg');
    const pool = new pg.Pool({ connectionString: c.databaseUrl, max: 10, ssl: c.databaseSsl ? { rejectUnauthorized: true } : undefined });
    pool.on('error', (e) => console.error('database connection dropped:', e.message));
    db = {
      q: async (s, p) => (await pool.query(s, p as any[])).rows,
      async tx(fn) {
        const cl = await pool.connect();
        try { await cl.query('begin'); const r = await fn({ q: async (s, p) => (await cl.query(s, p as any[])).rows }); await cl.query('commit'); return r; }
        catch (e) { await cl.query('rollback').catch(() => {}); throw e; } finally { cl.release(); }
      },
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    if (c.dataDir !== 'memory://') fs.mkdirSync(c.dataDir, { recursive: true });
    const lite = await PGlite.create(c.dataDir);
    db = {
      q: async (s, p) => (await lite.query(s, p as any[])).rows as any[],
      tx: (fn) => lite.transaction((t) => fn({ q: async (s, p) => (await t.query(s, p as any[])).rows as any[] })) as Promise<any>,
      close: () => lite.close(),
    };
  }
  await migrate(db);
  return db;
}

// Append new steps to the end; never edit one that has shipped.
const migrations: string[][] = [[
  `create table users (id uuid primary key default gen_random_uuid(), phone text unique, name text not null default '', area text not null default '',
    lat double precision, lng double precision, is_admin boolean not null default false, suspended boolean not null default false,
    demo boolean not null default false, deleted_at timestamptz, created_at timestamptz not null default now())`,
  `create table otps (phone text primary key, code_hash text not null, expires_at timestamptz not null, tries int not null default 0, sent_at timestamptz not null default now(),
    window_start timestamptz not null default now(), window_count int not null default 1)`,
  `create table sessions (token_hash text primary key, user_id uuid not null references users(id) on delete cascade, created_at timestamptz not null default now(), expires_at timestamptz not null)`,
  `create index on sessions(user_id)`,
  `create table files (id uuid primary key default gen_random_uuid(), owner_id uuid references users(id) on delete cascade, kind text not null check (kind in ('id','face','work','job')),
    mime text not null, bytes bytea not null, created_at timestamptz not null default now())`,
  `create index on files(owner_id, kind)`,
  `create table fixers (user_id uuid primary key references users(id) on delete cascade, trade text not null, bio text not null default '', visit_fee int not null default 3000,
    status text not null default 'draft' check (status in ('draft','pending','approved','rejected')), reject_reason text, online boolean not null default false,
    lat double precision, lng double precision, face_file uuid references files(id) on delete set null, id_file uuid references files(id) on delete set null,
    rating_sum int not null default 0, rating_count int not null default 0, jobs_done int not null default 0, submitted_at timestamptz, approved_at timestamptz)`,
  `create index on fixers(trade, status)`,
  `create table services (id uuid primary key default gen_random_uuid(), fixer_id uuid not null references fixers(user_id) on delete cascade, name text not null, price int not null, pos int not null default 0)`,
  `create index on services(fixer_id)`,
  `create table jobs (id uuid primary key default gen_random_uuid(), client_id uuid not null references users(id), trade text not null, description text not null, photo_file uuid references files(id) on delete set null,
    price int not null check (price > 0), timing text not null, scheduled_date date not null, expires_at timestamptz not null, area text not null, address text not null, lat double precision not null, lng double precision not null,
    status text not null default 'open' check (status in ('open','booked','on_way','arrived','working','finished','paid','cancelled','expired')),
    direct_fixer uuid references users(id), fixer_id uuid references users(id), start_code text not null, code_tries int not null default 0,
    pay_method text, fee int not null default 0, visit_only boolean not null default false, cancelled_by uuid, cancel_reason text,
    created_at timestamptz not null default now(), accepted_at timestamptz, finished_at timestamptz, paid_at timestamptz)`,
  `create index on jobs(client_id)`, `create index on jobs(fixer_id)`, `create index on jobs(status, trade)`,
  `create table offers (id uuid primary key default gen_random_uuid(), job_id uuid not null references jobs(id) on delete cascade, fixer_id uuid not null references users(id), price int not null check (price > 0),
    status text not null default 'pending' check (status in ('pending','accepted','declined','withdrawn')), created_at timestamptz not null default now(), unique (job_id, fixer_id))`,
  `create table passes (job_id uuid not null references jobs(id) on delete cascade, fixer_id uuid not null references users(id) on delete cascade, primary key (job_id, fixer_id))`,
  `create table reviews (job_id uuid primary key references jobs(id) on delete cascade, client_id uuid not null references users(id), fixer_id uuid not null references users(id), stars int not null check (stars between 1 and 5),
    tags text[] not null default '{}', comment text not null default '', created_at timestamptz not null default now())`,
  `create index on reviews(fixer_id)`,
  `create table threads (id uuid primary key default gen_random_uuid(), client_id uuid not null references users(id), fixer_id uuid not null references users(id), last_at timestamptz not null default now(), unique (client_id, fixer_id))`,
  `create table messages (id uuid primary key default gen_random_uuid(), thread_id uuid not null references threads(id) on delete cascade, sender_id uuid not null references users(id), body text not null, read_at timestamptz, created_at timestamptz not null default now())`,
  `create index on messages(thread_id, created_at)`,
  `create table payments (reference text primary key, job_id uuid not null references jobs(id), amount int not null, provider text not null, method text not null, status text not null default 'pending' check (status in ('pending','success','refund_needed')), url text, created_at timestamptz not null default now(), settled_at timestamptz)`,
  `create table ledger (id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id), job_id uuid references jobs(id), kind text not null check (kind in ('earning','fee','withdrawal','withdrawal_returned','adjustment')), amount int not null, created_at timestamptz not null default now())`,
  `create index on ledger(user_id)`,
  `create table withdrawals (id uuid primary key default gen_random_uuid(), user_id uuid not null references users(id), amount int not null check (amount > 0), bank text not null, account_number text not null, account_name text not null, status text not null default 'pending' check (status in ('pending','paid','rejected')), created_at timestamptz not null default now(), done_at timestamptz)`,
  `create table reports (id uuid primary key default gen_random_uuid(), reporter_id uuid not null references users(id), user_id uuid not null references users(id), job_id uuid references jobs(id), reason text not null, status text not null default 'open' check (status in ('open','closed')), created_at timestamptz not null default now())`,
  `create table blocks (blocker_id uuid not null references users(id) on delete cascade, blocked_id uuid not null references users(id) on delete cascade, primary key (blocker_id, blocked_id))`,
  `create table push_tokens (token text primary key, user_id uuid not null references users(id) on delete cascade)`,
]];

async function migrate(db: Db) {
  await db.q('create table if not exists schema_version (v int primary key)');
  await db.tx(async (t) => {
    await t.q('lock table schema_version in exclusive mode'); // two servers starting at once take turns
    const [{ v }] = await t.q<{ v: number }>('select coalesce(max(v), 0)::int as v from schema_version');
    for (let i = v; i < migrations.length; i++) { for (const s of migrations[i]) await t.q(s); await t.q('insert into schema_version values ($1)', [i + 1]); }
  });
}

/** Distance in km between two points, as SQL. */
export const km = (a: string, b: string, c: string, d: string) =>
  `(6371 * acos(least(1, greatest(-1, cos(radians(${a})) * cos(radians(${c})) * cos(radians(${d}) - radians(${b})) + sin(radians(${a})) * sin(radians(${c}))))))`;
