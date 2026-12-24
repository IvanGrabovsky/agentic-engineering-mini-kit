import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixtureHome } from './helpers.js';

let indexSessions;
try {
  ({ indexSessions } = await import('../lib/sessions/index.js'));
} catch (error) {
  if (error.code !== 'ERR_MODULE_NOT_FOUND'
    || error.url !== new URL('../lib/sessions/index.js', import.meta.url).href) throw error;
}

const temporaryRoots = [];
after(() => {
  for (const root of temporaryRoots) rmSync(root, { recursive: true, force: true });
});

function temporaryProjects() {
  const root = mkdtempSync(join(tmpdir(), 'agent-ops-session-index-'));
  temporaryRoots.push(root);
  return join(root, 'projects');
}

function assistantRecord(title) {
  return [
    ...(title ? [{ type: 'ai-title', aiTitle: title }] : []),
    {
      type: 'assistant',
      timestamp: '2026-08-20T09:00:00.000Z',
      cwd: '/demo/project',
      message: {
        id: 'message-1',
        model: 'model-a',
        usage: {
          input_tokens: 4,
          output_tokens: 6,
          cache_read_input_tokens: 2,
          cache_creation_input_tokens: 3,
        },
      },
    },
  ].map((record) => JSON.stringify(record)).join('\n');
}

test('indexes eligible fixture sessions and counts records missing required metrics', () => {
  assert.equal(typeof indexSessions, 'function', 'session index module must export indexSessions');
  const result = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });

  assert.equal(result.sessions.length, 5);
  assert.equal(result.skippedSessions, 1);
  assert.equal(result.skippedProjects, 0);

  const untitled = result.sessions.find((session) => session.id === 'bbbbbbbb-2222-4222-8222-222222222222');
  assert.equal(untitled.title, untitled.id);

  const titled = result.sessions.find((session) => session.id === 'aaaaaaaa-1111-4111-8111-111111111111');
  assert.equal(titled.title, 'Idempotency key test fix');
  assert.equal(titled.projectId, '-Users-demo-sources-checkout-api');
});

test('memoizes unchanged session metadata and invalidates it when file metadata changes', () => {
  assert.equal(typeof indexSessions, 'function', 'session index module must export indexSessions');
  const projectsDirectory = temporaryProjects();
  const projectDirectory = join(projectsDirectory, 'project-id');
  mkdirSync(projectDirectory, { recursive: true });
  const file = join(projectDirectory, '12345678-1234-4234-8234-123456789abc.jsonl');
  writeFileSync(file, assistantRecord('First title'));

  const first = indexSessions({ projectsDirectory });
  const repeated = indexSessions({ projectsDirectory });
  assert.strictEqual(repeated.sessions[0], first.sessions[0]);

  writeFileSync(file, assistantRecord('Updated title'));
  const changed = indexSessions({ projectsDirectory });
  assert.equal(changed.sessions[0].title, 'Updated title');
  assert.notStrictEqual(changed.sessions[0], first.sessions[0]);
});

test('skips sessions with incomplete required metadata instead of returning partial metrics', () => {
  assert.equal(typeof indexSessions, 'function', 'session index module must export indexSessions');
  const projectsDirectory = temporaryProjects();
  const projectDirectory = join(projectsDirectory, 'project-id');
  mkdirSync(projectDirectory, { recursive: true });
  writeFileSync(
    join(projectDirectory, '12345678-1234-4234-8234-123456789abc.jsonl'),
    JSON.stringify({
      type: 'assistant',
      timestamp: '2026-08-20T09:00:00.000Z',
      cwd: '/demo/project',
      message: { id: 'message-1', model: 'model-a' },
    }),
  );

  const result = indexSessions({ projectsDirectory });

  assert.deepEqual(result.sessions, []);
  assert.equal(result.skippedSessions, 1);
});
