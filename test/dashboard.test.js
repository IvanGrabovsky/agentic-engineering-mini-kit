import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { startServer } from './helpers.js';

const home = mkdtempSync(join(tmpdir(), 'agent-ops-dashboard-test-'));
const sessionFiles = [];
const now = new Date();
const timestamp = now.toISOString();

function addSession(projectId, projectPath, id, title, messageId, model = 'model-a') {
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
        model,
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
  sessionFiles.push(file);
}

function addIncompleteSession() {
  const directory = join(home, 'projects', '-Users-demo-sources-checkout-api');
  const file = join(directory, 'dddddddd-4444-4444-8444-444444444444.jsonl');
  writeFileSync(file, JSON.stringify({
    type: 'assistant',
    timestamp,
    cwd: '/Users/demo/sources/checkout-api',
    message: { id: 'message-incomplete', model: 'model-a' },
  }));
  utimesSync(file, now, now);
  sessionFiles.push(file);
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
  '<img src=x onerror=alert(1)>',
  'message-2',
);
addSession(
  '-Users-demo-sources-web-shop',
  '/Users/demo/sources/web-shop',
  'cccccccc-3333-4333-8333-333333333333',
  'Cart rewrite',
  'message-3',
  'model-b',
);
addIncompleteSession();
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
  assert.match(html, /class="stat-value">3<\/strong>/);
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
  assert.match(html, /class="stat-value">2<\/strong>/);
  assert.match(html, /data-panel="charts"/);
  assert.match(html, /data-series-id="-Users-demo-sources-checkout-api"/);
  assert.doesNotMatch(html, /data-series-id="-Users-demo-sources-web-shop"|model-b/);
  assert.match(html, /Idempotency key test fix/);
  assert.doesNotMatch(html, /Cart rewrite/);
});

test('GET /api/health keeps reporting the configured source and home', async () => {
  const response = await server.json('/api/health');

  assert.equal(response.ok, true);
  assert.ok(response.sources.some((source) => source.id === 'claude'));
  assert.equal(response.claudeHome, home);
});

test('only loopback Host headers can access the dashboard', async () => {
  const allowed = await server.get('/', {
    headers: { host: 'localhost:4180' },
  });
  assert.equal(allowed.status, 200);

  const blocked = await server.get('/', {
    headers: { host: 'attacker.example' },
  });
  assert.equal(blocked.status, 403);
  assert.equal(await blocked.text(), 'Forbidden');
});

test('invalid periods retain the previous selection and explain the accepted presets', async () => {
  const html = await server.text('/?period=14&previousPeriod=7');

  assert.match(html, /data-period="7"/);
  assert.match(html, /Choose 7, 30, or 90 days/);
  assert.match(html, /aria-current="true"/);
});

test('partial data reports skipped sessions without exposing their source error', async () => {
  const html = await server.text('/');

  assert.match(html, /class="note"/);
  assert.match(html, /1 session skipped/);
  assert.doesNotMatch(html, /message-incomplete/);
});

test('empty states distinguish data outside the period from no readable sessions', async () => {
  const oldDate = new Date(2020, 0, 1);
  const originalContents = new Map();
  for (const file of sessionFiles) {
    const original = readFileSync(file, 'utf8');
    originalContents.set(file, original);
    const lines = original.split(/\r?\n/).map((line) => {
      if (!line.trim()) return line;
      try {
        const record = JSON.parse(line);
        if (record.type === 'assistant') record.timestamp = oldDate.toISOString();
        return JSON.stringify(record);
      } catch {
        return line;
      }
    });
    writeFileSync(file, lines.join('\n'));
  }

  try {
    const outsidePeriod = await server.text('/');
    assert.match(outsidePeriod, /class="empty"/);
    assert.match(outsidePeriod, /No sessions in this period/);
    assert.doesNotMatch(outsidePeriod, /No readable sessions with required metadata/);
    assert.doesNotMatch(outsidePeriod, /data-panel="charts"|class="spark"/);
  } finally {
    for (const file of sessionFiles) {
      writeFileSync(file, originalContents.get(file));
      utimesSync(file, now, now);
    }
  }

  const emptyHome = mkdtempSync(join(tmpdir(), 'agent-ops-empty-home-'));
  const previousHome = process.env.CLAUDE_HOME;
  process.env.CLAUDE_HOME = emptyHome;
  try {
    const noReadableSessions = await server.text('/');
    assert.match(noReadableSessions, /class="empty"/);
    assert.match(noReadableSessions, /No readable sessions with required metadata/);
  } finally {
    process.env.CLAUDE_HOME = previousHome;
    rmSync(emptyHome, { recursive: true, force: true });
  }
});

test('renders the summary, project, model, and recent-session panels with escaped data', async () => {
  const html = await server.text('/');

  assert.match(html, /class="stats"/);
  assert.match(html, /Sessions/);
  assert.match(html, /Active days/);
  assert.match(html, /Agent answers/);
  assert.match(html, /Tokens/);
  assert.match(html, /data-panel="projects"/);
  assert.match(html, /data-panel="charts"/);
  assert.match(html, /data-panel="models"/);
  assert.match(html, /data-panel="recent"/);
  assert.match(html, /class="spark"/);
  assert.match(html, /aria-label="Sessions by project"/);
  assert.match(html, /aria-label="Tokens by type"/);
  assert.match(html, /data-tip=/);
  assert.match(html, /class="models-bar"/);
  assert.match(html, /href="\/sessions\/bbbbbbbb-2222-4222-8222-222222222222"/);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.doesNotMatch(html, /<img src=x onerror=alert\(1\)>/);
});

test('serves chart tooltips through a local text-only script', async () => {
  const response = await server.get('/chart-tips.js');
  const script = await response.text();

  assert.equal(response.status, 200);
  assert.match(script, /textContent/);
  assert.doesNotMatch(script, /innerHTML/);
});

test('shows a clear empty result for a search with no matching recent sessions', async () => {
  const html = await server.text('/?q=does-not-exist');

  assert.match(html, /No sessions match your search/);
  assert.match(html, /class="stat-value">3<\/strong>/);
  assert.doesNotMatch(html, /href="\/sessions\//);
});
