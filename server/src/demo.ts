import fs from 'node:fs';
import type { Ctx } from './services.ts';
import { catalog, digits, timing } from './util.ts';
import * as J from './jobs.ts';
import { approve } from './admin.ts';

/* Demo mode only. Sample people who answer by themselves, so one person can try both sides.
   They use the same functions as real users, so the demo follows the real rules. */

const FX: [string, string, number, number, number, number, number, number][] = [ // name, trade, rating out of 5, ratings, visit fee, jobs, km north, km east
  ['Tunde Bakare','electric',4.9,48,3000,212,.9,.8],['Amaka Obi','hair',4.8,66,2000,340,-.6,.5],['Musa Ibrahim','carpenter',4.7,41,3500,158,1.5,-1.4],['Blessing Etim','painter',4.9,22,2500,96,-1.1,-1.1],['Chidi Nwosu','plumber',4.6,39,3000,187,.4,1.8],
  ['Grace Udo','electric',4.8,31,2500,121,-1.9,1.4],['Kemi Adeola','tailor',4.9,57,1500,264,1,.4],['Ibrahim Sani','ac',4.7,33,3500,143,2.4,1.7],['Femi Alade','electric',4.6,18,2000,74,-2.2,-2.1],['Yusuf Bello','tiler',4.8,26,3000,109,1.2,2.4],['Zainab Musa','hair',4.9,44,2500,205,1.3,-1],
  ['Emeka Okoro','plumber',4.8,29,2500,131,-1.8,-1.8],['Sola Adeyemi','carpenter',4.9,52,3000,220,-2.6,1.2],['Peter Edet','painter',4.5,14,2000,63,2.5,-2.1],['Hauwa Lawal','tailor',4.7,28,2000,118,-1.5,1.6],['Victor Ime','ac',4.8,20,3000,88,.2,-2],['Dayo Cole','tiler',4.6,12,2500,57,-2.9,1.7]];
const CL: [string, number, number, string, number][] = [['Ngozi Ade', 1, .4, 'now', 1], ['Daniel Osei', -1.7, 1.6, 'today', 1.8], ['Halima Sule', 2.2, -2, 'tomorrow', 1.4]];
const ASK: Record<string, string[]> = { electric: ['Sockets in the kitchen stopped working','Install two ceiling fans in a new flat','Changeover switch sparks when we use it'], plumber: ['Kitchen tap won’t stop dripping','Bathroom sink is blocked','Fit a new water heater'], carpenter: ['Wardrobe door came off its hinge','Build a TV shelf, about 2 metres','Bedroom door doesn’t lock'], hair: ['Knotless braids at home, medium','Wash and blow out for two people','Bridal hair on Saturday morning'], painter: ['Paint one bedroom, white','Repaint the front gate','Water stain on the ceiling'], ac: ['AC runs but the air isn’t cold','Service three units','AC is leaking water inside'], tailor: ['Take in two pairs of trousers','Sew native wear for a wedding','Replace a zip on a dress'], tiler: ['Replace five broken floor tiles','Tile a small bathroom','Regrout the kitchen floor'] };
const SAID = ['Came on time, explained the problem and left the place clean.', 'The price we agreed was the price I paid.', 'Quick and friendly. I’d book again.'];
const YABA = { lat: 6.5095, lng: 3.3711 };
const off = (n: number, e: number, at = YABA) => ({ lat: at.lat + n / 111, lng: at.lng + e / 110 });

export async function seedDemo(x: Ctx) {
  const { db } = x; const [{ n }] = await db.q(`select count(*)::int as n from users where demo`);
  if (!n) {
    const clients: string[] = [];
    for (const [i, [name, a, b]] of CL.entries()) { const p = off(a, b); clients.push((await db.q(`insert into users (phone, name, area, lat, lng, demo) values ($1,$2,'Yaba, Lagos',$3,$4,true) returning id`, [`+2340000001${String(i).padStart(3, '0')}`, name, p.lat, p.lng]))[0].id); }
    for (const [i, [name, trade, rating, count, fee, jobs, a, b]] of FX.entries()) {
      const p = off(a, b), t = catalog.trades.find((k) => k.key === trade)!;
      const [{ id }] = await db.q(`insert into users (phone, name, area, lat, lng, demo) values ($1,$2,'Yaba, Lagos',$3,$4,true) returning id`, [`+2340000000${String(i).padStart(3, '0')}`, name, p.lat, p.lng]);
      const img = new URL(`../demo-photos/${i}.png`, import.meta.url);
      const face = fs.existsSync(img) ? (await db.q(`insert into files (owner_id, kind, mime, bytes) values ($1,'face','image/png',$2) returning id`, [id, fs.readFileSync(img)]))[0].id : null;
      await db.q(`insert into fixers (user_id, trade, visit_fee, status, online, lat, lng, face_file, rating_sum, rating_count, jobs_done, approved_at, bio) values ($1,$2,$3,'approved',true,$4,$5,$6,$7,$8,$9,now(),$10)`, [id, trade, fee, p.lat, p.lng, face, Math.round(rating * count), count, jobs, `${t.name} in Yaba and nearby. Sample profile for the demo.`]);
      for (const [k, s] of t.services.entries()) await db.q('insert into services (fixer_id, name, price, pos) values ($1,$2,$3,$4)', [id, s.name, s.price, k]);
      for (let k = 0; k < 2; k++) { // two finished jobs, so profiles have real reviews behind them
        const s = t.services[k];
        const [j] = await db.q(`insert into jobs (client_id, trade, description, price, timing, scheduled_date, expires_at, area, address, lat, lng, status, fixer_id, start_code, pay_method, created_at, accepted_at, finished_at, paid_at) values ($1,$2,$3,$4,'now',current_date - 9,now(),'Yaba, Lagos','Sample address',$5,$6,'paid',$7,'0000','cash',now() - interval '9 days',now() - interval '9 days',now() - interval '9 days',now() - interval '9 days') returning id`, [clients[(i + k) % 3], trade, s.name, s.price, YABA.lat, YABA.lng, id]);
        await db.q('insert into reviews (job_id, client_id, fixer_id, stars, tags, comment, created_at) values ($1,$2,$3,$4,$5,$6, now() - interval \'9 days\')', [j.id, clients[(i + k) % 3], id, k ? 5 : 5, ['On time', 'Fair price'], SAID[(i + k) % 3]]);
      }
    }
  }
  await topUp(x);
  setInterval(() => void topUp(x).catch(() => {}), 60_000).unref();
}

