function setupComparison(data, onChange, renderFormatTimeline) {
  const dialog = document.getElementById('compareDialog');
  const versions = dialog.querySelector('.compare-versions');
  const from = document.getElementById('compareFrom');
  const to = document.getElementById('compareTo');
  const find = document.getElementById('compareFind');
  const filter = document.getElementById('compareFilter');
  const count = document.getElementById('compareCount');
  const list = document.getElementById('compareList');
  let changes;
  let request = 0;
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

  function summaryValue(card) {
    if (card.formatMoves) {
      const latest = card.formatMoves[0];
      const value = element('span', latest.changes.map(c => (c.added ? '+ ' : '− ') + c.label).join(' · '));
      value.append(element('small', latest.to === 'HEAD' ? 'Unreleased' : latest.to));
      return value;
    }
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
    return value;
  }

  function renderRow(card) {
    const details = document.createElement('details');
    const summary = document.createElement('summary');
    const title = element('span', card.name);
    const info = card.after || card.before || card;
    const subtitle = [card.kind, card.type, info.caption].filter(Boolean).join(' · ');
    title.append(element('small', subtitle));
    summary.append(title, summaryValue(card));
    details.append(summary);
    details.addEventListener('toggle', () => {
      if (!details.open || details.childElementCount > 1) return;
      const body = element('div', '', 'compare-fields');
      if (card.formatMoves) {
        body.innerHTML = renderFormatTimeline(card);
        const link = element('a', 'Open card', 'compare-commit');
        link.href = '#' + new URLSearchParams({ tab: card.faction || card.factions?.[0] || 'upgrades', card: card.key });
        body.append(link);
      } else {
        body.append(element('small', card.key));
        for (const change of card.changes) body.append(describe(change));
      }
      details.append(body);
    });
    return details;
  }

  function render() {
    if (!changes) return;
    const term = find.value.trim().toLowerCase();
    const matches = changes.filter(card => {
      if (term && ![card.key, card.name, card.caption, card.before?.name, card.after?.name, card.type, card.after?.caption,
        card.before?.caption].some(value => value?.toLowerCase().includes(term))) return false;
      if (filter.value === 'all' || filter.value === 'moved') return true;
      if (filter.value === 'params') return card.changes.some(c => !['added', 'removed', 'cost'].includes(c.type));
      return card.changes.some(c => c.type === filter.value);
    });
    const total = matches.length + ' of ' + changes.length;
    count.textContent = filter.value === 'moved' ? total + ' cards · Format changes across all releases' :
      from.value === to.value ? 'Select two different releases.' : total + ' changed cards · All formats';
    list.replaceChildren(...matches.map(renderRow));
    list.scrollTop = 0;
  }

  async function loadChanges() {
    const id = ++request;
    const moved = filter.value === 'moved';
    versions.hidden = moved;
    changes = null;
    list.replaceChildren();
    count.textContent = 'Loading release history…';
    try {
      const bundle = await (moved ? XWingBundles.history() : XWingBundles.archive());
      if (id !== request || !dialog.open) return;
      changes = moved ? XWingCatalog.movedCards(data, bundle.formatMoves) :
        Object.values(XWingReleases.compare(bundle, from.value, to.value)).filter(XWingCatalog.isListedChange);
      changes.sort((a, b) => a.name.localeCompare(b.name) || a.key.localeCompare(b.key));
      render();
    } catch (error) {
      if (id !== request || !dialog.open) return;
      count.textContent = 'Release history unavailable. Reopen to retry.';
      console.error(error);
    }
  }

  function restrictVersions() {
    // Both lists are newest first, so the older release has the larger index.
    for (const option of from.options) option.disabled = option.index <= to.selectedIndex;
    for (const option of to.options) option.disabled = option.index >= from.selectedIndex;
  }

  function update() {
    restrictVersions();
    onChange();
    loadChanges();
  }

  function open(route = {}) {
    from.value = route.from || XWingReleases.previousMinorTag(data.releaseTags);
    to.value = route.to || tags[0];
    restrictVersions();
    filter.value = route.filter || 'all';
    find.value = route.find || '';
    if (!dialog.open) dialog.showModal();
    if (!route.from) onChange(true);
    loadChanges();
  }

  for (const select of [from, to]) select.addEventListener('change', update);
  filter.addEventListener('change', () => {
    onChange();
    if (versions.hidden !== (filter.value === 'moved')) loadChanges();
    else render();
  });
  find.addEventListener('input', () => {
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
