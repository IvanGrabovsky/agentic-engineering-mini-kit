import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claude, claudeHome } from './lib/claude/index.js';
import { buildDashboard, indexSessions } from './lib/sessions/index.js';
import { listSources } from './lib/sources.js';
import { renderSessionIndex } from './views/session-index.js';

const here = dirname(fileURLToPath(import.meta.url));
export const app = express();

function isLocalHost(host) {
  if (typeof host !== 'string') return false;

  let hostname = host;
  if (host.startsWith('[')) {
    const closingBracket = host.indexOf(']');
    if (closingBracket === -1) return false;
    hostname = host.slice(0, closingBracket + 1);
    const suffix = host.slice(closingBracket + 1);
    if (suffix !== '' && !/^:\d+$/.test(suffix)) return false;
  } else {
    const colonCount = host.split(':').length - 1;
    if (colonCount > 1) return false;
    hostname = colonCount === 1 ? host.slice(0, host.lastIndexOf(':')) : host;
    if (colonCount === 1 && !/:\d+$/.test(host)) return false;
  }

  return hostname === 'localhost' || hostname === '127.0.0.1' || hostname === '[::1]';
}

app.use((req, res, next) => {
  if (!isLocalHost(req.headers.host)) {
    res.status(403).type('text').send('Forbidden');
    return;
  }
  next();
});

app.use(express.static(join(here, 'public')));

app.get('/api/health', (req, res) => {
  res.json({ ok: true, sources: listSources(), claudeHome: claudeHome() });
});

app.get('/', (req, res) => {
  const dashboard = buildDashboard(indexSessions(), {
    period: req.query.period,
    previousPeriod: req.query.previousPeriod,
    project: req.query.project,
    q: req.query.q,
  });
  res.type('html').send(renderSessionIndex({
    dashboard,
    source: claude.label,
    home: claudeHome(),
  }));
});

const PORT = Number(process.env.PORT || 4180);
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`agent-ops on http://127.0.0.1:${PORT}  (CLAUDE_HOME=${claudeHome()})`);
  });
}