/** Keep three open sample jobs in every trade, so a new Fixer always has something to answer. */
async function topUp(x: Ctx) {
  const clients = await x.db.q(`select id, name, lat, lng from users where demo and phone like '+2340000001%' order by phone`);
  for (const t of catalog.trades) for (const [i, c] of clients.entries()) {
    const text = ASK[t.key][i]; const [has] = await x.db.q(`select 1 from jobs where client_id = $1 and trade = $2 and status = 'open' and expires_at > now()`, [c.id, t.key]); if (has) continue;
    const w = timing(CL[i][3]);
    await x.db.q(`insert into jobs (client_id, trade, description, price, timing, scheduled_date, expires_at, area, address, lat, lng, start_code) values ($1,$2,$3,$4,$5,$6,$7,'Yaba, Lagos','12 Sample Street, Yaba',$8,$9,$10)`, [c.id, t.key, text, Math.round((t.base * CL[i][4]) / 500) * 500, CL[i][3], w.date, w.expires, c.lat, c.lng, digits(4)]);
  }
}

export function demoHooks(x: Ctx): Ctx['after'] {
  const { db } = x, user = async (id: string) => (await db.q<J.User>('select * from users where id = $1', [id]))[0];
  const later = (ms: number, f: () => Promise<unknown>) => { setTimeout(() => void f().catch((e) => x.log.info({ why: e.message }, 'demo step skipped')), ms).unref(); };
  const say = async (from: string, client: string, fixer: string, text: string) => {
    const [t] = await db.q('insert into threads (client_id, fixer_id) values ($1,$2) on conflict (client_id, fixer_id) do update set last_at = now() returning id', [client, fixer]);
    const [m] = await db.q('insert into messages (thread_id, sender_id, body) values ($1,$2,$3) returning id, created_at as at', [t.id, from, text]);
    x.emit(from === client ? fixer : client, 'message', { thread: t.id, id: m.id, me: false, text, at: m.at });
  };
  const speed = Number(process.env.DEMO_SPEED || 1), s = (n: number) => (n * 1000) / speed;
  return (event, id) => {
    if (event === 'submitted') return later(s(6), () => approve(x, id));
    if (event === 'offer') return later(s(2.5), async () => { const [o] = await db.q('select o.*, j.client_id from offers o join jobs j on j.id = o.job_id where o.id = $1', [id]); const c = await user(o.client_id); if (c.demo) await J.answerOffer(x, c, id, true); });
    later(0, async () => {
      const [j] = await db.q('select * from jobs where id = $1', [id]); const client = await user(j.client_id), fixer = j.fixer_id ? await user(j.fixer_id) : null;
      if (event === 'job') {
        // Move sample fixers to wherever the person trying the demo says they are.
        const team = await db.q(`select f.user_id from fixers f join users u on u.id = f.user_id where u.demo and f.trade = $1 and ($2::uuid is null or f.user_id = $2) order by u.phone limit 3`, [j.trade, j.direct_fixer]);
        for (const [i, f] of team.entries()) { const p = off([.9, -1.7, 2.1][i], [.8, 1.3, -1.8][i], { lat: j.lat, lng: j.lng }); await db.q('update fixers set lat = $2, lng = $3 where user_id = $1', [f.user_id, p.lat, p.lng]); later(s([1.5, 3, 5][i]), async () => J.makeOffer(x, await user(f.user_id), id, j.direct_fixer ? j.price : Math.max(500, Math.round((j.price * [1, 1.25, 0.95][i]) / 500) * 500))); }
      } else if (event === 'accepted' && fixer?.demo) {
        later(s(2), () => say(fixer.id, client.id, fixer.id, 'Good day. I’m on my way with my tools.'));
        if (j.status === 'booked') later(s(4), () => J.step(x, fixer, id, 'on_way'));
        const [f] = await db.q('select lat, lng from fixers where user_id = $1', [fixer.id]);
        for (let i = 1; i <= 6; i++) later(s(5 + i * 2), async () => { const at = { lat: f.lat + ((j.lat - f.lat) * i) / 6, lng: f.lng + ((j.lng - f.lng) * i) / 6 }; await db.q('update fixers set lat = $2, lng = $3 where user_id = $1', [fixer.id, at.lat, at.lng]); x.emit(client.id, 'fixer_at', { id, ...at }); });
        later(s(18), () => J.step(x, fixer, id, 'arrived'));
      } else if (event === 'arrived') {
        if (fixer?.demo) later(s(9), () => J.step(x, fixer, id, 'working', j.start_code));
        if (client.demo) later(s(1), () => say(client.id, client.id, fixer!.id, `Welcome. My start code is ${j.start_code}.`));
      } else if (event === 'working' && fixer?.demo) later(s(10), () => J.step(x, fixer, id, 'finished'));
      else if (event === 'finished' && client.demo) later(s(2), () => J.pay(x, client, id, 'cash'));
      else if (event === 'cash' && fixer?.demo) later(s(2.5), () => J.confirmCash(x, fixer, id));
    });
  };
}
