/* ============================================================================
   SECOND BREATH · PLAN — headless check of /portal/house-horror-plan
   (puppeteer-core + local Edge, seeded through the portal gate)
   ----------------------------------------------------------------------------
     npx vite --port 5194 --strictPort      (in another terminal)
     node tools/house-horror-plan/page-check.mjs [outDir]
     SITE_URL=http://localhost:5173 node tools/house-horror-plan/page-check.mjs

   Checks: every tab renders with its hook and deep link; the prompt drawer
   opens; Copy puts the exact build-prompt.md text on the clipboard (collapsed
   and in the editor); the look-test stills load; every sub-view switches; each
   board's markers match its notes; the house board draws all 53 openings and
   every layer; no horizontal page scroll at 390 px; nothing clipped at the
   right edge; no SVG text under 8 px at 390; no left-border callouts; zero
   console errors/warnings; screenshots of every tab in 3 themes × 1440/390.
   ========================================================================== */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..');
const MOD = path.join(REPO, 'src/components/portal/modules/house-horror-plan');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.SITE_URL || 'http://localhost:5194';
const ROUTE = '/portal/house-horror-plan';
const OUT = path.resolve(process.argv[2] || path.join(HERE, 'out', 'shots'));
fs.mkdirSync(OUT, { recursive: true });

const PROMPT = fs.readFileSync(path.join(MOD, 'build-prompt.md'), 'utf8').replace(/\r\n/g, '\n');
const { TABS: TAB_DEFS, FRAMES, PROOF, IDEAS, KEY_ART, NIGHTS } = await import(pathToFileURL(path.join(MOD, 'content.js')).href);
const TABS = TAB_DEFS.map((t) => t.id);
const THEMES = ['jade', 'coral', 'arcade'];

