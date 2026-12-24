import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import {
  copyFileSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { indexSessions } from '../lib/sessions/index.js';
import { repoRoot, startServer } from './helpers.js';
import { sessionFiles } from './oracle.js';

const previousHome = process.env.CLAUDE_HOME;
const root = mkdtempSync(join(tmpdir(), 'agent-ops-performance-'));
const templateFile = join(root, 'template.jsonl');
const now = new Date();
const timestamp = now.toISOString();
const projectId = '-Users-demo-synthetic-project';
const projectPath = '/Users/demo/synthetic-project';
const sampleCount = 20;
const sessionCount = 100;
const homes = [];

writeFileSync(templateFile, [
  JSON.stringify({ type: 'ai-title', aiTitle: 'Synthetic session' }),
  JSON.stringify({
    type: 'assistant',
    timestamp,
    cwd: projectPath,
    content: 'PRIVATE_CONVERSATION_SENTINEL',
    message: {
      id: 'synthetic-answer',
      model: 'model-a',
      usage: {
        input_tokens: 1,
        output_tokens: 2,
        cache_read_input_tokens: 0,
        cache_creation_input_tokens: 0,
      },
    },
  }),
].join('\n'));
utimesSync(templateFile, now, now);

const filenames = Array.from({ length: sessionCount }, (_, index) => (
  `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}.jsonl`
));
for (let sample = 0; sample < sampleCount; sample += 1) {
  const home = join(root, `home-${sample}`);
  const projectDirectory = join(home, 'projects', projectId);
  mkdirSync(projectDirectory, { recursive: true });
  for (const filename of filenames) copyFileSync(templateFile, join(projectDirectory, filename));
  homes.push(home);
}

process.env.CLAUDE_HOME = homes[0];
const server = await startServer();
after(async () => {
  await server.close();
  process.env.CLAUDE_HOME = previousHome;
  rmSync(root, { recursive: true, force: true });
});

function percentile95(samples) {
  const sorted = [...samples].sort((left, right) => left - right);
  return sorted[Math.ceil(sorted.length * 0.95) - 1];
}

test('100-session initial renders and filter refreshes meet the performance and privacy gates', async (t) => {
  const originalContent = readFileSync(templateFile, 'utf8');
  const initialRenderTimes = [];

  for (const home of homes) {
    process.env.CLAUDE_HOME = home;
    const startedAt = performance.now();
    const response = await server.get('/');
    const html = await response.text();
    initialRenderTimes.push(performance.now() - startedAt);

    assert.equal(response.status, 200);
    assert.match(html, /class="stat-value">100<\/strong>/);
    assert.match(html, /data-panel="charts"/);
    assert.match(html, /class="spark"/);
    assert.match(html, /chart-tips\.js/);
    assert.doesNotMatch(html, /PRIVATE_CONVERSATION_SENTINEL/);
  }

  const initialRenderP95 = percentile95(initialRenderTimes);
  assert.ok(
    initialRenderP95 <= 250,
    `initial render p95 ${initialRenderP95.toFixed(2)}ms exceeds 250ms`,
  );

  const projectsDirectory = join(homes.at(-1), 'projects');
  const files = sessionFiles(projectsDirectory);
  const index = indexSessions({ projectsDirectory });
  const completeness = index.sessions.length / files.length;
  assert.ok(completeness >= 0.95, `index completeness ${(completeness * 100).toFixed(1)}% is below 95%`);

  const refreshTimes = [];
  for (let sample = 0; sample < sampleCount; sample += 1) {
    const startedAt = performance.now();
    const response = await server.get(`/?period=7&project=${encodeURIComponent(projectId)}&q=Synthetic`);
    await response.text();
    refreshTimes.push(performance.now() - startedAt);
  }
  const refreshP95 = percentile95(refreshTimes);
  assert.ok(refreshP95 <= 150, `filter refresh p95 ${refreshP95.toFixed(2)}ms exceeds 150ms`);
  t.diagnostic(`100-session initial render p95 ${initialRenderP95.toFixed(2)}ms; filter refresh p95 ${refreshP95.toFixed(2)}ms`);

  assert.equal(readFileSync(templateFile, 'utf8'), originalContent);
  const expectedFilenames = [...filenames].sort();
  for (const home of homes) {
    assert.deepEqual(readdirSync(home), ['projects']);
    assert.deepEqual(readdirSync(join(home, 'projects', projectId)).sort(), expectedFilenames);
  }

  const indexSource = readFileSync(join(repoRoot, 'lib', 'sessions', 'index.js'), 'utf8');
  assert.doesNotMatch(indexSource, /JSON\.parse\(line\)|record\.\s*(?:content|text|thinking)\b/);
  assert.doesNotMatch(indexSource, /\breadFileSync\b/);
  assert.doesNotMatch(indexSource, /\b(?:writeFileSync|appendFileSync|createWriteStream)\b/);
  const viewSource = readFileSync(join(repoRoot, 'views', 'session-index.js'), 'utf8');
  assert.doesNotMatch(viewSource, /\.(?:content|text|thinking)\b/);
});
