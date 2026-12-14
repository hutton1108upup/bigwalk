import fs from 'node:fs';
import path from 'node:path';

const pages = JSON.parse(fs.readFileSync(path.join('dist', 'pages.json'), 'utf8'));
const rc = JSON.parse(fs.readFileSync(path.join('.migrate', 'redirect-check.json'), 'utf8'));
const assetMap = JSON.parse(fs.readFileSync(path.join('.migrate', 'asset-map.json'), 'utf8'));

const pagePaths = new Set(pages.map((p) => p.path));
const redirectFrom = new Set(rc.rows.filter((r) => r.result === 'redirect').map((r) => r.url));
const assetUrls = new Set(Object.values(assetMap).map((v) => (typeof v === 'string' ? v : v.url)).filter(Boolean));

const imageExt = /\.(png|jpe?g|webp|avif|gif|svg|ico|css|js|woff2?|ttf|json|xml|txt)$/i;

function extract(html) {
  const out = [];
  const push = (kind, raw) => {
    if (!raw) return;
    const u = raw.trim().replace(/&amp;/g, '&');
    if (!u || /^(data:|mailto:|tel:|javascript:)/.test(u)) return;
    out.push({ kind, url: u });
  };
  for (const m of html.matchAll(/\shref="([^"]+)"/g)) push('href', m[1]);
  for (const m of html.matchAll(/\ssrc="([^"]+)"/g)) push('src', m[1]);
  for (const m of html.matchAll(/\ssrcset="([^"]+)"/g)) for (const p of m[1].split(',')) push('srcset', p.trim().split(/\s+/)[0]);
  for (const m of html.matchAll(/url\((['"]?)([^)'"]+)\1\)/g)) push('css-url', m[2]);
  return out;
}

const idsByPage = new Map();
for (const p of pages) idsByPage.set(p.path, new Set([...p.body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));

const problems = [];
const external = new Map();
const stats = { internal: 0, assets: 0, redirects: 0, anchors: 0, external: 0, unknown: 0 };
const perPage = [];

for (const p of pages) {
  const links = extract(p.body);
  const pageProblems = [];
  for (const l of links) {
    let u = l.url;
    if (u.startsWith('https://bigwalkwalkthrough.com')) u = u.slice('https://bigwalkwalkthrough.com'.length) || '/';
    if (/^https?:\/\//.test(u)) {
      stats.external += 1;
      const host = u.replace(/^https?:\/\//, '').split('/')[0];
      external.set(host, (external.get(host) || 0) + 1);
      continue;
    }
    if (u.startsWith('#')) {
      stats.anchors += 1;
      const id = u.slice(1);
      if (id && !idsByPage.get(p.path).has(id)) pageProblems.push(`锚点 ${u} 在本页不存在`);
      continue;
    }
    if (!u.startsWith('/')) {
      stats.unknown += 1;
      pageProblems.push(`相对路径 ${u}`);
      continue;
    }
    const [pathOnly, hash] = u.split('#');
    const clean = pathOnly.split('?')[0];
    if (hash) {
      stats.anchors += 1;
      const target = pagePaths.has(clean) ? idsByPage.get(clean) : null;
      if (target && hash && !target.has(hash)) pageProblems.push(`跨页锚点 ${u} 目标不存在`);
      continue;
    }
    if (pagePaths.has(clean)) stats.internal += 1;
    else if (redirectFrom.has(clean)) stats.redirects += 1;
    else if (imageExt.test(clean) || assetUrls.has(clean) || clean.startsWith('/_a/')) {
      stats.assets += 1;
      if (clean.startsWith('/_a/') && !assetUrls.has(clean)) pageProblems.push(`素材 ${clean} 不在上传清单里`);
    } else {
      stats.unknown += 1;
      pageProblems.push(`未知链接 ${clean}`);
    }
  }
  if (pageProblems.length) problems.push({ path: p.path, issues: [...new Set(pageProblems)] });
  perPage.push({ path: p.path, links: links.length });
}

const report = {
  pages: pages.length,
  stats,
  externalHosts: Object.fromEntries([...external.entries()].sort((a, b) => b[1] - a[1])),
  assetsInMap: assetUrls.size,
  problems,
};
fs.writeFileSync(path.join('.migrate', 'link-audit.json'), JSON.stringify({ ...report, perPage }, null, 1));
console.log(JSON.stringify(report, null, 1));
