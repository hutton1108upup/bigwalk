/**
 * Turn dist/pages.json + lib/pruned-redirects.mjs into an MCP execution plan.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const site = process.env.SITE_ID || 's_0q483j0a2o1f0k';
const only = process.env.ONLY_PATHS || null; // optional: comma separated paths

const pages = JSON.parse(fs.readFileSync(path.join(root, 'dist', 'pages.json'), 'utf8'));
const { prunedRedirects } = await import(pathToFileURL(path.join(root, 'lib', 'pruned-redirects.mjs')).href);

const wanted = only
  ? new Set(only.split(',').map((value) => value.trim()).map((value) => (value === 'home' ? '/' : value)))
  : null;

const steps = [];

if (!wanted) {
  // `/troubleshooting/:slug+` in the Next app is a wildcard, which the engine's
  // from-pattern does not support, so the legacy children are listed explicitly.
  const legacyChildren = [
    'cant-rejoin-after-disconnect',
    'crossplay-switch-2',
    'save-corrupted-or-missing',
    'voice-chat-not-working',
    'white-screen-and-crash',
  ].map((slug) => ({ from: `/troubleshooting/${slug}`, to: '/multiplayer' }));

  const redirects = prunedRedirects
    .filter((rule) => !rule.source.endsWith('/:slug+'))
    .map((rule) => ({ from: rule.source, to: rule.destination }))
    .concat(legacyChildren);

  steps.push({ tool: 'redirect_put', args: { redirects }, label: `${redirects.length} redirects` });
}

for (const page of pages) {
  if (wanted && !wanted.has(page.path)) continue;
  steps.push({
    tool: 'page_upsert',
    label: `${page.path} (${Math.round(Buffer.byteLength(page.body) / 1024)}KB)`,
    args: {
      site,
      path: page.path,
      kind: page.kind,
      template: page.kind === 'legal' ? 'legal.html' : 'page.html',
      title: page.title,
      description: page.description,
      content: page.content,
      body: page.body,
      status: page.status,
    },
  });
}

const outFile = path.join(root, '.migrate', wanted ? 'plan-partial.json' : 'plan-all.json');
fs.writeFileSync(outFile, JSON.stringify({ site, steps }, null, 2));
console.log(`wrote ${path.relative(root, outFile)} with ${steps.length} steps`);
for (const step of steps) console.log(` - ${step.tool} ${step.label}`);
