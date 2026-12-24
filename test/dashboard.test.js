import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './helpers.js';

const home = mkdtempSync(join(tmpdir(), 'agent-ops-dashboard-test-'));
const now = new Date();
const timestamp = now.toISOString();

function addSession(projectId, projectPath, id, title, messageId) {
  const directory = join(home, 'projects', projectId);
  mkdirSync(directory, { recursive: true });
  const file = join(directory, `${id}.jsonl`);
  writeFileSync(file, [
    JSON.stringify({ type: 'ai-title', aiTitle: title }),
    JSON.stringify({
      type: 'assistant',
      timestamp,
      cwd: projectPath,
      message: {
        id: messageId,
        model: 'model-a',
        usage: {
          input_tokens: 10,
          output_tokens: 20,
          cache_read_input_tokens: 0,
          cache_creation_input_tokens: 0,
        },
      },
    }),
  ].join('\n'));
  utimesSync(file, now, now);
}

addSession(
  '-Users-demo-sources-checkout-api',
  '/Users/demo/sources/checkout-api',
  'aaaaaaaa-1111-4111-8111-111111111111',
  'Idempotency key test fix',
  'message-1',
);
addSession(
  '-Users-demo-sources-checkout-api',
  '/Users/demo/sources/checkout-api',
  'bbbbbbbb-2222-4222-8222-222222222222',
  'Second checkout task',
  'message-2',
);
addSession(
  '-Users-demo-sources-web-shop',
  '/Users/demo/sources/web-shop',
  'cccccccc-3333-4333-8333-333333333333',
  'Cart rewrite',
  'message-3',
);
process.env.CLAUDE_HOME = home;

const server = await startServer();
after(async () => {
  await server.close();
  rmSync(home, { recursive: true, force: true });
});

test('GET / renders the default dashboard view model', async () => {
  const response = await server.get('/');
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /data-period="30"/);
  assert.match(html, /3 sessions/);
});

test('GET / applies period, project, and search query state to the rendered panels', async () => {
  const query = new URLSearchParams({
    period: '7',
    project: '-Users-demo-sources-checkout-api',
    q: 'IDEMPOTENCY',
  });
  const response = await server.get(`/?${query}`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /data-period="7"/);
  assert.match(html, /data-project="-Users-demo-sources-checkout-api"/);
  assert.match(html, /2 sessions/);
  assert.match(html, /Idempotency key test fix/);
  assert.doesNotMatch(html, /Cart rewrite/);
});

test('GET /api/health keeps reporting the configured source and home', async () => {
  const response = await server.json('/api/health');

  assert.equal(response.ok, true);
  assert.ok(response.sources.some((source) => source.id === 'claude'));
  assert.equal(response.claudeHome, home);
});
