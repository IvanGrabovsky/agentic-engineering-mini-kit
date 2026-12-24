import { readdirSync, lstatSync, openSync, readSync, closeSync } from 'node:fs';
import { basename, join } from 'node:path';
import { projectsDir } from '../claude/index.js';

let memoizedSessions = new Map();
const PERIODS = [7, 30, 90];

function periodValue(value) {
  return PERIODS.find((period) => value === period || value === String(period));
}

function localDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function answerInPeriod(answer, startKey, endKey) {
  const key = localDateKey(new Date(answer.timestamp));
  return key >= startKey && key <= endKey;
}

function answerTokens(answer) {
  return answer.inputTokens + answer.outputTokens
    + answer.cacheReadTokens + answer.cacheCreationTokens;
}

function summarizeSessions(sessions, startKey, endKey) {
  const activeDays = new Set();
  let turns = 0;
  let tokens = 0;

  for (const session of sessions) {
    for (const answer of session.answers) {
      if (!answerInPeriod(answer, startKey, endKey)) continue;
      turns += 1;
      tokens += answerTokens(answer);
      activeDays.add(localDateKey(new Date(answer.timestamp)));
    }
  }

  return {
    sessionCount: sessions.length,
    activeDays: activeDays.size,
    turns,
    tokens,
  };
}

function aggregateProjects(sessions, startKey, endKey) {
  const byId = new Map();
  for (const session of sessions) {
    let project = byId.get(session.projectId);
    if (!project) {
      project = {
        id: session.projectId,
        name: null,
        path: null,
        sessionCount: 0,
        tokens: 0,
      };
      byId.set(session.projectId, project);
    }

    project.sessionCount += 1;
    for (const answer of session.answers) {
      if (answerInPeriod(answer, startKey, endKey)) {
        project.tokens += answerTokens(answer);
      }
    }
    if (!project.path && session.projectPath) {
      project.path = session.projectPath;
      project.name = basename(session.projectPath) || null;
    }
  }

  return [...byId.values()]
    .sort((left, right) => right.sessionCount - left.sessionCount
      || right.tokens - left.tokens
      || left.id.localeCompare(right.id))
    .map((project, index) => ({
      ...project,
      rank: index + 1,
      colorSlot: index < 6 ? index : null,
    }));
}

function aggregateModels(sessions, startKey, endKey) {
  const byModel = new Map();
  for (const session of sessions) {
    for (const answer of session.answers) {
      if (!answerInPeriod(answer, startKey, endKey)) continue;
      let model = byModel.get(answer.model);
      if (!model) {
        model = { model: answer.model, tokens: 0 };
        byModel.set(answer.model, model);
      }
      model.tokens += answer.inputTokens
        + answer.outputTokens
        + answer.cacheReadTokens
        + answer.cacheCreationTokens;
    }
  }

  const rows = [...byModel.values()].sort((left, right) => right.tokens - left.tokens
    || left.model.localeCompare(right.model));
  const totalTokens = rows.reduce((total, row) => total + row.tokens, 0);
  if (!totalTokens) return [];

  return rows.map((row, index) => ({
    ...row,
    share: row.tokens / totalTokens,
    rank: index + 1,
    colorSlot: index < 4 ? index : null,
  }));
}

function aggregateDaily(sessions, projects, days) {
  const dayIndexes = new Map(days.map((day, index) => [day, index]));
  const projectSeries = new Map(projects.map((project) => [project.id, {
    projectId: project.id,
    name: project.name || 'Unknown project',
    colorSlot: project.colorSlot,
    values: Array(days.length).fill(0),
  }]));
  const tokenSeries = new Map([
    ['input', Array(days.length).fill(0)],
    ['output', Array(days.length).fill(0)],
    ['cache', Array(days.length).fill(0)],
  ]);

  for (const session of sessions) {
    const sessionDay = dayIndexes.get(localDateKey(new Date(session.modifiedAt)));
    const project = projectSeries.get(session.projectId);
    if (sessionDay !== undefined && project) project.values[sessionDay] += 1;

    for (const answer of session.answers) {
      const answerDay = dayIndexes.get(localDateKey(new Date(answer.timestamp)));
      if (answerDay === undefined) continue;
      tokenSeries.get('input')[answerDay] += answer.inputTokens;
      tokenSeries.get('output')[answerDay] += answer.outputTokens;
      tokenSeries.get('cache')[answerDay] += answer.cacheReadTokens + answer.cacheCreationTokens;
    }
  }

  return {
    days,
    sessionsByProject: [...projectSeries.values()],
    tokensByType: [...tokenSeries.entries()]
      .map(([type, values]) => ({
        type,
        total: values.reduce((total, value) => total + value, 0),
        values,
      }))
      .filter((series) => series.total > 0),
  };
}

