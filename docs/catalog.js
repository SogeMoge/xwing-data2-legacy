// Used directly by both the static page (including file://) and Jest.
const XWingCatalog = (() => {
  const formats = [
    { id: 'standard', label: 'Standard' },
    { id: 'wildspace', label: 'Wild Space' },
    { id: 'epic', label: 'Epic' }
  ];
  const unavailable = { id: 'unavailable', label: 'No Legacy format' };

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
    const changes = {
      id: 'changes', name: 'Recent Changes', fontGlyph: '⚡',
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

  return { createTabs, formatFor, matchesFormat, filterCards };
})();

if (typeof module !== 'undefined') module.exports = XWingCatalog;
