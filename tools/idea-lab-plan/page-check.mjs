/* ============================================================================
   IDEA LAB · PLAN — headless check of /portal/idea-lab-plan
   (puppeteer-core + local Edge, seeded through the portal gate like
   tools/dev-setup/page-check.mjs: a mock portal_auth session + portal:theme)
   ----------------------------------------------------------------------------
     npx vite --port 5197 --strictPort          (in another terminal)
     node tools/idea-lab-plan/page-check.mjs [outDir]
     SITE_URL=http://localhost:5173 node tools/idea-lab-plan/page-check.mjs

   Checks: all ten chapters render in jade / coral / arcade at 1440 and 390,
   no horizontal page scroll, nothing pokes past the right edge, no SVG text
   under 8 px, the format's own rules on this page (every chapter opens with
   a picture, text blocks ≤ 40 words and never two in a row), no coloured
   left-border callouts, the decision picker (pick, note, reload, clear,
   ledger, prompt copy carries the picks), storage blocked still renders,
   the rail + deep links, every figure builds itself on scroll with motion
   on, zero console errors/warnings. Screenshots in chunks (Edge repeats a
   full-page shot past ~16k px).
   ========================================================================== */
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const REPO = path.resolve(HERE, '..', '..');
const MOD = path.join(REPO, 'src/components/portal/modules/idea-lab-plan');
const EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const BASE = process.env.SITE_URL || 'http://localhost:5197';
const ROUTE = '/portal/idea-lab-plan';
const OUT = path.resolve(process.argv[2] || path.join(HERE, 'out', 'shots'));
const THEMES = ['jade', 'coral', 'arcade'];
const WIDTHS = [1440, 390];
const CHAPTERS = ['idea', 'workflow', 'site', 'capture', 'format', 'reading', 'kit', 'data', 'privacy', 'skill', 'build', 'specimen'];
fs.mkdirSync(OUT, { recursive: true });
const PROMPT = fs.readFileSync(path.join(MOD, 'build-prompt.md'), 'utf8').replace(/\r\n/g, '\n');

const fails = [];
const ok = (cond, label, extra = '') => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${extra !== '' ? `  — ${extra}` : ''}`);
  if (!cond) fails.push(label);
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: EDGE, headless: 'new', args: ['--hide-scrollbars'] });
await browser.defaultBrowserContext().overridePermissions(BASE, ['clipboard-read', 'clipboard-write', 'clipboard-sanitized-write']);
const consoleMsgs = [];

async function open({ theme = 'jade', width = 1440, sub = '', motion = false, extra } = {}) {
  const page = await browser.newPage();
  page.on('console', (m) => { if (['error', 'warn'].includes(m.type())) consoleMsgs.push(`[${theme} ${width} ${sub}] ${m.text()}`); });
  page.on('pageerror', (e) => consoleMsgs.push(`[${theme} ${width} ${sub}] pageerror ${e.message}`));
  await page.setViewport({ width, height: 900 });
  if (!motion) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await page.evaluateOnNewDocument((t) => {
    sessionStorage.setItem('portal_auth', JSON.stringify({ token: 'mock-session-token', key: 'wiggy1', issued_at: new Date().toISOString() }));
    try { localStorage.setItem('portal:theme', t); } catch { /* */ }
  }, theme);
  if (extra) await page.evaluateOnNewDocument(extra);
  await page.goto(`${BASE}${ROUTE}${sub ? `/${sub}` : ''}`, { waitUntil: 'networkidle0', timeout: 120000 });
  await page.waitForSelector('.ilp-ch', { timeout: 20000 });
  await sleep(700);
  return page;
}

// 0 · the format's own rules on the shipped words
{
  const { DECISIONS } = await import(new URL(`file:///${path.join(MOD, 'content.js').replace(/\\/g, '/')}`).href);
  ok(DECISIONS.length === 13 && DECISIONS.every((d) => d.options.some((o) => o.id === d.rec)), 'thirteen open decisions, each with a recommended default');
  const { splitStages } = await import(new URL(`file:///${path.join(MOD, 'stagePrompts.js').replace(/\\/g, '/')}`).href);
  const { BUILD_STAGES, GLANCE, CHAPTERS: CH } = await import(new URL(`file:///${path.join(MOD, 'content.js').replace(/\\/g, '/')}`).href);
  const st = splitStages(PROMPT);
  ok(st.count === BUILD_STAGES.length && BUILD_STAGES.every((s) => st.promptFor(s.n)?.includes(`## This session: stage ${s.n} of ${st.count}`)), `build-prompt.md cuts into ${st.count} stage prompts, one per stage card`);
  ok(GLANCE.every((g) => CH.some((c) => c.id === g.to)), 'every glance line links to a real chapter');
  const { videoPrompt } = await import(new URL(`file:///${path.join(MOD, 'kit/nlm.js').replace(/\\/g, '/')}`).href);
  const longest = Math.max(...[1, 2, 3].flatMap((tier) => ['personal', 'business'].map((kind) => videoPrompt({ title: 'A fairly long made-up plan title', kind, tier, stages: [1, 2, 3, 4, 5] }).length)));
  ok(longest < 1000, `every video-overview prompt is under 1,000 characters (longest ${longest})`);
  const { LOOKS } = await import(new URL(`file:///${path.join(MOD, 'content.js').replace(/\\/g, '/')}`).href);
  const look = DECISIONS.find((d) => d.id === 'look');
  ok(look.options.length === LOOKS.length && LOOKS.length === 3, 'three looks for the site, one decision option each');
  ok(['site', 'capture'].every((ch) => DECISIONS.some((d) => d.chapter === ch)), 'the site and capture chapters each carry decisions');
}

