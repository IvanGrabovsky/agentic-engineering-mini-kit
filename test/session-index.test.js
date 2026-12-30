import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixtureHome } from './helpers.js';

let indexSessions;
let buildDashboard;
try {
  ({ indexSessions, buildDashboard } = await import('../lib/sessions/index.js'));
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

function sessionForModel(id, projectId, model, tokens, modifiedAt = Date.UTC(2026, 7, 20, 12)) {
  return {
    id,
    projectId,
    projectPath: `/demo/${projectId}`,
    title: id,
    modifiedAt,
    answers: [{
      timestamp: modifiedAt,
      model,
      inputTokens: tokens,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
    }],
    tokenTotals: { input: tokens, output: 0, cacheRead: 0, cacheCreation: 0 },
    totalTokens: tokens,
  };
}

test('includes a session by answer timestamps even when file mtime differs', () => {
  const session = sessionForModel(
    'session-answer-in-period',
    'project-a',
    'model-a',
    100,
    Date.UTC(2026, 0, 1, 12),
  );
  session.answers = [{
    timestamp: Date.UTC(2026, 7, 23, 12),
    model: 'model-a',
    inputTokens: 100,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
  }];

  const dashboard = buildDashboard({
    sessions: [session],
    skippedSessions: 0,
    skippedProjects: 0,
  }, {
    now: new Date(2026, 7, 23, 12),
    period: 30,
  });

  assert.equal(dashboard.sessions.length, 1);
  assert.equal(dashboard.summary.sessionCount, 1);
});

test('excludes answers outside the selected period', () => {
  const session = sessionForModel(
    'session-outside-period',
    'project-a',
    'model-a',
    100,
    Date.UTC(2026, 7, 23, 12),
  );
  session.answers = [{
    timestamp: Date.UTC(2026, 0, 1, 12),
    model: 'model-a',
    inputTokens: 100,
    outputTokens: 0,
    cacheReadTokens: 0,
    cacheCreationTokens: 0,
  }];
  session.totalTokens = 100;

  const dashboard = buildDashboard({
    sessions: [session],
    skippedSessions: 0,
    skippedProjects: 0,
  }, {
    now: new Date(2026, 7, 23, 12),
    period: 30,
  });

  assert.equal(dashboard.summary.turns, 0);
  assert.equal(dashboard.summary.tokens, 0);
  assert.equal(dashboard.summary.activeDays, 0);
  assert.equal(dashboard.summary.sessionCount, 0);
  assert.equal(dashboard.sessions.length, 0);
  assert.deepEqual(dashboard.projects, []);
  assert.deepEqual(dashboard.models, []);
  assert.equal(dashboard.daily.tokensByType.length, 0);
});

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

test('extracts allowed session metadata without retaining conversation payload fields', () => {
  assert.equal(typeof indexSessions, 'function', 'session index module must export indexSessions');
  const projectsDirectory = temporaryProjects();
  const projectDirectory = join(projectsDirectory, 'project-id');
  mkdirSync(projectDirectory, { recursive: true });
  const file = join(projectDirectory, '12345678-1234-4234-8234-123456789abc.jsonl');
  writeFileSync(file, [
    JSON.stringify({ type: 'ai-title', aiTitle: 'Privacy-safe title' }),
    JSON.stringify({
      type: 'assistant',
      timestamp: '2026-08-20T09:00:00.000Z',
      cwd: '/demo/project',
      content: 'PRIVATE_CONVERSATION_SENTINEL',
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
    }),
  ].join('\n'));

  const result = indexSessions({ projectsDirectory });

  assert.equal(result.sessions.length, 1);
  assert.equal(result.sessions[0].title, 'Privacy-safe title');
  assert.equal(result.sessions[0].projectPath, '/demo/project');
  assert.equal(result.sessions[0].totalTokens, 15);
  assert.doesNotMatch(JSON.stringify(result.sessions[0]), /PRIVATE_CONVERSATION_SENTINEL/);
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

test('defaults to 30 local calendar days and filters to a selected project', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });
  const now = new Date(2026, 11, 23, 12);

  const dashboard = buildDashboard(index, { now });
  assert.equal(dashboard.period, 30);
  assert.equal(dashboard.sessions.length, 5);

  const project = buildDashboard(index, {
    now,
    period: '30',
    project: '-Users-demo-sources-checkout-api',
  });
  assert.equal(project.sessions.length, 3);
  assert.ok(project.sessions.every((session) => session.projectId === '-Users-demo-sources-checkout-api'));
});

