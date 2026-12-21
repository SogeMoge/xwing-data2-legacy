function setupComparison(data, onChange) {
  const dialog = document.getElementById('compareDialog');
  const from = document.getElementById('compareFrom');
  const to = document.getElementById('compareTo');
  const find = document.getElementById('compareFind');
  const filter = document.getElementById('compareFilter');
  const count = document.getElementById('compareCount');
  const list = document.getElementById('compareList');
  let archive;
  let changes = [];
  const tags = data.releaseTags.slice().reverse();

  for (const tag of tags) {
    const cycle = data.cycles.find(c => c.tag === tag);
    const label = cycle ? tag + ' · ' + cycle.label : tag;
    for (const select of [from, to]) select.add(new Option(label, tag));
  }

  function state() {
    return dialog.open ? {
      from: from.value, to: to.value, find: find.value,
      filter: filter.value === 'all' ? '' : filter.value
    } : {};
  }

  function element(tag, text, className) {
    const el = document.createElement(tag);
    el.textContent = text;
    if (className) el.className = className;
    return el;
  }

  function describe(change) {
    const block = element('div', '', 'compare-field');
    const { label, oldFormatted, newFormatted, commit } = change;
    block.append(element('strong', label || change.summary));
    if (label) {
      block.append(element('div', oldFormatted, 'compare-old'), element('div', newFormatted, 'compare-new'));
    }
    if (commit) {
      const link = element('a', '#' + commit.sha + ' · ' + commit.message, 'compare-commit');
      link.href = commit.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      block.append(link);
    } else {
      block.append(element('small', 'Source commit unavailable'));
    }
    return block;
  }

  function renderRow(card) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const title = element('span', card.name);
    const info = card.after || card.before;
    const subtitle = [card.kind, card.type, info.caption].filter(Boolean).join(' · ');
    title.append(element('small', subtitle));
    const price = item => item?.standardLoadoutOnly && item.cost == null
      ? 'Included' : XWingReleases.formatCostVal(item?.cost);
    const cost = card.changes.find(c => c.type === 'cost');
    let text = card.changes.map(c => c.label).join(' · ');
    if (!card.before) text = 'Added · ' + price(card.after);
    else if (!card.after) text = 'Removed · ' + price(card.before);
    else if (cost) text = price(card.before) + ' → ' + price(card.after);
    const color = cost?.diff < 0 ? 'cheaper' : cost?.diff > 0 ? 'costlier' : '';
    const value = element('span', text, color);
    if (cost && card.changes.length > 1) {
      value.append(element('small', card.changes.filter(c => c !== cost).map(c => c.label).join(' · ')));
    }
    summary.append(title, value);
    details.append(summary);
    details.addEventListener('toggle', () => {
      if (!details.open || details.childElementCount > 1) return;
      const body = element('div', '', 'compare-fields');
      body.append(element('small', card.key));
      for (const change of card.changes) body.append(describe(change));
      details.append(body);
    });
    return details;
  }

  function render() {
    if (!archive) return;
    const term = find.value.trim().toLowerCase();
    const matches = changes.filter(card => {
      if (term && ![card.key, card.before?.name, card.after?.name, card.type, card.after?.caption,
        card.before?.caption].some(value => value?.toLowerCase().includes(term))) return false;
      if (filter.value === 'all') return true;
      if (filter.value === 'params') return card.changes.some(c => !['added', 'removed', 'cost'].includes(c.type));
      return card.changes.some(c => c.type === filter.value);
    });
    count.textContent = from.value === to.value ? 'Select two different releases.' :
      matches.length + ' of ' + changes.length + ' changed cards · All formats';
    list.replaceChildren(...matches.map(renderRow));
    list.scrollTop = 0;
  }

  function compare() {
    if (!archive) return;
    changes = Object.values(XWingReleases.compare(archive, from.value, to.value))
      .filter(XWingCatalog.isListedChange)
      .sort((a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
    render();
  }

  function restrictVersions() {
    // Both lists are newest first, so the older release has the larger index.
    for (const option of from.options) option.disabled = option.index <= to.selectedIndex;
    for (const option of to.options) option.disabled = option.index >= from.selectedIndex;
  }

  function update() {
    restrictVersions();
    onChange();
    compare();
  }

  async function open(route = {}) {
    from.value = route.from || XWingReleases.previousMinorTag(data.releaseTags);
    to.value = route.to || tags[0];
    restrictVersions();
    filter.value = route.filter || 'all';
    find.value = route.find || '';
    if (!dialog.open) dialog.showModal();
    if (!route.from) onChange(true);
    list.replaceChildren();
    count.textContent = 'Loading release history…';
    try {
      archive = await XWingBundles.archive();
      if (dialog.open) compare();
    } catch (error) {
      count.textContent = 'Release history unavailable. Reopen to retry.';
      console.error(error);
    }
  }

  for (const select of [from, to]) select.addEventListener('change', update);
  for (const control of [filter, find]) control.addEventListener('input', () => {
    onChange();
    render();
  });
  const button = document.getElementById('compareBtn');
  button.disabled = tags.length < 2;
  button.addEventListener('click', () => open());
  document.getElementById('compareClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    if (!dialog.open) {
      list.replaceChildren();
      onChange();
    }
  });
  return { open, state, close: () => dialog.close() };
}
