import fs from 'node:fs';
import puppeteer from 'puppeteer-core';
import { loadConfig } from '../server/src/config.ts';
import { openDb } from '../server/src/db.ts';
import { buildApp } from '../server/src/app.ts';
import { seedDemo } from '../server/src/demo.ts';
export const OUT = new URL('./out/', import.meta.url).pathname.replace(/%20/g, ' ');
fs.mkdirSync(OUT, { recursive: true });
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find((p) => fs.existsSync(p));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function server(over) {
  const port = 20000 + Math.floor(Math.random() * 20000), url = `http://127.0.0.1:${port}`;
  const c = loadConfig({ production: false, port, publicUrl: url, databaseUrl: '', dataDir: 'memory://', logCodes: false, adminPhones: ['+2348099999999'], termii: null, paystackKey: '', ...over }), db = await openDb(c), { app, x } = await buildApp(c, db, true);
  if (c.demo) await seedDemo(x); await app.listen({ port, host: '127.0.0.1' });
  return { url, db, x, stop: async () => { await app.close(); await db.close(); } };
}
export const browser = () => puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--no-first-run', '--no-sandbox', '--font-render-hinting=none', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] });
const HIT = `(want, sel, loose) => { const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim(); const list = [...document.querySelectorAll(sel)].filter((e) => { const a = norm(e.getAttribute('aria-label')), t = norm(e.innerText), p = norm(e.getAttribute('placeholder')), l = norm(e.labels?.[0]?.innerText); return [a, t, p, l].some((v) => v && (loose ? v.includes(want) : v === want)); }); for (const e of list.reverse()) { e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); if (r.width < 2 || r.height < 2) continue; const h = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (h && (e.contains(h) || h.contains(e))) return e; } return null; }`;
/** A person with their own phone: separate storage, 390x844 screen, Yaba as location. */
export async function person(b, url, name, { w = 390, h = 844, mobile = true } = {}) {
  const ctx = await b.createBrowserContext(); await ctx.overridePermissions(url, ['geolocation']); const page = await ctx.newPage(), errors = [], steps = [];
  await page.setViewport({ width: w, height: h, deviceScaleFactor: 2, isMobile: mobile, hasTouch: mobile }); await page.setGeolocation({ latitude: 6.5095, longitude: 3.3711 });
  page.on('pageerror', (e) => errors.push('crash: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/favicon|status of 4\d\d/.test(m.text())) errors.push(m.text().slice(0, 300)); }); page.on('response', (r) => { if (r.status() >= 500) errors.push(`${r.status()} ${r.url()}`); });
  const fail = async (m) => { await page.screenshot({ path: `${OUT}FAIL-${name}.png` }); const seen = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ').slice(-500); throw new Error(`${name}: ${m}\n  after: ${steps.slice(-3).join(' > ')}\n  screen: ${seen}`); };
  const find = async (want, sel, loose, ms = 9000) => { const end = Date.now() + ms; do { const e = (await page.evaluateHandle(`(${HIT})(${JSON.stringify(want)}, ${JSON.stringify(sel)}, ${!!loose})`)).asElement(); if (e) return e; await sleep(80); } while (Date.now() < end); return fail(`couldn’t find “${want}”`); };
  const BTN = '[role=button],[role=radio],[role=switch],[role=tab],button,a,summary,[role=link]';
  const me = {
    page, errors, name, fail,
    tap: async (t, o = {}) => { steps.push('tap ' + t); await sleep(120); const e = await find(t, BTN, o.loose, o.ms); await e.evaluate((x) => x.click()); await sleep(o.wait ?? 220); },
    type: async (label, v, o = {}) => { steps.push('type ' + label); const e = await find(label, 'input,textarea', o.loose); await e.click({ count: 3 }); await page.keyboard.press('Backspace'); await e.type(v); await sleep(60); },
    see: async (t, ms = 12000) => { steps.push('see ' + t); const end = Date.now() + ms; while (Date.now() < end) { if (await page.evaluate((x) => document.body.innerText.replace(/\s+/g, ' ').includes(x), t)) return; await sleep(80); } await fail(`never saw “${t}”`); },
    not: async (t) => { if (await page.evaluate((x) => document.body.innerText.includes(x), t)) await fail(`should not show “${t}”`); },
    text: () => page.evaluate(() => document.body.innerText.replace(/\s+/g, ' ')),
    pick: async (file, f) => { const [c] = await Promise.all([page.waitForFileChooser({ timeout: 8000 }), f()]); await c.accept([file]); await sleep(500); },
    go: async (path) => { await page.goto(url + path, { waitUntil: 'networkidle0' }); },
    shot: async (n, o = {}) => { await sleep(450); await page.screenshot({ path: `${OUT}${n}.png`, ...o }); },
    fits: async (where) => { const x = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth); if (x > 1) await fail(`${where} is ${x}px too wide`); },
    signUp: async (side, phone, full) => {
      await me.go('/app/'); await me.tap('Create an account'); await me.tap(side === 'fixer' ? 'I am a Fixer' : 'I need a fixer', { loose: true }); await me.type('Phone number', phone); await me.tap('Send code'); await me.see('Your code is');
      const code = (await me.text()).match(/Your code is (\d{6})/)[1]; await me.type('Code', code); await me.see('Nice to meet you'); await me.type(side === 'fixer' ? 'Full name' : 'Your name', full); await me.tap('Pick your area', { loose: true }); await me.type('Search areas', 'yab'); await me.tap('Yaba, Lagos'); await sleep(350); await me.tap(side === 'fixer' ? 'Continue' : 'Find a fixer');
    },
    becomeFixer: async (trade, photo) => {
      await me.see('What do you do?'); await me.tap(trade); await me.tap('Continue'); await me.see('Your visit fee'); await me.tap('Raise the visit fee'); await me.see('Another', 1).catch(() => {}); await me.tap('Continue'); await me.see('Show clients they can trust you');
      for (const t of ['Your ID', 'A clear photo of you', 'Photos of your work']) { await me.tap(t, { loose: true }); await sleep(350); await me.pick(photo, () => me.tap('Choose from my photos')); await sleep(700); }
      await me.tap('Send for checking'); await me.see('checking your profile');
    },
  };
  return me;
}