function numericUsage(value) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function optionalUsage(value) {
  return value === undefined ? 0 : numericUsage(value) ? value : null;
}

function scanJsonObject(text, start = 0) {
  const fields = new Map();
  let index = start;

  while (index < text.length) {
    if (text[index] === '{') {
      index += 1;
      continue;
    }
    if (text[index] === '}') break;
    if (text[index] === ',') {
      index += 1;
      continue;
    }
    if (text[index] !== '"') {
      index += 1;
      continue;
    }

    const keyStart = index;
    index = scanJsonString(text, index);
    if (index >= text.length) break;

    let key;
    try {
      key = JSON.parse(text.slice(keyStart, index));
    } catch {
      continue;
    }

    while (text[index] && text[index] !== ':') index += 1;
    if (!text[index]) break;
    index += 1;
    while (text[index] && /\s/.test(text[index])) index += 1;

    const valueStart = index;
    index = scanJsonValue(text, index);
    fields.set(key, text.slice(valueStart, index));
  }

  return fields;
}

function scanJsonString(text, start) {
  let escaped = false;
  for (let index = start + 1; index < text.length; index += 1) {
    const character = text[index];
    if (escaped) {
      escaped = false;
    } else if (character === '\\') {
      escaped = true;
    } else if (character === '"') {
      return index + 1;
    }
  }
  return text.length;
}

function scanJsonValue(text, start) {
  if (text[start] === '"') return scanJsonString(text, start);
  if (text[start] === '{' || text[start] === '[') {
    const opening = text[start];
    const closing = opening === '{' ? '}' : ']';
    let depth = 0;
    let inString = false;
    let escaped = false;

    for (let index = start; index < text.length; index += 1) {
      const character = text[index];
      if (inString) {
        if (escaped) escaped = false;
        else if (character === '\\') escaped = true;
        else if (character === '"') inString = false;
        continue;
      }
      if (character === '"') {
        inString = true;
      } else if (character === opening) {
        depth += 1;
      } else if (character === closing) {
        depth -= 1;
        if (depth === 0) return index + 1;
      }
    }
  }

  let index = start;
  while (index < text.length && !/[\s,\}]/.test(text[index])) index += 1;
  return index;
}

function extractAllowedRecord(line) {
  const fields = scanJsonObject(line);
  const record = {};

  for (const key of ['type', 'timestamp', 'cwd', 'aiTitle']) {
    const raw = fields.get(key);
    if (!raw) continue;
    try {
      record[key] = JSON.parse(raw);
    } catch {
      continue;
    }
  }

  const rawMessage = fields.get('message');
  if (rawMessage) {
    const messageFields = scanJsonObject(rawMessage);
    const message = {};

    for (const key of ['id', 'model']) {
      const raw = messageFields.get(key);
      if (!raw) continue;
      try {
        message[key] = JSON.parse(raw);
      } catch {
        continue;
      }
    }

    const rawUsage = messageFields.get('usage');
    if (rawUsage) {
      const usageFields = scanJsonObject(rawUsage);
      const usage = {};
      for (const key of [
        'input_tokens',
        'output_tokens',
        'cache_read_input_tokens',
        'cache_creation_input_tokens',
      ]) {
        const raw = usageFields.get(key);
        if (!raw) continue;
        try {
          usage[key] = JSON.parse(raw);
        } catch {
          continue;
        }
      }
      message.usage = usage;
    }

    record.message = message;
  }

  return record;
}

