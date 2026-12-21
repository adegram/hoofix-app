// Draws the app icon, splash, artwork and demo portraits as PNG files. Run: node design/make-assets.mjs (needs website packages installed)
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const sharp = createRequire(new URL('../website/package.json', import.meta.url))('sharp');
const src = fs.readFileSync(new URL('./parts.mjs', import.meta.url), 'utf8');
const a = src.indexOf('const limb='), b = src.indexOf("page({file:'Room.dc.html'");
const { rooms } = await import('data:text/javascript,' + encodeURIComponent(src.slice(a, b) + '\nexport {rooms};'));
const out = (p) => { const u = new URL('../' + p, import.meta.url); fs.mkdirSync(new URL('.', u), { recursive: true }); return fileURLToPath(u); };
const png = (svg, p, w) => sharp(Buffer.from(svg), { density: 300 }).resize(w, w).png({ compressionLevel: 9, palette: true }).toFile(out(p));
const jobs = [];
for (const [k, s] of Object.entries(rooms)) { const v = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" width="300" height="300">${s}</svg>`; jobs.push(png(v, `mobile/assets/rooms/${k}.png`, 780)); fs.writeFileSync(out(`website/public/rooms/${k}.svg`), v); }

const nut = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s / 24})"><path fill-rule="evenodd" fill="${c}" d="M7.2 1.8h9.6L22.5 12l-5.7 10.2H7.2L1.5 12zM12 6.8a5.2 5.2 0 1 0 0 10.4 5.2 5.2 0 0 0 0-10.4z"/></g>`;
const mark = (size, c, scale = 1, bg = '') => { const s = size * 0.43 * scale, gap = size * 0.005 * scale, x = size / 2 - s - gap / 2, y = size / 2 - s / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${bg ? `<rect width="${size}" height="${size}" fill="${bg}"/>` : ''}${nut(x, y, s, c)}${nut(x + s + gap, y, s, c)}</svg>`; };
const O = '#FF6B2C', PL = '#3A1236';
jobs.push(sharp(Buffer.from(mark(1024, O, 1, PL))).flatten({ background: PL }).png().toFile(out('mobile/assets/icon.png')), // the App Store refuses icons with transparency
  png(mark(1024, O, 0.68), 'mobile/assets/adaptive-icon.png', 1024), png(mark(1024, '#FFFFFF', 0.68), 'mobile/assets/monochrome-icon.png', 1024), png(mark(512, O), 'mobile/assets/splash.png', 512), png(mark(96, '#FFFFFF'), 'mobile/assets/notification.png', 96), png(mark(64, O, 1, PL), 'mobile/assets/favicon.png', 64),
  png(mark(180, O, 1, PL), 'website/public/apple-touch-icon.png', 180), png(mark(512, O, 1, PL), 'docs/store/play-icon-512.png', 512));
fs.writeFileSync(out('website/public/favicon.svg'), mark(64, O, 1, PL));

const S = 'M25 33c-2-15 6-21 15-21s17 6 15 21c-3-8-8-10-15-10s-12 2-15 10z';
const back = { afro: 'M40 5c15 0 24 10 23 24S53 49 40 49 16 43 17 29 25 5 40 5z', bun: 'M40 1a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', long: 'M22 60V30c0-13 8-19 18-19s18 6 18 19v30z' };
const front = { short: S, afro: S, bun: S, long: S, hard: 'M24 27c0-12 7-18 16-18s16 6 16 18h4v4.5H20V27z', cap: 'M25 25c0-11 6-16 15-16s15 5 15 16l10 1.5v3H25z', wrap: 'M24 30C20 14 29 5 42 5s20 10 14 25c-4-6-9-8-16-8s-12 2-16 8z', kufi: 'M26 27V17c0-4 6-6 14-6s14 2 14 6v10c-4-2.5-9-3.5-14-3.5S30 24.5 26 27z' };
const skins = [['#7A4A2E', '#643A22'], ['#5B3522', '#472817'], ['#96603D', '#7C4D2F']];
const face = (q) => { const [sk, sh] = skins[q.s || 0], own = ['hard', 'cap', 'wrap', 'kufi'].includes(q.k); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80" width="80" height="80"><rect width="80" height="80" fill="${q.bg}"/>${back[q.k] ? `<path d="${back[q.k]}" fill="#24151A"/>` : ''}<path d="M8 82c0-19 13-27 32-27s32 8 32 27z" fill="${q.sh}"/><path d="M33 44h14v13c-2 5-12 5-14 0z" fill="${sh}"/><ellipse cx="40" cy="34" rx="14.5" ry="17" fill="${sk}"/><circle cx="25.5" cy="36" r="3" fill="${sh}"/><circle cx="54.5" cy="36" r="3" fill="${sh}"/><circle cx="34.5" cy="34" r="1.7" fill="#1E1420"/><circle cx="45.5" cy="34" r="1.7" fill="#1E1420"/><path d="M34.5 41.5c2.5 3.5 8.5 3.5 11 0" fill="none" stroke="#1E1420" stroke-width="1.8" stroke-linecap="round"/><path d="${front[q.k]}" fill="${own ? q.t || O : '#24151A'}"/></svg>`; };
const logic = fs.readFileSync(new URL('./app-logic.js', import.meta.url), 'utf8');
[...logic.slice(logic.indexOf('const FX'), logic.indexOf('].map((a, i)')).matchAll(/(\{ k: [^}]+\})/g)].forEach((m, i) => { const q = new Function('return ' + m[1])(); jobs.push(png(face(q), `server/demo-photos/${i}.png`, 320)); if (i === 0) fs.writeFileSync(out('website/public/tunde.svg'), face(q)); });
await Promise.all(jobs); console.log('made', jobs.length, 'images');
