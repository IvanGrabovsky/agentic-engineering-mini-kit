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

function chartSeriesName(type, series) {
  if (type === 'project') return series.name;
  return { input: 'Input tokens', output: 'Output tokens', cache: 'Cache tokens' }[series.type];
}

function chartLegend(type, series) {
  if (!series.length) return '';
  return `<ul class="legend" aria-label="${type === 'project' ? 'Projects' : 'Token types'}">
${series.map((item) => {
    const color = type === 'project'
      ? (item.colorSlot === null ? 'mark-other' : `mark-${item.colorSlot}`)
      : `swatch-${item.type}`;
    const id = type === 'project' ? ` data-series-id="${esc(item.projectId)}"` : '';
    return `<li class="legend-item"${id}><span class="mark ${color}"></span>${esc(chartSeriesName(type, item))}</li>`;
  }).join('\n')}
</ul>`;
}

function chartRectClass(type, series) {
  if (type === 'project') return `series-project-${series.colorSlot ?? 'other'}`;
  return `series-token-${series.type}`;
}

function chartDateLabel(day) {
  const [, month, date] = day.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' })
    .format(new Date(2020, month - 1, date, 12));
}

function renderDailyChart(title, type, days, series) {
  const totals = days.map((_, index) => series.reduce((sum, item) => sum + item.values[index], 0));
  const maximum = Math.max(0, ...totals);
  if (!maximum) return empty(`No ${type === 'project' ? 'session' : 'token'} activity to chart.`);

  const width = 960;
  const height = 220;
  const left = 8;
  const right = width - 8;
  const top = 12;
  const axisY = 180;
  const plotHeight = axisY - top;
  const slotWidth = (right - left) / days.length;
  const barWidth = Math.min(24, Math.max(1, slotWidth - 2));
  const showDate = (day, index) => index === 0
    || index === days.length - 1
    || Number(day.slice(-2)) === 1
    || index % 7 === 0;
  const columns = days.map((day, index) => {
    const x = left + index * slotWidth;
    const rows = series
      .map((item) => ({ item, value: item.values[index] }))
      .filter((row) => row.value > 0);
    let y = axisY;
    const bars = rows.map(({ item, value }) => {
      const barHeight = value / maximum * plotHeight;
      y -= barHeight;
      return `<rect class="${chartRectClass(type, item)}" x="${(x + (slotWidth - barWidth) / 2).toFixed(2)}" y="${y.toFixed(2)}" width="${barWidth.toFixed(2)}" height="${barHeight.toFixed(2)}"><title>${esc(chartSeriesName(type, item))}: ${formatNumber(value)}</title></rect>`;
    }).join('');
    const total = totals[index];
    const dayLabel = chartDateLabel(day);
    const details = rows.map(({ item, value }) => ({
      label: chartSeriesName(type, item),
      value: formatNumber(value),
    }));
    const accessibleLabel = `${dayLabel}: ${details.map(({ label, value }) => `${label} ${value}`).join(', ') || '0'}`;
    const tip = esc(JSON.stringify({ title: dayLabel, subtitle: `Total: ${formatNumber(total)}`, rows: details }));
    const label = showDate(day, index) ? `<text x="${(x + slotWidth / 2).toFixed(2)}" y="204" text-anchor="middle">${esc(dayLabel)}</text>` : '';
    return `<g class="col" tabindex="0" role="img" aria-label="${esc(accessibleLabel)}" data-tip="${tip}"><title>${esc(accessibleLabel)}</title><rect class="hit" x="${x.toFixed(2)}" y="${top}" width="${slotWidth.toFixed(2)}" height="${plotHeight}"></rect>${bars}${label}</g>`;
  }).join('\n');

  return `<div class="chart-host">
  <svg class="chart" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
    <title>${esc(title)} over ${days.length} days</title>
    <line class="grid" x1="${left}" y1="${top}" x2="${right}" y2="${top}"></line>
    <line class="axis" x1="${left}" y1="${axisY}" x2="${right}" y2="${axisY}"></line>
    ${columns}
  </svg>
</div>`;
}

function renderCharts(dashboard) {
  return `<section class="panel" data-panel="charts">
  <div class="charts">
    <section class="chart-panel">
      <h2>${icon('chart')}Sessions by project</h2>
      ${renderDailyChart('Sessions by project', 'project', dashboard.daily.days, dashboard.daily.sessionsByProject)}
      ${chartLegend('project', dashboard.daily.sessionsByProject)}
    </section>
    <section class="chart-panel">
      <h2>${icon('chart')}Tokens by type</h2>
      ${renderDailyChart('Tokens by type', 'token', dashboard.daily.days, dashboard.daily.tokensByType)}
      ${chartLegend('token', dashboard.daily.tokensByType)}
    </section>
  </div>
</section>`;
}

function projectMark(colorSlot) {
  return colorSlot === null ? 'mark mark-other' : `mark mark-${colorSlot}`;
}

function renderSparkline(project, days, values) {
  const maximum = Math.max(0, ...values);
  const slotWidth = 120 / values.length;
  const lastActiveDay = values.findLastIndex((value) => value > 0);
  const bars = values.map((value, index) => {
    if (!value || !maximum) return '';
    const barHeight = value / maximum * 18;
    const className = index === lastActiveDay ? 'hot' : '';
    return `<rect class="${className}" x="${(index * slotWidth).toFixed(2)}" y="${(22 - barHeight).toFixed(2)}" width="${Math.max(0.5, slotWidth - 1).toFixed(2)}" height="${barHeight.toFixed(2)}"><title>${esc(days[index])}: ${formatNumber(value)} session${value === 1 ? '' : 's'}</title></rect>`;
  }).join('');
  const name = project.name || 'Unknown project';
  return `<svg class="spark" viewBox="0 0 120 22" role="img" aria-label="Daily sessions for ${esc(name)}"><title>Daily sessions for ${esc(name)}</title>${bars}</svg>`;
}

function renderProjects(projects, daily) {
  if (!projects.length) return empty('No project activity in this period.');
  const dailyByProject = new Map(daily.sessionsByProject.map((series) => [series.projectId, series.values]));
  const rows = projects.map((project) => {
    const name = project.name ? esc(project.name) : 'Unknown project';
    const path = project.path ? `<span class="project-path">${esc(project.path)}</span>` : '';
    const dailySessions = dailyByProject.get(project.id) || [];
    return `<tr>
  <td data-label="Project"><span class="project"><span class="${projectMark(project.colorSlot)}"></span><span class="project-name">${name}</span>${path}</span></td>
  <td class="num" data-label="Sessions">${formatNumber(project.sessionCount)}</td>
  <td class="spark-cell" data-label="Activity">${renderSparkline(project, daily.days, dailySessions)}</td>
  <td class="num" data-label="Tokens">${formatNumber(project.tokens)}</td>
</tr>`;
  }).join('\n');
  return `<div class="table-wrap"><table>
  <thead><tr><th>Project</th><th class="num">Sessions</th><th>Activity</th><th class="num">Tokens</th></tr></thead>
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
${renderCharts(dashboard)}
<section class="panel" data-panel="projects">
  <div class="panel-head"><h2>${icon('project')}Projects</h2></div>
  ${renderProjects(dashboard.projects, dashboard.daily)}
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
    head: '<script src="/chart-tips.js" defer></script>',
    body: `<h1>Dashboard</h1>
<section data-period="${esc(dashboard.period)}" data-project="${esc(dashboard.projectId)}">
${renderControls(dashboard)}
${renderNotes(dashboard)}
${renderPanels(dashboard)}
</section>`,
  });
}