// 1 · every theme × width: renders, layout, rules
for (const theme of THEMES) {
  for (const width of WIDTHS) {
    const page = await open({ theme, width });
    await page.evaluate(() => document.querySelectorAll('.ilp img').forEach((i) => { i.loading = 'eager'; }));
    await sleep(900);
    const m = await page.evaluate((CH) => {
      const root = document.querySelector('.ilp');
      const vw = window.innerWidth;
      const chapters = CH.filter((id) => document.getElementById(`ch-${id}`));
      // things poking past the right edge (ignore the rail dropdown, hidden things)
      const poke = [...root.querySelectorAll('*')].filter((el) => {
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) return false;
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden' || cs.display === 'none') return false;
        return r.right > vw + 1;
      }).map((el) => el.className?.baseVal ?? el.className).slice(0, 5);
      // SVG text too small to read
      // the site mock-ups are pictures of screens, zoomed to fit: their own text is exempt
      const tiny = [...root.querySelectorAll('svg text')].filter((t) => !t.closest('.ilx-scaled')).filter((t) => {
        if (!t.textContent.trim()) return false;
        const r = t.getBoundingClientRect();
        if (!r.width) return false;
        const lines = Math.max(1, t.querySelectorAll('tspan').length);
        return r.height / lines < 7.2;
      }).map((t) => t.textContent.slice(0, 24)).slice(0, 5);
      // the format's rules: text blocks
      const texts = [...root.querySelectorAll('[data-text]')];
      const long = texts.filter((t) => t.textContent.trim().split(/\s+/).length > 40).map((t) => t.textContent.slice(0, 40));
      const pairs = [];
      root.querySelectorAll('.ilp-ch__body, .ilp-hero, .ilp-sheet__body').forEach((body) => {
        const kids = [...body.children].map((k) => (k.matches('[data-text]') || k.querySelector(':scope > [data-text]:only-child') ? 'T' : 'V'));
        kids.forEach((k, i) => { if (k === 'T' && kids[i - 1] === 'T') pairs.push(body.parentElement?.id || 'sheet'); });
      });
      const firstNotPicture = [...root.querySelectorAll('.ilp-ch__body')].filter((b) => b.firstElementChild?.matches('[data-text]')).map((b) => b.parentElement.id);
      // left-border callouts: a coloured thick left border on a rounded box with no other border
      const callouts = [...root.querySelectorAll('*')].filter((el) => {
        const cs = getComputedStyle(el);
        const l = parseFloat(cs.borderLeftWidth);
        return l >= 3 && parseFloat(cs.borderTopWidth) === 0 && parseFloat(cs.borderRightWidth) === 0 && parseFloat(cs.borderTopLeftRadius) > 0;
      }).length;
      return {
        chapters,
        hscroll: document.documentElement.scrollWidth > vw + 1,
        poke,
        tiny,
        texts: texts.length,
        long,
        pairs,
        firstNotPicture,
        callouts,
        decisions: root.querySelectorAll('.ilp-dec').length,
        kit: root.querySelectorAll('.ilp-kit__cell').length,
        heroImg: [...root.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth > 0).length,
        h: document.documentElement.scrollHeight,
      };
    }, CHAPTERS);
    const tag = `${theme} ${width}`;
    ok(m.chapters.length === CHAPTERS.length, `${tag}: all ${CHAPTERS.length} chapters render`, m.chapters.length);
    ok(!m.hscroll, `${tag}: no horizontal page scroll`);
    ok(m.poke.length === 0, `${tag}: nothing past the right edge`, m.poke.join(' | '));
    ok(m.tiny.length === 0, `${tag}: no SVG text under ~8 px`, m.tiny.join(' | '));
    ok(m.long.length === 0, `${tag}: ${m.texts} text blocks, all ≤ 40 words`, m.long.join(' | '));
    ok(m.pairs.length === 0, `${tag}: never two text blocks in a row`, m.pairs.join(','));
    ok(m.firstNotPicture.length === 0, `${tag}: every chapter opens with a picture`, m.firstNotPicture.join(','));
    ok(m.callouts === 0, `${tag}: no left-border callout boxes`, m.callouts);
    ok(m.decisions >= 15 && m.kit === 20, `${tag}: ${m.decisions} decision pickers, ${m.kit} kit samples`);
    ok(m.heroImg >= 2, `${tag}: the specimen's Cycles still loads (${m.heroImg} images)`);
    // chunked screenshots
    const CHUNK = 6000;
    for (let y = 0, i = 0; y < m.h; y += CHUNK, i += 1) {
      await page.screenshot({ path: path.join(OUT, `${theme}-${width}-${String(i).padStart(2, '0')}.png`), clip: { x: 0, y, width, height: Math.min(CHUNK, m.h - y) }, captureBeyondViewport: true });
    }
    // and one first-screen shot per combination, the way it opens
    await page.screenshot({ path: path.join(OUT, `${theme}-${width}-first-screen.png`) });
    await page.close();
  }
}

