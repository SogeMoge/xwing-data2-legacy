const XWingRoutes = (() => {
  function buildRoute(state) {
    const params = new URLSearchParams();
    params.set('tab', state.tab);
    if (state.search) params.set('q', state.search);
    if (state.format !== 'all') params.set('format', state.format);
    if (state.change !== 'all') params.set('change', state.change);
    for (const type of state.types) params.append('type', type);
    if (state.sort !== 'type') params.set('sort', state.sort);
    if (!state.ascending) params.set('desc', '1');
    if (state.history) params.set('history', '1');
    params.set('headers', state.headers ? '1' : '0');
    for (const key of ['card', 'ship', 'from', 'to', 'find', 'filter']) {
      if (state[key]) params.set(key, state[key]);
    }
    return '#' + params.toString();
  }

  function parseRoute(hash, data) {
    const params = new URLSearchParams(hash.replace(/^#/, ''));
    const pick = (key, options) => options.includes(params.get(key)) ? params.get(key) : options[0];
    const state = {
      tab: pick('tab', ['changes', ...data.factions.map(f => f.id).filter(id => id !== 'all')]),
      search: params.get('q') || '', types: params.getAll('type'),
      format: pick('format', ['all', 'standard', 'wildspace', 'epic', 'unavailable']),
      change: pick('change', ['all', 'changed', 'buffs', 'nerfs', 'params']),
      sort: pick('sort', ['type', 'name', 'cost', 'diff']),
      ascending: params.get('desc') !== '1',
      history: params.get('history') === '1',
      headers: params.has('headers') ? params.get('headers') === '1' : undefined
    };
    const fromIndex = data.releaseTags.indexOf(params.get('from'));
    const toIndex = data.releaseTags.indexOf(params.get('to'));
    const card = params.get('card');
    const ship = params.get('ship');
    if (fromIndex >= 0 && toIndex >= 0 && fromIndex !== toIndex) {
      const from = data.releaseTags[Math.min(fromIndex, toIndex)];
      const to = data.releaseTags[Math.max(fromIndex, toIndex)];
      Object.assign(state, { from, to, find: params.get('find') || '',
        filter: pick('filter', ['all', 'cost', 'params', 'moved', 'added', 'removed']) });
    } else if (card && [...data.pilots, ...data.upgrades].some(item => item.key === card)) {
      state.card = card;
    } else if (ship && Object.hasOwn(data.ships, ship)) {
      state.ship = ship;
    }
    return state;
  }

  return { parseRoute, buildRoute };
})();

if (typeof module !== 'undefined') module.exports = XWingRoutes;
