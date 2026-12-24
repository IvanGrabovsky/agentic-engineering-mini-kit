import { readdirSync, lstatSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { projectsDir } from '../claude/index.js';

let memoizedSessions = new Map();

function numericUsage(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function optionalUsage(value) {
  return value === undefined ? 0 : numericUsage(value) ? value : null;
}

function readSession(file, projectId, stats) {
  let lines;
  try {
    lines = readFileSync(file, 'utf8').split(/\r?\n/);
  } catch {
    return null;
  }

  const answers = new Map();
  let title = '';
  let projectPath = '';

  for (const line of lines) {
    if (!line.trim()) continue;

    let record;
    try {
      record = JSON.parse(line);
    } catch {
      return null;
    }

    if (record?.type === 'ai-title' && typeof record.aiTitle === 'string' && record.aiTitle.trim()) {
      title = record.aiTitle.trim();
    }
    if (typeof record?.cwd === 'string' && record.cwd) projectPath = record.cwd;
    if (record?.type !== 'assistant') continue;

    const message = record.message;
    if (typeof message?.id !== 'string' || !message.id) return null;
    if (answers.has(message.id)) continue;

    const timestamp = Date.parse(record.timestamp);
    const usage = message.usage;
    if (!Number.isFinite(timestamp)
      || typeof message.model !== 'string'
      || !message.model
      || !usage
      || !numericUsage(usage.input_tokens)
      || !numericUsage(usage.output_tokens)) return null;

    const cacheRead = optionalUsage(usage.cache_read_input_tokens);
    const cacheCreation = optionalUsage(usage.cache_creation_input_tokens);
    if (cacheRead === null || cacheCreation === null) return null;

    answers.set(message.id, {
      timestamp,
      model: message.model,
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
      cacheReadTokens: cacheRead,
      cacheCreationTokens: cacheCreation,
    });
  }

  if (!answers.size) return null;

  const answerRows = [...answers.values()];
  const tokenTotals = answerRows.reduce((totals, answer) => ({
    input: totals.input + answer.inputTokens,
    output: totals.output + answer.outputTokens,
    cacheRead: totals.cacheRead + answer.cacheReadTokens,
    cacheCreation: totals.cacheCreation + answer.cacheCreationTokens,
  }), { input: 0, output: 0, cacheRead: 0, cacheCreation: 0 });

  return {
    id: basename(file, '.jsonl'),
    projectId,
    projectPath: projectPath || null,
    title: title || basename(file, '.jsonl'),
    modifiedAt: stats.mtimeMs,
    answers: answerRows,
    tokenTotals,
    totalTokens: tokenTotals.input + tokenTotals.output + tokenTotals.cacheRead + tokenTotals.cacheCreation,
  };
}

export function indexSessions({ projectsDirectory = projectsDir() } = {}) {
  let projectNames;
  try {
    projectNames = readdirSync(projectsDirectory);
  } catch {
    memoizedSessions = new Map();
    return { sessions: [], skippedSessions: 0, skippedProjects: 0 };
  }

  const sessions = [];
  const nextMemoizedSessions = new Map();
  let skippedSessions = 0;
  let skippedProjects = 0;

  for (const projectId of projectNames) {
    const projectDirectory = join(projectsDirectory, projectId);
    let projectStats;
    try {
      projectStats = lstatSync(projectDirectory);
    } catch {
      skippedProjects += 1;
      continue;
    }
    if (!projectStats.isDirectory()) continue;

    let names;
    try {
      names = readdirSync(projectDirectory);
    } catch {
      skippedProjects += 1;
      continue;
    }

    for (const name of names) {
      if (!name.endsWith('.jsonl')) continue;
      const file = join(projectDirectory, name);
      let stats;
      try {
        stats = lstatSync(file);
      } catch {
        skippedSessions += 1;
        continue;
      }
      if (!stats.isFile()) continue;

      const previous = memoizedSessions.get(file);
      const cached = previous
        && previous.size === stats.size
        && previous.mtimeMs === stats.mtimeMs;
      const session = cached ? previous.session : readSession(file, projectId, stats);
      nextMemoizedSessions.set(file, {
        size: stats.size,
        mtimeMs: stats.mtimeMs,
        session,
      });
      if (session) sessions.push(session);
      else skippedSessions += 1;
    }
  }

  memoizedSessions = nextMemoizedSessions;
  sessions.sort((left, right) => left.projectId.localeCompare(right.projectId) || left.id.localeCompare(right.id));
  return { sessions, skippedSessions, skippedProjects };
}
