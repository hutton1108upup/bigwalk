/**
 * Minimal MCP (streamable HTTP) client so bulk writes can run from the shell
 * instead of streaming hundreds of KB of page HTML through the chat.
 *
 * Usage: node scripts/mcp-call.mjs <plan.json>
 *   plan.json = { "site": "s_...", "steps": [ { "tool": "page_upsert", "args": {...} }, ... ] }
 *
 * Credentials come from the local WorkBuddy MCP config at runtime; never hardcode.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const configPath = path.join(os.homedir(), '.workbuddy', 'mcp.json');
const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
const server = config.mcpServers?.['gefeisites-duckweed1014'];
if (!server) {
  console.error('gefeisites connector not found in mcp.json');
  process.exit(1);
}

const endpoint = server.url;
const auth = server.headers?.Authorization;
let sessionId = null;

async function rpc(payload) {
  const headers = {
    'content-type': 'application/json',
    accept: 'application/json, text/event-stream',
  };
  if (auth) headers.authorization = auth;
  if (sessionId) headers['mcp-session-id'] = sessionId;

  const res = await fetch(endpoint, { method: 'POST', headers, body: JSON.stringify(payload) });
  const sid = res.headers.get('mcp-session-id');
  if (sid) sessionId = sid;

  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 400)}`);
  if (!text.trim()) return null;

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('text/event-stream')) {
    const datas = text.split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);
    const last = datas[datas.length - 1];
    return last ? JSON.parse(last) : null;
  }
  return JSON.parse(text);
}

async function callTool(name, args) {
  const response = await rpc({ jsonrpc: '2.0', id: Date.now(), method: 'tools/call', params: { name, arguments: args } });
  if (!response) return { error: 'empty response' };
  if (response.error) return { error: response.error.message || JSON.stringify(response.error) };
  const result = response.result || {};
  if (result.isError) {
    return { error: (result.content || []).map((part) => part.text).join(' ').slice(0, 500) };
  }
  const text = (result.content || []).filter((part) => part.type === 'text').map((part) => part.text).join('\n');
  try {
    return { data: JSON.parse(text) };
  } catch {
    return { data: text };
  }
}

const planFile = process.argv[2];
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));

await rpc({
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'bigwalk-migration', version: '1.0.0' },
  },
});
await rpc({ jsonrpc: '2.0', method: 'notifications/initialized', params: {} });

let failures = 0;
let index = 0;
for (const step of plan.steps) {
  index += 1;
  const args = step.args || {};
  if (plan.site && !args.site) args.site = plan.site;
  const started = Date.now();
  let outcome;
  try {
    outcome = await callTool(step.tool, args);
  } catch (error) {
    outcome = { error: String(error.message || error) };
  }
  const ms = Date.now() - started;
  const label = step.label || args.path || args.from || args.tool || '';
  if (outcome.error) {
    failures += 1;
    console.log(`FAIL [${index}] ${step.tool} ${label} :: ${outcome.error}`);
  } else {
    const data = outcome.data;
    const brief = typeof data === 'string' ? data.slice(0, 120) : JSON.stringify(data).slice(0, 160);
    console.log(`ok   [${index}] ${step.tool} ${String(label).padEnd(38)} ${ms}ms ${brief}`);
  }
}

console.log(`\nsteps: ${plan.steps.length}, failures: ${failures}`);
process.exit(failures ? 1 : 0);
