/**
 * Migration gate: redirect_check + site check, printing compact summaries.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const config = JSON.parse(fs.readFileSync(path.join(os.homedir(), '.workbuddy', 'mcp.json'), 'utf8'));
const server = config.mcpServers['gefeisites-duckweed1014'];
const site = process.env.SITE_ID || 's_0q483j0a2o1f0k';
const mode = process.env.GATE_MODE || 'redirects';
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

await rpc({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'gate', version: '1' } } });
await rpc({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });

if (mode === 'redirects') {
  const pages = JSON.parse(fs.readFileSync(path.join(root, 'dist', 'pages.json'), 'utf8'));
  const { prunedRedirects } = await import(pathToFileURL(path.join(root, 'lib', 'pruned-redirects.mjs')).href);
  // `/troubleshooting/:slug+` is a Next.js wildcard the engine has no from-pattern for;
  // the migration writes those legacy children as explicit redirects, so probe them by name
  // instead of asking for a URL that never existed.
  const legacyChildren = [
    'cant-rejoin-after-disconnect',
    'crossplay-switch-2',
    'save-corrupted-or-missing',
    'voice-chat-not-working',
    'white-screen-and-crash',
  ].map((slug) => `/troubleshooting/${slug}`);
  const urls = [
    ...pages.map((page) => page.path),
    ...prunedRedirects.filter((rule) => !rule.source.endsWith('/:slug+')).map((rule) => rule.source),
    ...legacyChildren,
    '/sitemap.xml',
    '/robots.txt',
    '/llms.txt',
  ];
  const result = await callTool('redirect_check', { site, urls });
  console.log('summary:', JSON.stringify(result.summary || result, null, 1).slice(0, 800));
  const rows = result.rows || result.items || result.results || [];
  const bad = rows.filter((row) => (row.kind && row.kind !== 'page' && row.kind !== 'redirect') || row.problems?.length || row.note?.includes('不存在'));
  console.log('rows:', rows.length, 'suspicious:', bad.length);
  bad.slice(0, 25).forEach((row) => console.log(' -', JSON.stringify(row).slice(0, 260)));
} else {
  let round = 0;
  for (;;) {
    round += 1;
    const result = await callTool('check', { site });
    console.log(`check round ${round}: done=${result.done} ok=${result.ok} errors=${result.errors ?? result.counts?.errors} checked=${result.checked ?? ''}`);
    if (result.errors && result.errors.length) {
      result.errors.slice(0, 20).forEach((row) => console.log('  ERROR', JSON.stringify(row).slice(0, 300)));
    }
    if (result.done) {
      const raw = Array.isArray(result.findings) ? result.findings : Array.isArray(result.warnings) ? result.warnings : [];
      const warnings = raw;
      if (!warnings.length && raw && typeof raw === 'object') {
        console.log('warnings (shape not a list):', JSON.stringify(raw).slice(0, 600));
        break;
      }
      const counts = {};
      for (const row of warnings) {
        const key = row.rule || row.code || row.kind || row.level || 'warn';
        counts[key] = (counts[key] || 0) + 1;
      }
      console.log('warnings:', warnings.length, JSON.stringify(counts));
      warnings.slice(0, 12).forEach((row) => console.log('  WARN', JSON.stringify(row).slice(0, 240)));
      break;
    }
    if (round > 4) break;
  }
}