// 2 · the decision picker: pick, note, reload, ledger, prompt copy, clear
{
  const page = await open({ width: 1440, sub: 'privacy' });
  await page.evaluate(() => { try { localStorage.removeItem('ilp:picks:idea-lab-plan'); } catch { /* */ } });
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#dec-storage');
  const before = await page.$$eval('#dec-storage .ilp-opt[aria-checked="true"]', (b) => b.length);
  ok(before === 0, 'storage decision starts on its default (nothing picked)');
  await page.evaluate(() => document.querySelectorAll('#dec-storage .ilp-opt')[1].click());
  await page.type('#dec-storage textarea', 'try B for business ideas only');
  await sleep(150);
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('#dec-storage');
  const after = await page.evaluate(() => ({
    checked: [...document.querySelectorAll('#dec-storage .ilp-opt')].map((b) => b.getAttribute('aria-checked')),
    note: document.querySelector('#dec-storage textarea').value,
    ring: Boolean(document.querySelector('#dec-storage .ilp-opt[data-on] .ilp-ring')),
    ledger: document.querySelector('.ilp-ledger__count strong')?.textContent,
  }));
  ok(after.checked[1] === 'true' && after.ring, 'a pick survives a reload and is ringed in pencil', after.checked.join(','));
  ok(after.note === 'try B for business ideas only', 'a note survives a reload');
  ok(after.ledger === '1', 'the ledger counts the pick', after.ledger);
  await page.click('#build-prompt .ilp-prompt__copy');
  await sleep(300);
  const clip = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n'); // Windows writes CRLF
  ok(clip.startsWith(PROMPT.trimEnd().slice(0, 200)) && clip.includes('## This session: stage 1 of 5') && clip.includes('Data in Supabase (picked)') && clip.includes('try B for business ideas only'), 'Copy = stage 1 prompt (shared part + its section) + the picks and notes');
  await page.evaluate(() => document.querySelectorAll('#build-prompt .ilp-stage__copy')[2].click());
  await sleep(300);
  const clip3 = (await page.evaluate(() => navigator.clipboard.readText())).replace(/\r\n/g, '\n');
  ok(clip3.includes('## This session: stage 3 of 5') && clip3.includes('handover-idea-lab-stage-2.md') && !clip3.includes('## M0 ·'), 'a stage card copies only its own stage, pointing at the last handover');
  // Clear asks once before it clears
  await page.evaluate(() => [...document.querySelectorAll('.ilp-linkbtn')].find((b) => b.textContent.startsWith('Clear'))?.click());
  await sleep(100);
  const asked = await page.evaluate(() => document.querySelector('.ilp-linkbtn--quiet').textContent);
  ok(asked.startsWith('Sure?'), 'Clear asks before clearing', asked);
  await page.evaluate(() => document.querySelector('.ilp-linkbtn--quiet').click());
  await sleep(150);
  const cleared = await page.$$eval('#dec-storage .ilp-opt[aria-checked="true"]', (b) => b.length);
  ok(cleared === 0, 'Clear puts every decision back on its default');
  // the mock-ups follow the look pick: tab C is marked, and the capture phone in chapter 03 turns into C
  await page.evaluate(() => document.querySelectorAll('#dec-look .ilp-opt')[2].click());
  await sleep(200);
  const lookC = await page.evaluate(() => ({
    tab: [...document.querySelectorAll('.ilx-tab')].find((t) => t.querySelector('.ilx-tab__pick'))?.textContent || '',
    shown: document.querySelector('.ilx-mocks')?.dataset.dir,
    cap: document.querySelector('#ch-capture .ilx-ph')?.className || '',
  }));
  ok(lookC.tab.includes('Paper console') && lookC.shown === 'c' && lookC.cap.includes('ilx-ph--c'), 'the mock-ups follow the look pick (tab, screens, capture phone)', JSON.stringify(lookC));
  await page.evaluate(() => document.querySelectorAll('.ilx-tab')[1].click());
  await sleep(150);
  const tabB = await page.evaluate(() => ({ shown: document.querySelector('.ilx-mocks').dataset.dir, home: Boolean(document.querySelector('.ilx-mocks .ilx-b')) }));
  ok(tabB.shown === 'b' && tabB.home, 'a look tab switches every screen without changing the pick', JSON.stringify(tabB));
  await page.evaluate(() => localStorage.removeItem('ilp:picks:idea-lab-plan'));
  await page.close();
}
{
  const page = await open({ extra: () => { Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } }); } });
  const n = await page.$$eval('.ilp-ch', (c) => c.length);
  await page.evaluate(() => document.querySelectorAll('#dec-storage .ilp-opt')[0].click());
  const picked = await page.$$eval('#dec-storage .ilp-opt[aria-checked="true"]', (b) => b.length);
  ok(n === 11 && picked === 1, 'renders and picks (in memory) with storage blocked', n);
  await page.close();
}

