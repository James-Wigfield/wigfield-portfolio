/* ============================================================================
   IDEA LAB · PLAN (rev E) — shoot the made-up specimen's app screens to WebP,
   so the site mock-ups in chapter 02 embed real pictures of an idea, not CSS
   boxes. Headless Edge at 3×, square corners like a phone screenshot.
     npx vite --port 5199 --strictPort                       (another terminal)
     SITE_URL=http://localhost:5199 node tools/idea-lab-plan/shoot-specimen.mjs [--png outDir]
   Writes specimen/shot-list.webp and shot-tray.webp in the
   module; --png also writes lossless PNGs (the Blender device renders use them).
   ========================================================================== */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MOD = path.resolve(HERE, '..', '..', 'src/components/portal/modules/idea-lab-plan/specimen');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.SITE_URL || 'http://localhost:5199';
const pngAt = process.argv.indexOf('--png');
const PNG = pngAt > 0 ? path.resolve(process.argv[pngAt + 1]) : null;
if (PNG) fs.mkdirSync(PNG, { recursive: true });

const SHOTS = [
  { name: 'shot-list', sel: '.prf-list', box: '.ilp-phone__screen' },
  { name: 'shot-tray', sel: '.prf-tray', box: '.ilp-phone__screen' },
];

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 3 });
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.evaluateOnNewDocument(() => {
  sessionStorage.setItem('portal_auth', JSON.stringify({ token: 'mock-session-token', key: 'wiggy1', issued_at: new Date().toISOString() }));
  try { localStorage.setItem('portal:theme', 'jade'); } catch { /* */ }
});
await page.goto(`${BASE}/portal/idea-lab-plan/specimen`, { waitUntil: 'networkidle0', timeout: 120000 });
await page.addStyleTag({ content: '.portal__topbar{display:none!important} .ilp-phone__screen,.ilp-tablet__screen{border-radius:0!important}' });
for (const s of SHOTS) {
  await page.waitForSelector(`.ilp-sheet ${s.sel}`);
  const el = await page.evaluateHandle((sel, box) => document.querySelector(`.ilp-sheet ${sel}`).closest(box), s.sel, s.box);
  await el.scrollIntoView();
  await new Promise((r) => setTimeout(r, 500));
  const out = path.join(MOD, `${s.name}.webp`);
  await el.screenshot({ path: out, type: 'webp', quality: 88 });
  if (PNG) await el.screenshot({ path: path.join(PNG, `${s.name}.png`) });
  const b = await el.boundingBox();
  console.log(`${out}  ${Math.round(b.width * 3)} × ${Math.round(b.height * 3)}  ${Math.round(fs.statSync(out).size / 1024)} KB`);
}
await browser.close();
