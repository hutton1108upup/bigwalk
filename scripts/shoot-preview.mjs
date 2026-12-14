/**
 * Screenshot the offline preview pages with the locally installed Chromium.
 * Usage: node scripts/shoot-preview.mjs [routes...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, '.migrate', 'shots');
fs.mkdirSync(outDir, { recursive: true });

const executablePath = process.env.CHROME_PATH || undefined;
const routes = process.argv.slice(2);
const targets = routes.length ? routes : ['index'];

const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] });

for (const route of targets) {
  const file = `${route}.html`;
  const url = `http://127.0.0.1:8792/${file}`;
  for (const [label, viewport] of [['desktop', { width: 1280, height: 900 }], ['mobile', { width: 390, height: 844 }]]) {
    const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.stack || String(error)));
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.waitForTimeout(400);
    const shot = path.join(outDir, `${route}-${label}.png`);
    await page.screenshot({ path: shot, fullPage: false });
    console.log(`${route} ${label} -> ${path.relative(root, shot)}`);
    errors.forEach((error) => console.log('  JS ERROR:', error.split('\n').slice(0, 4).join(' / ')));
    await context.close();
  }
}

await browser.close();
