import { empty, esc, layout } from './layout.js';

export function renderSessionIndex({ dashboard, source, home }) {
  const sessions = dashboard.recentSessions.map((session) => (
    `<li><a href="/sessions/${encodeURIComponent(session.id)}">${esc(session.title)}</a></li>`
  )).join('');
  const content = dashboard.sessions.length
    ? `<p class="sub">${dashboard.summary.sessionCount} sessions</p><ul>${sessions}</ul>`
    : empty('No sessions match this period.');

  return layout({
    title: 'agent-ops',
    source,
    home,
    body: `<h1>Dashboard</h1>
<section data-period="${esc(dashboard.period)}" data-project="${esc(dashboard.projectId)}">
${content}
</section>`,
  });
}
