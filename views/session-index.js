import { basename } from 'node:path';
import { empty, esc, icon, layout } from './layout.js';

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

function formatNumber(value) {
  return new Intl.NumberFormat('en').format(value);
}

function renderSummary(summary) {
  const stats = [
    ['sessions', 'Sessions', summary.sessionCount],
    ['calendar', 'Active days', summary.activeDays],
    ['turns', 'Agent answers', summary.turns],
    ['tokens', 'Tokens', summary.tokens],
  ];
  return `<section class="stats" aria-label="Activity summary">
${stats.map(([name, label, value]) => `<div class="stat">
  <span class="stat-label">${icon(name)}${label}</span>
  <strong class="stat-value">${formatNumber(value)}</strong>
</div>`).join('\n')}
</section>`;
}

function projectMark(colorSlot) {
  return colorSlot === null ? 'mark mark-other' : `mark mark-${colorSlot}`;
}

function renderProjects(projects) {
  if (!projects.length) return empty('No project activity in this period.');
  const rows = projects.map((project) => {
    const name = project.name ? esc(project.name) : 'Unknown project';
    const path = project.path ? `<span class="project-path">${esc(project.path)}</span>` : '';
    return `<tr>
  <td data-label="Project"><span class="project"><span class="${projectMark(project.colorSlot)}"></span><span class="project-name">${name}</span>${path}</span></td>
  <td class="num" data-label="Sessions">${formatNumber(project.sessionCount)}</td>
  <td class="num" data-label="Tokens">${formatNumber(project.tokens)}</td>
</tr>`;
  }).join('\n');
  return `<div class="table-wrap"><table>
  <thead><tr><th>Project</th><th class="num">Sessions</th><th class="num">Tokens</th></tr></thead>
  <tbody>${rows}</tbody>
</table></div>`;
}

function renderModels(models) {
  if (!models.length) return empty('No token usage to compare.');

  let offset = 0;
  const segments = models.map((model) => {
    const width = model.share * 100;
    const colorClass = model.colorSlot === null ? 'model-other' : `model-${model.colorSlot}`;
    const segment = `<rect class="${colorClass}" x="${offset}" y="0" width="${width}" height="8"><title>${esc(model.model)}: ${Math.round(model.share * 100)}%</title></rect>`;
    offset += width;
    return segment;
  }).join('');
  const rows = models.map((model) => {
    const colorClass = model.colorSlot === null ? 'model-other' : `model-${model.colorSlot}`;
    return `<li><span class="mark ${colorClass}"></span><span class="model-name">${esc(model.model)}</span><span class="dim"><strong>${Math.round(model.share * 100)}%</strong> · ${formatNumber(model.tokens)} tokens</span></li>`;
  }).join('\n');

  return `<svg class="models-bar" viewBox="0 0 100 8" role="img" aria-label="Token share by model">${segments}</svg>
<ul class="models">${rows}</ul>`;
}

function renderRecentSessions(dashboard) {
  if (!dashboard.recentSessions.length) {
    return empty(dashboard.searchEmpty ? 'No sessions match your search.' : 'No recent sessions in this period.');
  }
  const rows = dashboard.recentSessions.map((session) => {
    const title = `<a class="title" href="/sessions/${encodeURIComponent(session.id)}">${esc(session.title)}</a>`;
    const project = session.projectPath ? basename(session.projectPath) : 'Unknown project';
    return `<tr>
  <td data-label="Session">${title}</td>
  <td data-label="Project">${esc(project)}</td>
  <td class="when" data-label="Date"><time datetime="${esc(session.date)}">${esc(session.date)}</time></td>
</tr>`;
  }).join('\n');
  return `<div class="table-wrap"><table>
  <thead><tr><th>Session</th><th>Project</th><th>Date</th></tr></thead>
  <tbody>${rows}</tbody>
</table></div>`;
}

function renderPanels(dashboard) {
  if (!dashboard.sessions.length) return empty(emptyMessage(dashboard));
  return `${renderSummary(dashboard.summary)}
<section class="panel" data-panel="projects">
  <div class="panel-head"><h2>${icon('project')}Projects</h2></div>
  ${renderProjects(dashboard.projects)}
</section>
<section class="panel" data-panel="models">
  <div class="panel-head"><h2>${icon('model')}Models</h2></div>
  ${renderModels(dashboard.models)}
</section>
<section class="panel" data-panel="recent">
  <div class="panel-head"><h2>${icon('sessions')}Recent sessions</h2><span class="dim">${dashboard.recentSessions.length} shown</span></div>
  ${renderRecentSessions(dashboard)}
</section>`;
}

export function renderSessionIndex({ dashboard, source, home }) {
  return layout({
    title: 'agent-ops',
    source,
    home,
    body: `<h1>Dashboard</h1>
<section data-period="${esc(dashboard.period)}" data-project="${esc(dashboard.projectId)}">
${renderControls(dashboard)}
${renderNotes(dashboard)}
${renderPanels(dashboard)}
</section>`,
  });
}
