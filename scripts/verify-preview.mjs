/**
 * Fetch engine preview HTML for every page and assert the migration kept the
 * SEO surface intact (title, description, H1, JSON-LD, FAQ, assets).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.workbuddy', 'mcp.json'), 'utf8'));
const server = config.mcpServers['gefeisites-duckweed1014'];
const site = process.env.SITE_ID || 's_0q483j0a2o1f0k';
let sessionId = null;

async function rpc(payload) {
  const headers = { 'content-type': 'application/json', accept: 'application/json, text/event-stream' };
  if (server.headers?.Authorization) headers.authorization = server.headers.Authorization;
  if (sessionId) headers['mcp-session-id'] = sessionId;
  const res = await fetch(server.url, { method: 'POST', headers, body: JSON.stringify(payload) });
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionId = sid;
  const text = await res.text();
  if (!text.trim()) return null;
  if ((res.headers.get('content-type') || '').includes('text/event-stream')) {
    const datas = text.split('\n').filter((line) => line.startsWith('data:')).map((line) => line.slice(5).trim()).filter(Boolean);
    return datas.length ? JSON.parse(datas[datas.length - 1]) : null;
  }
  return JSON.parse(text);
}

async function callTool(name, args) {
  const response = await rpc({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args } });
  if (response?.error) throw new Error(response.error.message || 'rpc error');
  const result = response?.result || {};
  if (result.isError) throw new Error((result.content || []).map((p) => p.text).join(' '));
  const text = (result.content || []).filter((p) => p.type === 'text').map((p) => p.text).join('\n');
  try { return JSON.parse(text); } catch { return text; }
}

await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'verify', version: '1' } } });
await rpc({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });

const pages = JSON.parse(fs.readFileSync(path.join(root, 'dist', 'pages.json'), 'utf8'));
const only = process.env.ONLY_PATHS ? new Set(process.env.ONLY_PATHS.split(',').map((value) => (value.trim() === 'home' ? '/' : value.trim()))) : null;
const htmlDir = path.join(root, '.migrate', 'preview-html');
fs.mkdirSync(htmlDir, { recursive: true });

const problems = [];
let checked = 0;

for (const page of pages) {
  if (only && !only.has(page.path)) continue;
  let response;
  try {
    response = await callTool('preview', { site, path: page.path });
  } catch (error) {
    problems.push(`${page.path}: preview error ${error.message}`);
    continue;
  }
  const html = typeof response === 'string' ? response : response.html;
  const slug = page.path === '/' ? 'home' : page.path.replace(/^\//, '').replace(/\//g, '__');
  fs.writeFileSync(path.join(htmlDir, `${slug}.html`), html || '');
  checked += 1;
  if (!html) { problems.push(`${page.path}: empty preview html`); continue; }

  const title = (html.match(/<title>([^<]*)<\/title>/) || [])[1] || '';
  const desc = (html.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const h1Count = (html.match(/<h1[\s>]/g) || []).length;
  const ldBlocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => {
    try { return JSON.parse(m[1])['@type']; } catch { return 'PARSE_ERR'; }
  });
  const escaped = html.includes('&lt;main') || html.includes('&lt;section');
  const bodyBytes = Buffer.byteLength(page.body);

  const unescape = (value) => value.replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
  if (unescape(title) !== page.title) problems.push(`${page.path}: title mismatch\n    engine: ${title}\n    wanted: ${page.title}`);
  if (unescape(desc) !== page.description) problems.push(`${page.path}: description mismatch`);
  if (h1Count !== 1) problems.push(`${page.path}: h1 count ${h1Count}`);
  if (escaped) problems.push(`${page.path}: body html appears escaped`);
  if (page.content.faq?.length && !ldBlocks.includes('FAQPage')) problems.push(`${page.path}: FAQPage missing (content.faq=${page.content.faq.length})`);
  if (html.includes('/_next/')) problems.push(`${page.path}: leftover /_next/ reference`);
  if (!html.includes('/_a/')) problems.push(`${page.path}: no /_a/ assets`);

  console.log(`${page.path.padEnd(36)} h1:${h1Count} ld:[${ldBlocks.join(',')}] body:${Math.round(bodyBytes / 1024)}KB title:${title.length}ch`);
}

console.log(`\nchecked ${checked}/${pages.length}`);
if (problems.length) {
  console.log(`problems: ${problems.length}`);
  problems.forEach((line) => console.log(' - ' + line));
} else {
  console.log('no problems');
}
process.exit(problems.length ? 1 : 0);
