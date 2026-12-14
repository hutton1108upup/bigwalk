/**
 * Functional smoke test of the static interactions against the offline preview.
 *
 * Self-contained: if nothing is listening on 8792 it serves `dist/preview` itself,
 * and it picks whichever Chromium build is already installed when CHROME_PATH is unset.
 */
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const previewDir = path.join(root, 'dist', 'preview');
const base = 'http://127.0.0.1:8792';

function resolveChromium() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const candidates = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright'),
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright'),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (!fs.existsSync(dir)) continue;
    const builds = fs.readdirSync(dir)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const build of builds) {
      for (const rel of ['chrome-win64/chrome.exe', 'chrome-win/chrome.exe', 'chrome-linux/chrome', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium']) {
        const exe = path.join(dir, build, rel);
        if (fs.existsSync(exe)) return exe;
      }
    }
  }
  return undefined;
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

let ownServer = null;
const reachable = await fetch(`${base}/`).then((res) => res.ok).catch(() => false);
if (!reachable) {
  if (!fs.existsSync(previewDir)) {
    console.error(`No server on ${base} and no preview build at ${previewDir}. Run: node scripts/preview-engine-artifacts.mjs`);
    process.exit(1);
  }
  ownServer = http.createServer((req, res) => {
    let url = decodeURIComponent(req.url.split('?')[0]);
    if (url.endsWith('/')) url += 'index.html';
    let file = path.join(previewDir, url);
    if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) && !path.extname(file)) file = `${file}/index.html`;
    fs.readFile(file, (err, data) => {
      if (err) {
        res.writeHead(404, { 'content-type': 'text/plain' });
        res.end('not found');
        return;
      }
      res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
      res.end(data);
    });
  });
  await new Promise((resolve) => ownServer.listen(8792, '127.0.0.1', resolve));
}

const browser = await chromium.launch({
  executablePath: resolveChromium(),
  args: ['--no-sandbox'],
});

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` -> ${detail}` : ''}`);
}

const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on('pageerror', (error) => errors.push(error.message));

/* ---------------------------------------------------------------- map page */
await page.goto(`${base}/map`, { waitUntil: 'load' });
await page.waitForTimeout(300);

check('map: default markers', (await page.locator('.map-marker').count()) === 20, `${await page.locator('.map-marker').count()} markers`);
check('map: default list rows', (await page.locator('.map-location-list article').count()) === 20);
check('map: status text', (await page.locator('.map-explorer__intro p[aria-live]').textContent())?.includes('20 of 26'));

await page.locator('.map-category-filters button', { hasText: 'Puzzles' }).click();
await page.waitForTimeout(150);
const puzzleMarkers = await page.locator('.map-marker').count();
check('map: filter Puzzles', puzzleMarkers === 8, `${puzzleMarkers} markers`);

await page.locator('.map-category-filters button', { hasText: 'All locations' }).click();
await page.locator('.map-spoiler-toggle input').check();
await page.waitForTimeout(150);
check('map: spoilers on', (await page.locator('.map-marker').count()) === 26, `${await page.locator('.map-marker').count()} markers`);

await page.locator('.map-location-list h4 button').nth(1).click();
await page.waitForTimeout(150);
const detailTitle = await page.locator('.map-detail h3').textContent();
check('map: select updates detail', detailTitle === 'Crosswalk drawbridge', String(detailTitle));

await page.locator('.map-detail__actions button').click();
await page.waitForTimeout(150);
const stored = await page.evaluate(() => localStorage.getItem('big-walk-map-v1'));
check('map: mark complete persists', String(stored) === '["crosswalk"]', String(stored));
check('map: complete badge', (await page.locator('.map-marker.is-complete').count()) === 1);
check('map: mobile hud exists', (await page.locator('.map-mobile-hud').count()) === 1);

await page.locator('.map-search input').fill('telescope');
await page.waitForTimeout(150);
check('map: search narrows', (await page.locator('.map-marker').count()) === 1, `${await page.locator('.map-marker').count()} markers`);

/* ------------------------------------------------------------ puzzle page */
await page.goto(`${base}/puzzles/peg-puzzle`, { waitUntil: 'load' });
await page.waitForTimeout(300);
check('puzzle: zoom trigger', (await page.locator('.zoomable-image__trigger').count()) === 1);
await page.locator('.zoomable-image__trigger').click();
await page.waitForTimeout(200);
check('puzzle: dialog opens', await page.locator('.zoomable-image__dialog').evaluate((node) => node.open));
await page.locator('.zoomable-image__close').click();
await page.waitForTimeout(200);
check('puzzle: dialog closes', !(await page.locator('.zoomable-image__dialog').evaluate((node) => node.open)));
check('puzzle: images resolved', !(await page.content()).includes('/_next/image'));
const puzzleNav = await page.locator('.site-header a[aria-current="page"]').count();
check('puzzle: nav active state', puzzleNav === 2, `${puzzleNav} active links (desktop + mobile duplicate of the exact guide link)`);

/* ------------------------------------------------------------- video page */
await page.goto(`${base}/walkthrough/red-tower-map-room`, { waitUntil: 'load' });
await page.waitForTimeout(300);
await page.locator('.video-load-button').click();
await page.waitForTimeout(300);
const frameSrc = await page.locator('.video-frame iframe').getAttribute('src');
check('video: iframe injected', frameSrc?.includes('G0ez7AP4-GM'), String(frameSrc));

/* ------------------------------------------------------------- home page */
await page.goto(`${base}/`, { waitUntil: 'load' });
await page.waitForTimeout(300);
await page.locator('.clue-finder__chip', { hasText: 'Music Chair' }).click();
await page.waitForTimeout(200);
const clueLinks = await page.locator('.clue-finder__results a').count();
check('home: clue chip returns results', clueLinks > 0, `${clueLinks} results`);

check('no uncaught js errors', errors.length === 0, errors.slice(0, 3).join(' | '));

const failed = results.filter((row) => !row.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);

await browser.close();
if (ownServer) await new Promise((resolve) => ownServer.close(resolve));
process.exit(failed.length ? 1 : 0);
