/**
 * Build static engine artifacts from the Next.js SSG output.
 *
 * Source of truth: `.next/server/app/**\/*.html` produced by `next build`.
 * Everything Google currently sees (title, description, H1, tables, FAQ copy,
 * JSON-LD) is copied verbatim; only Next.js runtime payloads are stripped and
 * asset URLs are rewritten to uploaded /_a/ locations.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const appDir = path.join(root, '.next', 'server', 'app');
const distDir = path.join(root, 'dist');

const assetMap = JSON.parse(fs.readFileSync(path.join(root, '.migrate', 'asset-map.json'), 'utf8'));

const { guides, siteSections } = await import(pathToFileURL(path.join(root, 'lib', 'content.mjs')).href);
const { mapPoints, mapCategories } = await import(pathToFileURL(path.join(root, 'lib', 'map-content.mjs')).href);

/* ------------------------------------------------------------------ helpers */

const decodeEntities = (value) => String(value ?? '')
  .replace(/&#x27;/g, "'")
  .replace(/&#39;/g, "'")
  .replace(/&quot;/g, '"')
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/&nbsp;/g, ' ')
  .replace(/&amp;/g, '&');

const assetByBase = new Map();
const assetByName = new Map();
for (const [name, info] of Object.entries(assetMap)) {
  assetByName.set(name, info.url);
  assetByBase.set(path.basename(info.src), info.url);
}

const missingAssets = new Set();

function resolveImage(rawSrc) {
  if (!rawSrc) return null;
  let src = rawSrc;
  const nextImage = src.match(/_next\/image\?url=([^&"']+)/);
  if (nextImage) {
    src = decodeURIComponent(nextImage[1]);
  }
  if (src.startsWith('/_a/')) return src;
  if (!src.startsWith('/images/') && !src.startsWith('/icons/')) return null;
  const hit = assetByBase.get(path.basename(src));
  if (!hit) {
    missingAssets.add(src);
    return null;
  }
  return hit;
}

/** Rewrite every <img> to a plain static tag pointing at /_a/ with fixed size. */
function rewriteImages(html) {
  return html.replace(/<img\b[^>]*>/g, (tag) => {
    const alt = (tag.match(/\salt="([^"]*)"/) || [])[1] ?? '';
    const width = (tag.match(/\swidth="(\d+)"/) || [])[1];
    const height = (tag.match(/\sheight="(\d+)"/) || [])[1];
    const srcAttr = (tag.match(/\ssrc="([^"]*)"/) || [])[1] ?? '';
    const resolved = resolveImage(srcAttr) || resolveImage(tag);
    if (!resolved) return tag;
    const loading = /\sloading="lazy"/.test(tag) ? ' loading="lazy"' : '';
    const dims = width && height ? ` width="${width}" height="${height}"` : '';
    return `<img src="${resolved}" alt="${alt}"${dims}${loading} decoding="async"/>`;
  });
}

function extractMain(html) {
  const start = html.indexOf('<main');
  const end = html.lastIndexOf('</main>');
  if (start === -1 || end === -1) return '';
  return html.slice(start, end + '</main>'.length);
}

function extractJsonLd(html) {
  const blocks = [];
  for (const match of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)) {
    try {
      blocks.push(rewriteLdImages(JSON.parse(match[1])));
    } catch {
      /* ignore malformed block */
    }
  }
  return blocks;
}

/** Structured-data image URLs must point at uploaded assets, not the old /images/ path. */
function rewriteLdImages(node) {
  if (Array.isArray(node)) return node.map(rewriteLdImages);
  if (!node || typeof node !== 'object') return node;
  const copy = {};
  for (const [key, value] of Object.entries(node)) {
    if (key === 'image') {
      const swap = (entry) => {
        if (typeof entry !== 'string') return entry;
        const pathOnly = entry.replace(/^https?:\/\/[^/]+/, '');
        const hit = resolveImage(pathOnly);
        return hit || entry;
      };
      copy[key] = Array.isArray(value) ? value.map(swap) : swap(value);
    } else {
      copy[key] = rewriteLdImages(value);
    }
  }
  return copy;
}

function toFaq(faqPage) {
  if (!faqPage?.mainEntity) return [];
  return faqPage.mainEntity
    .map((row) => ({
      q: decodeEntities(row.name ?? '').trim(),
      a: decodeEntities(row.acceptedAnswer?.text ?? '').trim(),
    }))
    .filter((row) => row.q && row.a);
}

/* --------------------------------------------------------------- page set */

const SITE_PAGES = [
  { file: 'index.html', route: '/', kind: 'page' },
  { file: 'puzzles.html', route: '/puzzles', kind: 'page' },
  { file: 'walkthrough.html', route: '/walkthrough', kind: 'page' },
  { file: 'map.html', route: '/map', kind: 'page' },
  { file: 'items.html', route: '/items', kind: 'page' },
  { file: 'achievements.html', route: '/achievements', kind: 'page' },
  { file: 'beginner-guide.html', route: '/beginner-guide', kind: 'page' },
  { file: 'multiplayer.html', route: '/multiplayer', kind: 'page' },
  { file: 'contact.html', route: '/contact', kind: 'page' },
  { file: 'privacy.html', route: '/privacy', kind: 'legal' },
  { file: 'terms.html', route: '/terms', kind: 'legal' },
];

for (const guide of guides) {
  if (!guide.indexable) continue;
  SITE_PAGES.push({
    file: `${guide.slug.replace(/\//g, path.sep)}.html`,
    route: `/${guide.slug}`,
    kind: 'page',
    slug: guide.slug,
  });
}

const knownRoutes = new Set(SITE_PAGES.map((page) => page.route));
for (const section of siteSections) {
  const route = `/${section.slug}`;
  if (knownRoutes.has(route)) continue;
  SITE_PAGES.push({
    file: `${section.slug.replace(/\//g, path.sep)}.html`,
    route,
    kind: 'page',
    slug: section.slug,
  });
}

/* ---------------------------------------------------------------- finder */

const finderItems = [
  ...guides
    .filter((guide) => guide.indexable)
    .map((guide) => ({
      slug: guide.slug,
      h1: guide.h1,
      area: guide.area,
      tower: guide.tower,
      kind: guide.kind,
      keywords: [
        guide.h1,
        guide.title,
        guide.area,
        guide.tower,
        ...(guide.aliases ?? []),
        ...(guide.visualCues ?? []),
        ...(guide.nearbyLandmarks ?? []),
      ].join(' ').toLowerCase(),
    })),
  {
    slug: 'items',
    h1: 'Big Walk All Items, Wearable Gear & Tool Locations',
    area: '8 Walkie-Talkies, Belts, Backpacks & GPS',
    tower: 'Island Gear',
    kind: 'items',
    keywords:
      'all items gear tools walkie talkie walkie-talkie belt hip bag hands free backpack big pack big help megaphone flashlight lantern flare gun gps compass whiteboard bell',
  },
  {
    slug: 'multiplayer#save-file-transfer',
    h1: 'PC & Mac Save File Location & Host Save Transfer (.sav)',
    area: 'Continue Without Original Host & Playtime',
    tower: 'Multiplayer & Saves',
    kind: 'saves',
    keywords:
      'save file location transfer save continue without host appdata locallow sav savesync backup save how long to beat playtime hours',
  },
];

/* ------------------------------------------------------------ page build */

const pages = [];
const report = { pages: [], missingImages: [], totalBodyBytes: 0 };

for (const spec of SITE_PAGES) {
  const filePath = path.join(appDir, spec.file);
  if (!fs.existsSync(filePath)) {
    report.missingImages.push(`MISSING PAGE ${spec.file}`);
    continue;
  }
  const html = fs.readFileSync(filePath, 'utf8');

  const title = decodeEntities((html.match(/<title>([^<]*)<\/title>/) || [])[1] ?? '').trim();
  const description = decodeEntities(
    (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] ?? '',
  ).trim();

  let body = extractMain(html);
  body = body.replace(/<!--[\s\S]*?-->/g, '');
  body = rewriteImages(body);
  // Drop any React runtime script that leaked into the tree.
  body = body.replace(/<script\b(?![^>]*type="application\/ld\+json")[^>]*>[\s\S]*?<\/script>/g, '');

  const blocks = extractJsonLd(html);
  const faqPage = blocks.find((block) => block['@type'] === 'FAQPage');
  const faq = toFaq(faqPage);
  const structuralLd = blocks.filter((block) => block['@type'] !== 'FAQPage');

  const article = blocks.find((block) => block['@type'] === 'Article');
  const modified = article?.dateModified || article?.datePublished || '';

  // Per-page interaction payloads.
  const extras = [];
  if (spec.route === '/map') {
    extras.push(
      `<script type="application/json" id="big-walk-map-data">${JSON.stringify({
        points: mapPoints,
        categories: mapCategories,
        storageKey: 'big-walk-map-v1',
      })}</script>`,
    );
  }
  if (spec.route === '/') {
    extras.push(
      `<script type="application/json" id="big-walk-clue-data">${JSON.stringify(finderItems)}</script>`,
    );
  }

  // Video buttons: carry the YouTube id in the DOM instead of React state.
  const videoId = (body.match(/youtube\.com\/watch\?v=([\w-]+)/) || [])[1];
  if (videoId) {
    const startAt = spec.slug
      ? guides.find((guide) => guide.slug === spec.slug)?.video?.startAt
      : undefined;
    body = body.replace(
      /<button class="video-load-button" type="button">/,
      `<button class="video-load-button" type="button" data-video-id="${videoId}"${startAt ? ` data-video-start="${startAt}"` : ''}>`,
    );
  }

  const ldHtml = structuralLd
    .map((block) => `<script type="application/ld+json">${JSON.stringify(block)}</script>`)
    .join('');

  const finalBody = [body, ldHtml, ...extras].filter(Boolean).join('\n\n');

  pages.push({
    path: spec.route,
    kind: spec.kind,
    title,
    description,
    status: 'ready',
    content: {
      h1: decodeEntities((body.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1] ?? '').replace(/<[^>]+>/g, '').trim(),
      ...(faq.length ? { faq } : {}),
      ...(modified ? { published: modified, modified } : {}),
    },
    body: finalBody,
  });

  report.pages.push({ path: spec.route, title, titleLen: title.length, descLen: description.length, bodyBytes: Buffer.byteLength(finalBody), faq: faq.length, ld: structuralLd.length });
  report.totalBodyBytes += Buffer.byteLength(finalBody);
}

report.missingImages = [...missingAssets];

/* ------------------------------------------------------------- css / js */

const fontFaces = [
  ['Shantell Sans', 500, 'shantell-sans-latin-500.woff2', 'shantell-sans-latin-ext-500.woff2'],
  ['Shantell Sans', 700, 'shantell-sans-latin-700.woff2', 'shantell-sans-latin-ext-700.woff2'],
  ['Fredoka', 600, 'fredoka-latin-600.woff2', 'fredoka-latin-ext-600.woff2'],
  ['Inter', 400, 'inter-latin-400.woff2', 'inter-latin-ext-400.woff2'],
  ['Inter', 500, 'inter-latin-500.woff2', 'inter-latin-ext-500.woff2'],
  ['Inter', 600, 'inter-latin-600.woff2', 'inter-latin-ext-600.woff2'],
  ['Inter', 700, 'inter-latin-700.woff2', 'inter-latin-ext-700.woff2'],
];

const UNICODE = {
  latin: 'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+2074, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
  'latin-ext': 'U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C0, U+2113, U+2C60-2C7F, U+A720-A7FF',
};

const cssFonts = fontFaces.map(([family, weight, latin, latinExt]) => {
  const latinUrl = assetByName.get(latin);
  const extUrl = assetByName.get(latinExt);
  return [
    `@font-face {\n  font-family: '${family}';\n  font-style: normal;\n  font-weight: ${weight};\n  font-display: swap;\n  src: url('${latinUrl}') format('woff2');\n  unicode-range: ${UNICODE.latin};\n}`,
    `@font-face {\n  font-family: '${family}';\n  font-style: normal;\n  font-weight: ${weight};\n  font-display: swap;\n  src: url('${extUrl}') format('woff2');\n  unicode-range: ${UNICODE['latin-ext']};\n}`,
  ].join('\n');
}).join('\n\n');

const baseCss = fs.readFileSync(path.join(root, 'app', 'globals.css'), 'utf8');
const adaptCss = `
[hidden] {
  display: none !important;
}

.map-marker[hidden],
.map-location-list article[hidden] {
  display: none !important;
}

.zoomable-image__trigger img {
  display: block;
  width: 100%;
  height: auto;
}

.zoomable-image__canvas img {
  width: 100%;
  height: auto;
}

.video-frame iframe {
  width: 100%;
  height: 100%;
  border: 0;
}

.site-nav-links a,
.site-nav-more-panel a,
.mobile-nav-panel a {
  cursor: pointer;
}
`.trim();

fs.mkdirSync(distDir, { recursive: true });

/* --------------------------------------------------------------- templates */

const shellHtml = fs.readFileSync(path.join(appDir, 'index.html'), 'utf8');
const headerHtml = shellHtml
  .slice(shellHtml.indexOf('<header class="site-header">'), shellHtml.indexOf('</header>') + '</header>'.length)
  .replace(/\saria-current="page"/g, '');
const footerStart = shellHtml.indexOf('<footer class="site-footer">');
const footerHtml = shellHtml.slice(footerStart, shellHtml.indexOf('</footer>', footerStart) + '</footer>'.length);

const layoutHtml = `<!DOCTYPE html>
<html lang="{{ page.locale }}">
<head>
  {{@head}}
</head>
<body>
${headerHtml}

{{@content}}

${footerHtml}

{{@body_end}}
</body>
</html>
`;

const notFoundPath = path.join(appDir, '_not-found.html');
const notFoundMain = fs.existsSync(notFoundPath)
  ? rewriteImages(extractMain(fs.readFileSync(notFoundPath, 'utf8'))).replace(/<!--[\s\S]*?-->/g, '')
  : '<main class="guide-page"><header class="guide-hero"><h1>Page not found</h1><p>The page you were looking for is not here. <a href="/">Return to the Big Walk guide home</a>.</p></header></main>';

fs.writeFileSync(path.join(distDir, 'layout.html'), layoutHtml);
fs.writeFileSync(path.join(distDir, 'page.html'), '{{{ page.html }}}\n');
fs.writeFileSync(path.join(distDir, 'legal.html'), '{{{ page.html }}}\n');
fs.writeFileSync(path.join(distDir, '404.html'), `${notFoundMain}\n`);

fs.writeFileSync(path.join(distDir, 'style.css'), `${cssFonts}\n\n${baseCss}\n\n${adaptCss}\n`);
fs.writeFileSync(path.join(distDir, 'pages.json'), JSON.stringify(pages, null, 2));
fs.writeFileSync(path.join(distDir, 'report.json'), JSON.stringify(report, null, 2));

console.log(`pages: ${pages.length}`);
console.log(`total body bytes: ${report.totalBodyBytes}`);
console.log(`missing images: ${report.missingImages.length}`, report.missingImages.slice(0, 5));
const over = pages.filter((page) => Buffer.byteLength(page.body) > 60 * 1024);
console.log(`pages over 60KB body: ${over.length}`, over.map((page) => `${page.path}:${Math.round(Buffer.byteLength(page.body) / 1024)}KB`));
