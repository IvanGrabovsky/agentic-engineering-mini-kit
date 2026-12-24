import express from 'express';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { claude, claudeHome } from './lib/claude/index.js';
import { buildDashboard, indexSessions } from './lib/sessions/index.js';
import { listSources } from './lib/sources.js';
import { renderSessionIndex } from './views/session-index.js';

const here = dirname(fileURLToPath(import.meta.url));
export const app = express();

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