const fails = [];
const ok = (cond, label, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra !== '' ? `  — ${extra}` : ''}`);
  if (!cond) fails.push(label);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// the shipped prompt and words must not carry the street address or real security details
{
  const shipped = fs.readdirSync(MOD).filter((f) => /\.(js|jsx|md|css)$/.test(f)).map((f) => fs.readFileSync(path.join(MOD, f), 'utf8')).join('\n');
  // the street and suburb are checked by hash, so this public file never spells them out
  const { createHash } = await import('node:crypto');
  const ADDRESS = new Set(['fad68de0366cdcbb', '9d951422e4fd2c8a']);
  const words = new Set(shipped.toLowerCase().match(/[a-z]{4,}/g) || []);
  const hits = [...words].filter((w) => ADDRESS.has(createHash('sha256').update(w).digest('hex').slice(0, 16)));
  const banned = [...hits, ...(shipped.match(/alarm code|spare key|deadlock|meter box|lake side|lakeside/gi) || [])];
  // the prompt must carry the plan's Night 2 beats by reference, and the page must not list the sealed ones
  ok(NIGHTS.find((n) => n.slice)?.sealed === 3, 'Night 2 keeps three beats sealed off the page');
  ok(banned.length === 0, 'no address or real security details in the shipped module', banned.slice(0, 4).join(', '));
}

const browser = await puppeteer.launch({
  executablePath: EDGE,
  headless: 'new',
  args: ['--use-angle=d3d11', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1440,1000'],
});
const ctx = browser.defaultBrowserContext();
await ctx.overridePermissions(BASE, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);

const consoleIssues = [];
async function open(theme, width) {
  const page = await browser.newPage();
  page.on('console', (m) => {
    const t = m.type();
    if (t === 'error' || t === 'warn' || t === 'warning') {
      const text = m.text();
      if (!/\[vite\]|Download the React DevTools/.test(text)) consoleIssues.push(`${theme}@${width}: ${text}`);
    }
  });
  page.on('pageerror', (e) => consoleIssues.push(`${theme}@${width}: pageerror ${e.message}`));
  await page.evaluateOnNewDocument((th) => {
    sessionStorage.setItem('portal_auth', JSON.stringify({ token: 'mock-session-token', key: 'wiggy1', issued_at: new Date().toISOString() }));
    localStorage.setItem('portal:theme', th);
  }, theme);
  await page.setViewport({ width, height: width < 600 ? 860 : 1000, deviceScaleFactor: 1 });
  return page;
}

const clickSeg = (page, scope, label) => page.evaluate((s, l) => {
  const b = [...document.querySelectorAll(`${s} .hhp-seg button`)].find((x) => x.textContent.trim() === l);
  if (b) b.click();
  return !!b;
}, scope, label);

const imagesLoaded = (page) => page.evaluate(() => Promise.all([...document.images].map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = r; im.onerror = r; })))));

// ── functional run (jade, 1440) ────────────────────────────────────────────
{
  const page = await open('jade', 1440);
  await page.goto(BASE + ROUTE, { waitUntil: 'networkidle0' });
  await page.waitForSelector('.hhp-tabs');

  for (const id of TABS) {
    await page.click(`#hhp-tab-${id}`);
    await page.waitForFunction((n) => document.querySelector('.hhp-head__n')?.textContent === n, { timeout: 5000 }, String(TABS.indexOf(id) + 1).padStart(2, '0')).catch(() => {});
    const hook = await page.$eval('.hhp-head__hook', (el) => el.textContent.trim()).catch(() => '');
    const url = await page.evaluate(() => location.pathname);
    ok(hook.length > 10, `tab ${id} renders a hook`, hook.slice(0, 60));
    ok(id === 'pitch' ? url === ROUTE : url === `${ROUTE}/${id}`, `tab ${id} deep link`, url);
  }

  await page.goto(`${BASE}${ROUTE}/house`, { waitUntil: 'networkidle0' });
  ok(await page.$eval('[aria-selected="true"]', (el) => el.id) === 'hhp-tab-house', 'deep link /house selects the tab');

  // prompt drawer + copy
  ok(await page.$eval('#hhp-prompt-body', (el) => el.hidden), 'prompt drawer starts closed');
  await page.click('.hhp-copy');
  await sleep(250);
  const norm = (t) => t.replace(/\r\n/g, '\n');
  let clip = norm(await page.evaluate(() => navigator.clipboard.readText()));
  ok(clip === PROMPT, 'Copy (collapsed) puts the exact prompt on the clipboard', `${clip.length}/${PROMPT.length} chars`);
  ok((await page.$eval('.hhp-copy', (el) => el.textContent)).includes('Copied'), 'Copy button confirms');
  await page.evaluate(() => navigator.clipboard.writeText(''));
  await page.click('.hhp-prompt__toggle');
  await sleep(200);
  ok(!(await page.$eval('#hhp-prompt-body', (el) => el.hidden)), 'prompt drawer opens');
  const lines = await page.$$eval('.hhp-editor__line', (els) => els.length);
  ok(lines === PROMPT.split('\n').length, 'editor shows every prompt line', `${lines}`);
  await page.click('.hhp-editor__copy');
  await sleep(250);
  clip = norm(await page.evaluate(() => navigator.clipboard.readText()));
  ok(clip === PROMPT, 'Copy (in editor) puts the exact prompt on the clipboard');
  await page.screenshot({ path: path.join(OUT, 'prompt-open-1440.png') });
  await page.click('.hhp-prompt__toggle');

  // pitch: key art + its markers
  await page.click('#hhp-tab-pitch');
  await page.waitForSelector('.hhp-board--key img');
  await imagesLoaded(page);
  ok(await page.$eval('.hhp-board--key img', (el) => el.naturalWidth) === 1600, 'key art (look test) loads');
  ok(await page.$$eval('.hhp-board--key .hhp-mark', (e) => e.length) === KEY_ART.marks.length, 'key art markers match its notes');
  await page.click('.hhp-fold__head');
  ok(await page.$$eval('.hhp-fold__why', (e) => e.length) === 1, 'a big call opens to its reason');

  // night: three parts, five nights
  await page.click('#hhp-tab-night');
  await page.waitForSelector('.hhp-art--curve');
  for (const n of [1, 3, 4, 5, 2]) {
    await clickSeg(page, '.hhp-board--curve', `${n}`);
    await sleep(80);
  }
  ok((await page.$eval('.hhp-split--night .hhp-micro', (el) => el.textContent)).includes('Night 2'), 'night selector switches the curve');
  ok(await page.$$eval('.hhp-board--curve .hhp-mark--small', (e) => e.length) === await page.$$eval('.hhp-events li:not(.hhp-events__sealed)', (e) => e.length), 'curve pins match the event list');
  ok(await page.$$eval('.hhp-art--curve path', (e) => e.length) >= 6, 'the other nights draw as faint lines');
  await clickSeg(page, '.hhp-tab', 'The Understudy');
  await page.waitForSelector('.hhp-board .hhp-overlay');
  await imagesLoaded(page);
  ok(await page.$eval('.hhp-board .hhp-plate', (el) => el.naturalWidth) === 1600, 'silhouette sheet plate loads');
  ok(await page.$$eval('.hhp-ruled--rules li', (e) => e.length) === 6, 'the creature shows its six rules');
  await clickSeg(page, '.hhp-tab', 'Verbs');
  ok(await page.$$eval('.hhp-verbs li', (e) => e.length) >= 10, 'verbs view lists the verbs');

  // look & sound: frames, proof, sound
  await page.click('#hhp-tab-look');
  await page.waitForSelector('.hhp-board .hhp-overlay');
  await imagesLoaded(page);
  ok(await page.$eval('.hhp-board .hhp-plate', (el) => el.naturalWidth) === 1600, 'in-play plate loads');
  for (const f of FRAMES) {
    await clickSeg(page, '.hhp-board', f.label);
    await sleep(120);
    await imagesLoaded(page);
    const n = await page.$$eval('.hhp-board .hhp-mark', (e) => e.length);
    ok(n === f.marks.length, `frame ${f.id} draws with ${f.marks.length} markers`, n);
    ok(await page.$eval('.hhp-board .hhp-plate', (el) => el.naturalWidth) === 1600, `frame ${f.id} plate loads`);
  }
  await clickSeg(page, '.hhp-tab', 'Look test');
  const sheet = await page.$$eval('.hhp-contact button', (e) => e.length);
  ok(sheet === PROOF.views.length, 'look test contact sheet shows every frame', sheet);
  for (let i = 0; i < PROOF.views.length; i++) {
    await page.evaluate((k) => document.querySelectorAll('.hhp-contact button')[k].click(), i);
    await sleep(120);
    await imagesLoaded(page);
    ok(await page.$eval('.hhp-board .hhp-still', (el) => el.naturalWidth) === 1600, `look test "${PROOF.views[i].id}" loads`);
  }
  await clickSeg(page, '.hhp-tab', 'Sound');
  ok(await page.$$eval('.hhp-score__row', (e) => e.length) >= 7, 'sound score draws its lanes');

  // house: the board and its layers, the pipeline
  await page.click('#hhp-tab-house');
  await page.waitForSelector('.hhp-art--board');
  const openings = await page.$$eval('.hhp-art--wide [data-opening]', (e) => e.length);
  ok(openings === 53, 'house board draws all 53 openings', openings);
  for (const l of ['Its routes', 'Hiding', 'Openings']) {
    ok(await clickSeg(page, '.hhp-board--house', l), `board layer "${l}" switches`);
    await sleep(80);
  }
  ok(await page.$$eval('.hhp-art--tall [data-opening]', (e) => e.length) > 15, 'the phone board draws one floor');
  await page.screenshot({ path: path.join(OUT, 'board-1440.png') });
  await clickSeg(page, '.hhp-tab', 'Pipeline');
  ok(await page.$$eval('.hhp-flowmap li', (e) => e.length) >= 6, 'pipeline view draws its flow');

  // build: gantt + three parts
  await page.click('#hhp-tab-build');
  await page.waitForSelector('.hhp-gantt');
  ok(await page.$$eval('.hhp-gantt__row', (e) => e.length) === 8, 'milestone chart shows M0–M7');
  await clickSeg(page, '.hhp-tab', 'Risks');
  await clickSeg(page, '.hhp-tab', 'Your calls');
  ok(await page.$$eval('.hhp-qs li', (e) => e.length) >= 6, 'your calls list questions with recommendations');

  // more: three ideas, each with a picture
  await page.click('#hhp-tab-more');
  for (const idea of IDEAS) {
    await clickSeg(page, '.hhp-tab', idea.label);
    await sleep(80);
    await imagesLoaded(page);
    ok(await page.$$eval('.hhp-board .hhp-art, .hhp-board .hhp-plate', (e) => e.length) === 1 && (await page.$eval('.hhp-idea__hook', (el) => el.textContent)) === idea.hook, `idea "${idea.id}" shows its picture and words`);
    if (idea.id === 'penthouse') ok(await page.$eval('.hhp-board .hhp-plate', (el) => el.naturalWidth) === 1600, 'the Level 88 render loads');
  }

  // no tone-coloured left-border callouts in the module
  const callouts = await page.evaluate(() => [...document.querySelectorAll('.hhp *')].filter((el) => {
    const s = getComputedStyle(el);
    return parseFloat(s.borderLeftWidth) >= 2 && s.borderLeftStyle !== 'none' && parseFloat(s.borderRightWidth) === 0;
  }).length);
  ok(callouts === 0, 'no left-border callout boxes', callouts);
  await page.close();
}