// 2b · the top of a plan: glance links, the video-prompt dropdown
{
  const page = await open({ width: 1440, sub: 'reading' });
  const drop = await page.evaluate(async () => {
    const t = document.querySelector('#ch-reading .ilp-export__toggle');
    t.click();
    await new Promise((r) => setTimeout(r, 150));
    return { open: t.getAttribute('aria-expanded'), text: document.querySelector('#ch-reading .ilp-export__text')?.textContent || '' };
  });
  ok(drop.open === 'true' && drop.text.includes('Proof') && drop.text.length < 1000, 'the video-prompt dropdown opens with the plan’s own prompt', drop.text.length);
  await page.evaluate(() => [...document.querySelectorAll('#ch-reading .ilp-glance__to')].find((a) => a.textContent.includes('Potential'))?.click());
  await sleep(1100);
  const y = await page.$eval('#proof-potential', (el) => Math.round(el.getBoundingClientRect().top));
  ok(y > -5 && y < 400, 'a glance line jumps to its chapter in the plan', y);
  await page.close();
}

// 3 · rail + deep links
{
  const page = await open({ width: 1440, sub: 'skill' });
  await sleep(700);
  const top = await page.$eval('#ch-skill', (el) => Math.round(el.getBoundingClientRect().top));
  ok(top > 0 && top < 300, 'a deep link scrolls to its chapter', top);
  await page.evaluate(() => [...document.querySelectorAll('.ilp-rail__list a')].find((a) => a.textContent.includes('Privacy'))?.click());
  await sleep(900);
  const st = await page.evaluate(() => ({ url: location.pathname, cur: document.querySelector('.ilp-rail__list a[aria-current]')?.textContent }));
  ok(st.url.endsWith('/idea-lab-plan/privacy') && st.cur?.includes('Privacy'), 'the rail jumps, marks the chapter and updates the URL', `${st.url} · ${st.cur}`);
  await page.close();
}
{
  const page = await open({ width: 390 });
  await page.click('.ilp-rail__now');
  await page.evaluate(() => [...document.querySelectorAll('.ilp-rail__list a')].find((a) => a.textContent.includes('Specimen'))?.click());
  await sleep(1000);
  const st = await page.evaluate(() => ({ open: document.querySelector('.ilp-rail').dataset.open, now: document.querySelector('.ilp-rail__now').textContent }));
  ok(!st.open && st.now.includes('Specimen'), 'phone: the chapter bar opens, jumps and closes', st.now);
  await page.close();
}

