// Turns the app screenshots from the browser tests into the website's pictures. Run after `cd e2e && node run.mjs client fixer`.
import fs from 'node:fs'; import { createRequire } from 'node:module'; import { fileURLToPath } from 'node:url';
const sharp = createRequire(new URL('../website/package.json', import.meta.url))('sharp'), at = (p) => fileURLToPath(new URL(p, import.meta.url));
fs.mkdirSync(at('../website/public/screens'), { recursive: true });
await Promise.all(['welcome', 'home', 'fixer', 'track', 'offers', 'work', 'request', 'earnings'].map((n) => sharp(at(`../e2e/out/${n}.png`)).resize(780).webp({ quality: 82 }).toFile(at(`../website/public/screens/${n}.webp`))));