// ── screenshots: 3 themes × 1440/390, every tab ────────────────────────────
for (const theme of THEMES) {
  for (const width of [1440, 390]) {
    const page = await open(theme, width);
    for (const id of TABS) {
      await page.goto(`${BASE}${ROUTE}${id === 'pitch' ? '' : `/${id}`}`, { waitUntil: 'networkidle0' });
      await page.waitForSelector('.hhp-head__hook');
      await imagesLoaded(page);
      await sleep(450);
      if (width === 390) {
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        ok(overflow <= 1, `${theme} ${id} @390 no horizontal scroll`, overflow);
        const poke = await page.evaluate(() => {
          const scroller = (el) => {
            for (let p = el.parentElement; p; p = p.parentElement) {
              const o = getComputedStyle(p).overflowX;
              if (o === 'auto' || o === 'scroll') return true;
            }
            return false;
          };
          // an SVG clips its own children, so test the svg box, not what it draws past its viewBox
          return [...document.querySelectorAll('.hhp-tab *')]
            .filter((el) => !(el.ownerSVGElement))
            .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1 && !scroller(el))
            .map((el) => el.className?.baseVal ?? el.className).slice(0, 4);
        });
        ok(poke.length === 0, `${theme} ${id} @390 nothing clipped at the right edge`, poke.join(','));
        const tiny = await page.evaluate(() => [...document.querySelectorAll('.hhp-tab svg text')]
          .filter((t) => {
            const r = t.getBoundingClientRect();
            if (!t.textContent.trim() || r.height === 0) return false;
            return r.height < 8;
          })
          .map((t) => t.textContent.trim()).slice(0, 4));
        ok(tiny.length === 0, `${theme} ${id} @390 no SVG text under 8 px`, tiny.join(' | '));
      }
      const el = await page.$('.hhp');
      await el.screenshot({ path: path.join(OUT, `${theme}-${id}-${width}.png`) });
    }
    await page.close();
  }
}

ok(consoleIssues.length === 0, 'zero console errors / warnings', consoleIssues.slice(0, 5).join(' | '));
await browser.close();
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL PASS');
process.exit(fails.length ? 1 : 0);
