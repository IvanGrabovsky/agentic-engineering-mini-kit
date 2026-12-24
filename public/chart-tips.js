function columnFor(target) {
  return target instanceof Element ? target.closest('.chart .col') : null;
}

function hideTip(host) {
  const tip = host.querySelector('.chart-tip');
  if (tip) tip.hidden = true;
}

function showTip(column) {
  const host = column.closest('.chart-host');
  const data = JSON.parse(column.dataset.tip);
  let tip = host.querySelector('.chart-tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'chart-tip';
    tip.setAttribute('role', 'status');
    tip.append(document.createElement('div'), document.createElement('div'), document.createElement('ul'));
    tip.children[0].className = 'tip-day';
    tip.children[1].className = 'tip-total';
    host.append(tip);
  }

  tip.children[0].textContent = data.title;
  tip.children[1].textContent = data.subtitle;
  const rows = tip.children[2];
  rows.replaceChildren();
  for (const row of data.rows) {
    const item = document.createElement('li');
    const label = document.createElement('span');
    const value = document.createElement('span');
    label.textContent = row.label;
    value.className = 'num';
    value.textContent = row.value;
    item.append(label, value);
    rows.append(item);
  }
  tip.hidden = false;
}

document.addEventListener('pointerover', (event) => {
  const column = columnFor(event.target);
  if (column) showTip(column);
});

document.addEventListener('pointerout', (event) => {
  const column = columnFor(event.target);
  if (!column) return;
  const host = column.closest('.chart-host');
  if (event.relatedTarget instanceof Node && host.contains(event.relatedTarget)) return;
  hideTip(host);
});

document.addEventListener('focusin', (event) => {
  const column = columnFor(event.target);
  if (column) showTip(column);
});

document.addEventListener('focusout', (event) => {
  const column = columnFor(event.target);
  if (!column) return;
  const host = column.closest('.chart-host');
  if (event.relatedTarget instanceof Node && host.contains(event.relatedTarget)) return;
  hideTip(host);
});