test('rejects an invalid period and keeps the previous valid period with an explanation', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });
  const dashboard = buildDashboard(index, {
    now: new Date(2026, 11, 23, 12),
    period: '14',
    previousPeriod: '7',
  });

  assert.equal(dashboard.period, 7);
  assert.ok(dashboard.periodError);
  assert.deepEqual(dashboard.availablePeriods, [7, 30, 90]);
});

test('distinguishes an empty period from the absence of readable sessions', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });

  const outsidePeriod = buildDashboard(index, {
    now: new Date(2026, 10, 1, 12),
    period: '7',
  });
  assert.deepEqual(outsidePeriod.sessions, []);
  assert.equal(outsidePeriod.emptyReason, 'outside-period');

  const noReadableSessions = buildDashboard({
    sessions: [],
    skippedSessions: 0,
    skippedProjects: 0,
  }, { now: new Date(2026, 10, 1, 12) });
  assert.equal(noReadableSessions.emptyReason, 'no-readable-sessions');
});

test('summarizes eligible sessions, local active days, agent answers, and tokens', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });
  const dashboard = buildDashboard(index, { now: new Date(2026, 11, 23, 12) });

  assert.deepEqual(dashboard.summary, {
    sessionCount: 5,
    activeDays: 4,
    turns: 9,
    tokens: 193040,
  });
});

test('aggregates projects after the shared filters and keeps unreadable counts separate', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });
  const dashboard = buildDashboard({ ...index, skippedProjects: 2 }, {
    now: new Date(2026, 11, 23, 12),
    project: '-Users-demo-sources-checkout-api',
  });

  assert.ok(Array.isArray(dashboard.projects), 'dashboard must contain project rows');
  assert.equal(dashboard.projects.length, 1);
  assert.deepEqual(dashboard.projects[0], {
    id: '-Users-demo-sources-checkout-api',
    name: 'checkout-api',
    path: '/Users/demo/sources/checkout-api',
    sessionCount: 3,
    tokens: 112470,
    rank: 1,
    colorSlot: 0,
  });
  assert.equal(dashboard.skippedProjects, 2);
});

test('builds daily project session and token series after the period and project filters', () => {
  const firstSession = sessionForModel('session-a', 'project-a', 'model-a', 10, Date.UTC(2026, 7, 22, 12));
  firstSession.answers[0] = {
    ...firstSession.answers[0],
    timestamp: Date.UTC(2026, 7, 21, 12),
    outputTokens: 4,
    cacheReadTokens: 2,
    cacheCreationTokens: 1,
  };
  const secondSession = sessionForModel('session-b', 'project-a', 'model-a', 20, Date.UTC(2026, 7, 22, 18));
  secondSession.answers[0].outputTokens = 5;

  const dashboard = buildDashboard({
    sessions: [
      firstSession,
      secondSession,
      sessionForModel('session-c', 'project-b', 'model-b', 50, Date.UTC(2026, 7, 23, 12)),
    ],
    skippedSessions: 0,
    skippedProjects: 0,
  }, {
    now: new Date(2026, 7, 23, 12),
    period: 7,
    project: 'project-a',
  });

  assert.deepEqual(dashboard.daily.days, [
    '2026-08-17',
    '2026-08-18',
    '2026-08-19',
    '2026-08-20',
    '2026-08-21',
    '2026-08-22',
    '2026-08-23',
  ]);
  assert.deepEqual(dashboard.daily.sessionsByProject, [{
    projectId: 'project-a',
    name: 'project-a',
    colorSlot: 0,
    values: [0, 0, 0, 0, 0, 2, 0],
  }]);
  assert.deepEqual(dashboard.daily.tokensByType, [{
    type: 'input',
    total: 30,
    values: [0, 0, 0, 0, 10, 20, 0],
  }, {
    type: 'output',
    total: 9,
    values: [0, 0, 0, 0, 4, 5, 0],
  }, {
    type: 'cache',
    total: 3,
    values: [0, 0, 0, 0, 3, 0, 0],
  }]);
});

