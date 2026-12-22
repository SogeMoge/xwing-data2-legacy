// Used directly by both the static page (including file://) and Jest.
const XWingCatalog = (() => {
  const formats = [
    { id: 'standard', label: 'Standard' },
    { id: 'wildspace', label: 'Wild Space' },
    { id: 'epic', label: 'Epic' }
  ];
  const unavailable = { id: 'unavailable', label: 'No Legacy format' };

  function isLoadoutOnly(card) {
    return card.standardLoadoutOnly === true && card.cost == null;
  }

  function isListedChange({ before, after }) {
    return [before, after].some(card => card && !isLoadoutOnly(card));
  }

  // The table and CSV already show the newest cycle in their current price column.
  function priceColumns(cycles) {
    const [current, ...previous] = cycles;
    return { current, previous };
  }

  function priceSource(cycle, fallbackMonths = [], key) {
    if (!fallbackMonths.includes(cycle.month)) {
      const tag = cycle.corrections?.[key] || cycle.tag;
      if (tag && tag !== 'HEAD') return tag;
      if (cycle.baselineTag) return cycle.baselineTag + ' baseline';
    }
    return cycle.label.split(' ')[0] + ' ' + cycle.month.slice(0, 4) + ' update';
  }

  function priceTimeline(cycles, history, fallbackMonths, key) {
    const rows = [];
    const numeric = value => value != null && String(value).trim() !== '' && Number.isFinite(Number(value));
    for (const [index, cycle] of cycles.entries()) {
      const price = history[cycle.label];
      if (price == null) continue;
      const previous = history[cycles[index + 1]?.label];
      const diff = numeric(price) && numeric(previous) ? Number(price) - Number(previous) : null;
      rows.push({ ...cycle, price, diff, source: priceSource(cycle, fallbackMonths, key) });
    }
    return rows;
  }

  function availableFormats(card) {
    return formats.filter(format => card[format.id]);
  }

  function movedCards(data, formatMoves) {
    return [...data.pilots, ...data.upgrades]
      .filter(card => formatMoves[card.key]?.length)
      .map(card => ({
        ...card, kind: card.key.split(':')[0], type: card.shipName || card.type,
        formatMoves: formatMoves[card.key]
      }));
  }

  function formatFor(card) {
    return formats.find(format => card[format.id]) || unavailable;
  }

  function matchesFormat(card, format) {
    if (format === 'all') return formatFor(card) !== unavailable;
    if (format === 'unavailable') return formatFor(card) === unavailable;
    return Boolean(card[format]);
  }

  function createTabs(data) {
    // All tabs use the same objects, including format flags, costs and lazy history.
    const cards = new Map([...data.pilots, ...data.upgrades].map(c => [c.key, c]));
    const changesByKey = new Map(data.summaryChanges.map(change => [change.key, change.changes]));
    for (const card of cards.values()) card.recentChanges = changesByKey.get(card.key) || [];
    const changes = {
      id: 'changes', name: 'Recent Changes', fontGlyph: 'g',
      items: data.summaryChanges.map(change => cards.get(change.key))
    };
    const generic = {
      ...data.factions.find(f => f.id === 'upgrades'),
      id: 'upgrades',
      items: data.upgrades.filter(u => !u.factions.length)
    };
    const factions = data.factions
      .filter(f => f.id !== 'all' && f.id !== 'upgrades')
      .map(f => ({
        ...f,
        items: [
          ...data.pilots.filter(p => p.faction === f.id),
          ...data.upgrades.filter(u => u.factions.includes(f.id))
        ]
      }));
    return [changes, generic, ...factions];
  }

  function filterCards(items, { format = 'all', change = 'all', types, search = '' } = {}) {
    return items.filter(item => {
      if (!matchesFormat(item, format)) return false;
      const type = item.shipName || item.type;
      if (types?.size && !types.has(type)) return false;

      const changes = item.recentChanges || [];
      if (change === 'changed' && !changes.length) return false;
      if (change === 'buffs' && !(item.diff < 0)) return false;
      if (change === 'nerfs' && !(item.diff > 0)) return false;
      if (change === 'params' && !changes.some(c => c.type !== 'cost')) return false;

      if (!search) return true;
      return [item.name, item.caption, type, item.ability, ...(item.keywords || []),
        JSON.stringify(item.restrictions || [])]
        .some(value => value && value.toLowerCase().includes(search));
    });
  }

  return { createTabs, availableFormats, movedCards, formatFor, matchesFormat, filterCards, priceColumns, priceSource, priceTimeline, isLoadoutOnly, isListedChange };
})();

if (typeof module !== 'undefined') module.exports = XWingCatalog;
