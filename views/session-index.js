import { basename } from 'node:path';
import { empty, esc, layout } from './layout.js';

function periodUrl(dashboard, period) {
  const params = new URLSearchParams({
    period: String(period),
    previousPeriod: String(period),
  });
  if (dashboard.projectId) params.set('project', dashboard.projectId);
  if (dashboard.searchQuery) params.set('q', dashboard.searchQuery);
  return `/?${params}`;
}

function projectOptions(dashboard) {
  const projects = new Map();
  for (const session of dashboard.periodSessions) {
    if (!projects.has(session.projectId)) {
      projects.set(session.projectId, session.projectPath ? basename(session.projectPath) : 'Unknown project');
    }
  }
  if (dashboard.projectId && !projects.has(dashboard.projectId)) {
    projects.set(dashboard.projectId, 'Selected project');
  }
  return [...projects.entries()]
    .map(([id, name]) => `<option value="${esc(id)}"${id === dashboard.projectId ? ' selected' : ''}>${esc(name)}</option>`)
    .join('');
}

function emptyMessage(dashboard) {
  if (dashboard.emptyReason === 'outside-period') {
    return 'No sessions in this period. Readable sessions exist outside it.';
  }
  if (dashboard.emptyReason === 'no-readable-sessions') {
    return 'No readable sessions with required metadata are available.';
  }
  if (dashboard.searchEmpty) return 'No sessions match your search.';
  return 'No sessions match this project and period.';
}

function renderControls(dashboard) {
  const periods = dashboard.availablePeriods.map((period) => (
    `<a href="${esc(periodUrl(dashboard, period))}"${period === dashboard.period ? ' aria-current="true"' : ''}>${period} days</a>`
  )).join('');
  return `<div class="toolbar">
  <span class="label">Period</span>
  <div class="segmented" role="group" aria-label="Period">
    ${periods}
  </div>
  <form class="search" method="get" action="/">
    <input type="hidden" name="period" value="${esc(dashboard.period)}">
    <input type="hidden" name="previousPeriod" value="${esc(dashboard.period)}">
    <label class="control">Project
      <select name="project" aria-label="Project">
        <option value=""${dashboard.projectId ? '' : ' selected'}>All projects</option>
        ${projectOptions(dashboard)}
      </select>
    </label>
    <label class="control">Search
      <input type="search" name="q" value="${esc(dashboard.searchQuery)}" placeholder="Title or project path">
    </label>
    <button type="submit">Apply</button>
  </form>
</div>`;
}

function renderNotes(dashboard) {
  const notes = [];
  if (dashboard.periodError) notes.push(dashboard.periodError);
  if (dashboard.skippedSessions) {
    notes.push(`${dashboard.skippedSessions} session${dashboard.skippedSessions === 1 ? '' : 's'} skipped because required metadata is missing or unreadable.`);
  }
  if (dashboard.skippedProjects) {
    notes.push(`${dashboard.skippedProjects} project${dashboard.skippedProjects === 1 ? '' : 's'} skipped because the project directory is unreadable.`);
  }
  return notes.map((note) => `<p class="note">${esc(note)}</p>`).join('\n');
}

export function renderSessionIndex({ dashboard, source, home }) {
  const sessions = dashboard.recentSessions.map((session) => (
    `<li><a href="/sessions/${encodeURIComponent(session.id)}">${esc(session.title)}</a></li>`
  )).join('');
  const content = dashboard.sessions.length
    ? `<p class="sub">${dashboard.summary.sessionCount} sessions</p><ul>${sessions}</ul>`
    : empty(emptyMessage(dashboard));

  return layout({
    title: 'agent-ops',
    source,
    home,
    body: `<h1>Dashboard</h1>
<section data-period="${esc(dashboard.period)}" data-project="${esc(dashboard.projectId)}">
${renderControls(dashboard)}
${renderNotes(dashboard)}
${content}
</section>`,
  });
}
