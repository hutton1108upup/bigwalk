import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';

async function runBootstrap(hostname) {
  const analytics = await import('../lib/google-analytics.mjs');
  const injected = [];
  const context = {
    Date,
    location: { hostname },
    document: {
      createElement: (tag) => ({ tag, async: false, src: '' }),
      head: { appendChild: (node) => injected.push(node) },
    },
  };
  context.window = context;

  vm.runInNewContext(analytics.createGoogleAnalyticsBootstrap(), context);

  return {
    injected,
    calls: (context.dataLayer ?? []).map((entry) => Array.from(entry)),
  };
}

test('Google Analytics bootstrap records the GA4 initialization and configured property on the canonical host', async () => {
  const analytics = await import('../lib/google-analytics.mjs').catch(() => null);

  assert.ok(analytics, 'the Google Analytics bootstrap exists');

  const { injected, calls } = await runBootstrap('bigwalkwalkthrough.com');

  assert.equal(injected.length, 1, 'gtag.js is injected once on production');
  assert.equal(injected[0].tag, 'script');
  assert.equal(injected[0].async, true);
  assert.match(injected[0].src, /googletagmanager\.com\/gtag\/js\?id=G-1EFZKE8S00/);

  assert.equal(calls.length, 2);
  assert.equal(calls[0][0], 'js');
  assert.ok(calls[0][1] instanceof Date);
  assert.deepEqual(calls[1], ['config', 'G-1EFZKE8S00']);
});

test('Google Analytics stays completely inert on localhost and preview hosts', async () => {
  for (const hostname of ['localhost', '127.0.0.1', 'bigwalkwalkthrough.pages.dev']) {
    const { injected, calls } = await runBootstrap(hostname);

    assert.equal(injected.length, 0, `gtag.js must not load on ${hostname}`);
    assert.equal(calls.length, 0, `no GA4 hits may be queued on ${hostname}`);
  }
});