function readSession(file, projectId, stats) {
  let fd;
  try {
    fd = openSync(file, 'r');
  } catch {
    return null;
  }

  const answers = new Map();
  let title = '';
  let projectPath = '';
  let pending = Buffer.alloc(0);
  let invalid = false;

  const readLine = (line) => {
    if (!line.trim()) return;

    if (!line.includes('"type"') && !line.includes('"aiTitle"')) {
      return;
    }

    let record = extractAllowedRecord(line);
    if (!record.type && !record.aiTitle && !record.cwd) {
      invalid = true;
      return;
    }

    if (record?.type === 'ai-title' && typeof record.aiTitle === 'string' && record.aiTitle.trim()) {
      title = record.aiTitle.trim();
    }
    if (typeof record?.cwd === 'string' && record.cwd) projectPath = record.cwd;
    if (record?.type !== 'assistant') return;

    const message = record.message;
    if (typeof message?.id !== 'string' || !message.id) {
      invalid = true;
      return;
    }
    if (answers.has(message.id)) return;

    const timestamp = Date.parse(record.timestamp);
    const usage = message.usage;
    if (!Number.isFinite(timestamp)
      || typeof message.model !== 'string'
      || !message.model
      || !usage
      || !numericUsage(usage.input_tokens)
      || !numericUsage(usage.output_tokens)) {
      invalid = true;
      return;
    }

    const cacheRead = optionalUsage(usage.cache_read_input_tokens);
    const cacheCreation = optionalUsage(usage.cache_creation_input_tokens);
    if (cacheRead === null || cacheCreation === null) {
      invalid = true;
      return;
    }

    answers.set(message.id, {
      timestamp,
      model: message.model,
      inputTokens: usage.input_tokens,
      outputTokens: usage.output_tokens,
      cacheReadTokens: cacheRead,
      cacheCreationTokens: cacheCreation,
    });
  };

  const chunk = Buffer.alloc(64 * 1024);
  try {
    while (true) {
      const bytesRead = readSync(fd, chunk, 0, chunk.length, null);
      if (!bytesRead) break;

      pending = Buffer.concat([pending, chunk.subarray(0, bytesRead)]);
      let newline;
      while ((newline = pending.indexOf(10)) !== -1) {
        readLine(pending.subarray(0, newline).toString('utf8').replace(/\r$/, ''));
        pending = pending.subarray(newline + 1);
        if (invalid) break;
      }
      if (invalid) break;
    }
    if (!invalid && pending.length) readLine(pending.toString('utf8').replace(/\r$/, ''));
  } catch {
    invalid = true;
  } finally {
    closeSync(fd);
  }

  if (invalid) return null;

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

export function buildDashboard(index, {
  period: requestedPeriod,
  previousPeriod,
  project = '',
  q = '',
  now = new Date(),
} = {}) {
  if (!Array.isArray(index?.sessions)) throw new Error('session index must contain a sessions array');
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error('now must be a valid Date');

  const selectedPeriod = periodValue(requestedPeriod);
  const fallbackPeriod = periodValue(previousPeriod);
  const period = selectedPeriod ?? fallbackPeriod ?? 30;
  const periodError = requestedPeriod !== undefined
    && requestedPeriod !== null
    && requestedPeriod !== ''
    && selectedPeriod === undefined
    ? 'Choose 7, 30, or 90 days.'
    : '';

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - period + 1);
  const startKey = localDateKey(start);
  const endKey = localDateKey(today);
  const periodSessions = index.sessions.filter((session) => {
    if (!Array.isArray(session.answers)) return false;
    return session.answers.some((answer) => {
      const timestamp = new Date(answer.timestamp);
      if (!Number.isFinite(timestamp.getTime())) return false;
      const key = localDateKey(timestamp);
      return key >= startKey && key <= endKey;
    });
  });
  const projectId = typeof project === 'string' ? project : '';
  const sessions = projectId
    ? periodSessions.filter((session) => session.projectId === projectId)
    : periodSessions;
  const projects = aggregateProjects(sessions, startKey, endKey);
  const days = [];
  const dayCursor = new Date(start);
  while (dayCursor <= today) {
    days.push(localDateKey(dayCursor));
    dayCursor.setDate(dayCursor.getDate() + 1);
  }
  const daily = aggregateDaily(sessions, projects, days);
  const searchQuery = typeof q === 'string' ? q.trim() : '';
  const needle = searchQuery.toLowerCase();
  const matchingSessions = needle
    ? sessions.filter((session) => (session.title || session.id).toLowerCase().includes(needle)
      || (session.projectPath || '').toLowerCase().includes(needle))
    : sessions;
  const recentSessions = [...matchingSessions]
    .sort((left, right) => right.modifiedAt - left.modifiedAt || left.id.localeCompare(right.id))
    .slice(0, 20)
    .map((session) => ({
      id: session.id,
      title: session.title || session.id,
      projectId: session.projectId,
      projectPath: session.projectPath,
      modifiedAt: session.modifiedAt,
      date: localDateKey(new Date(session.modifiedAt)),
    }));

  let emptyReason = null;
  if (!sessions.length) {
    if (!index.sessions.length) emptyReason = 'no-readable-sessions';
    else if (!periodSessions.length) emptyReason = 'outside-period';
    else emptyReason = 'no-matching-sessions';
  }

  return {
    period,
    availablePeriods: [...PERIODS],
    periodStart: startKey,
    periodEnd: endKey,
    periodError,
    projectId,
    sessions,
    periodSessions,
    summary: summarizeSessions(sessions, startKey, endKey),
    projects,
    daily,
    models: aggregateModels(sessions, startKey, endKey),
    searchQuery,
    searchEmpty: Boolean(needle && !matchingSessions.length),
    recentSessions,
    skippedSessions: index.skippedSessions,
    skippedProjects: index.skippedProjects,
    emptyReason,
  };
}
