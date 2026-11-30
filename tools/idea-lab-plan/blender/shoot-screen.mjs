/* ============================================================================
   IDEA LAB · PLAN — step 2 of the specimen hero: shoot mock screen A (the
   made-up bakery's "shop list") from the live page at 3×, headless Edge.
     node tools/idea-lab-plan/blender/shoot-screen.mjs [out.png]
   Needs the dev server (SITE_URL, default http://localhost:5197).
   The PNG becomes the phone's screen texture in proof_hero.py.
   ========================================================================== */
import puppeteer from 'puppeteer-core';
import path from 'node:path';
import fs from 'node:fs';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.SITE_URL || 'http://localhost:5197';
const OUT = path.resolve(process.argv[2] || 'tools/idea-lab-plan/out/screen-a.png');
fs.mkdirSync(path.dirname(OUT), { recursive: true });

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--hide-scrollbars'] });
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 1000, deviceScaleFactor: 3 });
await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
await page.evaluateOnNewDocument(() => {
  sessionStorage.setItem('portal_auth', JSON.stringify({ token: 'mock-session-token', key: 'wiggy1', issued_at: new Date().toISOString() }));
  try { localStorage.setItem('portal:theme', 'jade'); } catch { /* */ }
});
await page.goto(`${BASE}/portal/idea-lab-plan/specimen`, { waitUntil: 'networkidle0', timeout: 120000 });
await page.waitForSelector('.ilp-sheet .prf-list');
const el = await page.evaluateHandle(() => document.querySelector('.ilp-sheet .prf-list').closest('.ilp-phone__screen'));
await el.scrollIntoView();
await new Promise((r) => setTimeout(r, 600));
await el.screenshot({ path: OUT });
const box = await el.boundingBox();
console.log(`${OUT}  ${Math.round(box.width * 3)} × ${Math.round(box.height * 3)}`);
await browser.close();