test('does not invent a project name or path when project metadata is absent', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });
  const session = {
    ...index.sessions[0],
    projectId: 'unreadable-project',
    projectPath: null,
  };
  const dashboard = buildDashboard({
    sessions: [session],
    skippedSessions: 0,
    skippedProjects: 0,
  }, { now: new Date(2026, 11, 23, 12) });

  assert.ok(Array.isArray(dashboard.projects), 'dashboard must contain project rows');
  assert.equal(dashboard.projects[0].name, null);
  assert.equal(dashboard.projects[0].path, null);
  assert.equal(dashboard.projects[0].sessionCount, 1);
});

test('aggregates model token shares within the selected project', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const dashboard = buildDashboard({
    sessions: [
      sessionForModel('session-a', 'project-a', 'model-a', 100),
      sessionForModel('session-b', 'project-a', 'model-b', 300),
      sessionForModel('session-c', 'project-b', 'model-c', 9000),
    ],
    skippedSessions: 0,
    skippedProjects: 0,
  }, {
    now: new Date(2026, 7, 23, 12),
    project: 'project-a',
  });

  assert.ok(Array.isArray(dashboard.models), 'dashboard must contain model rows');
  assert.deepEqual(dashboard.models, [
    { model: 'model-b', tokens: 300, share: 0.75, rank: 1, colorSlot: 0 },
    { model: 'model-a', tokens: 100, share: 0.25, rank: 2, colorSlot: 1 },
  ]);
});

test('returns no model rows when the filtered token total is zero', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const dashboard = buildDashboard({
    sessions: [sessionForModel('session-a', 'project-a', 'model-a', 0)],
    skippedSessions: 0,
    skippedProjects: 0,
  }, { now: new Date(2026, 7, 23, 12) });

  assert.ok(Array.isArray(dashboard.models), 'dashboard must contain model rows');
  assert.deepEqual(dashboard.models, []);
});

test('sorts recent sessions newest-first, breaks ties by ID, and caps the list at 20', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const sessions = Array.from({ length: 25 }, (_, index) => (
    sessionForModel(`session-${String(24 - index).padStart(2, '0')}`, 'project-a', 'model-a', 1)
  ));
  const dashboard = buildDashboard({
    sessions,
    skippedSessions: 0,
    skippedProjects: 0,
  }, { now: new Date(2026, 7, 23, 12) });

  assert.ok(Array.isArray(dashboard.recentSessions), 'dashboard must contain recent session rows');
  assert.equal(dashboard.recentSessions.length, 20);
  assert.deepEqual(dashboard.recentSessions.slice(0, 3).map((session) => session.id), [
    'session-00',
    'session-01',
    'session-02',
  ]);
});

test('searches literal case-insensitive titles and project paths without changing source files', () => {
  assert.equal(typeof buildDashboard, 'function', 'session index must export buildDashboard');
  const file = join(
    fixtureHome,
    'projects',
    '-Users-demo-sources-checkout-api',
    'aaaaaaaa-1111-4111-8111-111111111111.jsonl',
  );
  const before = readFileSync(file, 'utf8');
  const index = indexSessions({ projectsDirectory: join(fixtureHome, 'projects') });

  const titleMatch = buildDashboard(index, {
    now: new Date(2026, 11, 23, 12),
    q: 'IDEMPOTENCY',
  });
  assert.ok(Array.isArray(titleMatch.recentSessions), 'dashboard must contain recent session rows');
  assert.equal(titleMatch.recentSessions.length, 1);
  assert.equal(titleMatch.recentSessions[0].title, 'Idempotency key test fix');

  const pathMatch = buildDashboard(index, {
    now: new Date(2026, 11, 23, 12),
    q: 'WEB-SHOP',
  });
  assert.ok(Array.isArray(pathMatch.recentSessions), 'dashboard must contain recent session rows');
  assert.equal(pathMatch.recentSessions.length, 1);
  assert.equal(pathMatch.recentSessions[0].projectPath, '/Users/demo/sources/web-shop');

  const noMatch = buildDashboard(index, {
    now: new Date(2026, 11, 23, 12),
    q: '[a-z]',
  });
  assert.ok(Array.isArray(noMatch.recentSessions), 'dashboard must contain recent session rows');
  assert.deepEqual(noMatch.recentSessions, []);
  assert.equal(noMatch.searchEmpty, true);
  assert.equal(readFileSync(file, 'utf8'), before);
});
