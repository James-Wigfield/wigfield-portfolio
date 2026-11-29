/* Screenshots of every board and sub-view (not just each tab's default view),
   for review and for the critic pass.
     node tools/house-horror-plan/board-shots.mjs [theme] [width] [outDir]   (dev server on :5194) */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const [theme = 'jade', width = '1440', outArg] = process.argv.slice(2);
const OUT = path.resolve(outArg || path.join(HERE, 'out', 'boards'));
fs.mkdirSync(OUT, { recursive: true });
const BASE = process.env.SITE_URL || 'http://localhost:5194';
const ROUTE = '/portal/house-horror-plan';

const browser = await puppeteer.launch({ executablePath: 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless: 'new', args: ['--use-angle=d3d11'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument((th) => {
  sessionStorage.setItem('portal_auth', JSON.stringify({ token: 'mock-session-token', key: 'wiggy1', issued_at: new Date().toISOString() }));
  localStorage.setItem('portal:theme', th);
}, theme);
await page.setViewport({ width: Number(width), height: 1000, deviceScaleFactor: 1 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const seg = (label) => page.evaluate((l) => {
  const b = [...document.querySelectorAll('.hhp-seg button')].find((x) => x.textContent.trim() === l);
  if (b) b.click();
}, label);
const shot = async (name) => {
  await page.evaluate(() => Promise.all([...document.images].map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = r; im.onerror = r; })))));
  await sleep(350);
  const el = await page.$('.hhp-panel');
  await el.screenshot({ path: path.join(OUT, `${theme}-${width}-${name}.png`) });
};

const plan = [
  ['', [['pitch', []]]],
  ['night', [['night-loop', []], ['night-5', ['5']], ['creature', ['The Understudy']], ['verbs', ['Verbs']]]],
  ['look', [['frame-play', []], ['frame-hide', ['Hiding']], ['frame-title', ['Title']], ['proof-key', ['Look test']], ['proof-inside', ['The den']], ['proof-landing', ['The landing']], ['sound', ['Sound']]]],
  ['house', [['board-openings', []], ['board-routes', ['Its routes']], ['board-hide', ['Hiding']], ['pipeline', ['Pipeline']]]],
  ['build', [['build-slice', []], ['build-milestones', ['Risks']], ['build-calls', ['Your calls']]]],
  ['more', [['idea-penthouse', []], ['idea-music', ['House music']], ['idea-palace', ['Memory palace']]]],
];
for (const [tab, views] of plan) {
  await page.goto(`${BASE}${ROUTE}${tab ? `/${tab}` : ''}`, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.hhp-head__hook');
  for (const [name, clicks] of views) {
    for (const c of clicks) { await seg(c); await sleep(120); }
    await shot(name);
  }
}
await browser.close();
console.log('wrote', fs.readdirSync(OUT).filter((f) => f.startsWith(`${theme}-${width}`)).length, 'shots to', OUT);