// 4 · motion: every figure builds itself on scroll, then rests fully drawn
{
  const page = await open({ width: 1440, motion: true });
  const waiting = await page.$$eval('[data-build="wait"]', (f) => f.length);
  ok(waiting > 10, `motion on: ${waiting} figures wait for their scroll trigger`);
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < h; y += 500) {
    await page.evaluate((yy) => window.scrollTo(0, yy), y);
    await sleep(110);
  }
  await sleep(2600);
  const left = await page.evaluate(() => ({
    wait: document.querySelectorAll('[data-build="wait"]').length,
    faint: [...document.querySelectorAll('[data-build] [data-b]')].filter((el) => parseFloat(getComputedStyle(el).opacity) < 0.99).length,
  }));
  ok(left.wait === 0 && left.faint === 0, 'after scrolling, every figure is built and fully visible', JSON.stringify(left));
  await page.close();
}

await browser.close();
const relevant = consoleMsgs.filter((m) => !/blocked/.test(m));
ok(relevant.length === 0, `console clean (${relevant.length})`);
relevant.slice(0, 8).forEach((m) => console.log('   ', m.slice(0, 240)));
console.log(fails.length ? `\n${fails.length} FAILED` : '\nALL OK');
console.log(`shots: ${OUT}`);
process.exit(fails.length ? 1 : 0);
