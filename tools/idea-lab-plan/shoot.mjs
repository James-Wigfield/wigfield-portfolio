/* ============================================================================
   IDEA LAB · PLAN — quick full-page screenshots while building
     node tools/idea-lab-plan/shoot.mjs [outDir] [themes] [widths]
     e.g. node tools/idea-lab-plan/shoot.mjs tools/idea-lab-plan/out/dev jade,arcade 1440,390
   Reduced motion is emulated so every figure is drawn in its finished state.
   ========================================================================== */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';

const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.SITE_URL || 'http://localhost:5197';
const OUT = path.resolve(process.argv[2] || 'tools/idea-lab-plan/out/dev');
const THEMES = (process.argv[3] || 'jade,arcade').split(',');
const WIDTHS = (process.argv[4] || '1440,390').split(',').map(Number);
const SUB = process.env.SUB || '';
fs.mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--no-sandbox', '--hide-scrollbars'] });
for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const page = await browser.newPage();
    const logs = [];
    page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) logs.push(m.text()); });
    page.on('pageerror', (e) => logs.push(`pageerror ${e.message}`));
    await page.setViewport({ width, height: 900 });
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.evaluateOnNewDocument((t) => {
      sessionStorage.setItem('portal_auth', JSON.stringify({ token: 'mock-session-token', key: 'wiggy1', issued_at: new Date().toISOString() }));
      try { localStorage.setItem('portal:theme', t); } catch { /* */ }
    }, theme);
    await page.goto(`${BASE}/portal/idea-lab-plan${SUB ? `/${SUB}` : ''}`, { waitUntil: 'networkidle0', timeout: 120000 });
    await page.waitForSelector('.ilp-ch', { timeout: 20000 });
    await new Promise((r) => setTimeout(r, 900));
    const m = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, hs: document.documentElement.scrollWidth > window.innerWidth + 1, sw: document.documentElement.scrollWidth }));
    // a full-page shot taller than ~16k px repeats itself in Edge: shoot in chunks
    const CH = 6000;
    const files = [];
    for (let y = 0, i = 0; y < m.h; y += CH, i += 1) {
      const file = path.join(OUT, `${theme}-${width}-${String(i).padStart(2, '0')}.png`);
      await page.screenshot({ path: file, clip: { x: 0, y, width, height: Math.min(CH, m.h - y) }, captureBeyondViewport: true });
      files.push(file);
    }
    console.log(`${theme}-${width}: ${files.length} chunks  height ${m.h}  hscroll ${m.hs} (${m.sw})  console ${logs.length}`);
    logs.slice(0, 6).forEach((l) => console.log('   ', l.slice(0, 220)));
    await page.close();
  }
}
await browser.close();
