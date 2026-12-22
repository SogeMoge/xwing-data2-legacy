const data = require('../docs/data.json');

test('Loadout-only upgrades stay on pilots and cannot enter any table, route or export', () => {
  const { createTabs, filterCards } = require('../docs/catalog');
  const { parseRoute } = require('../docs/routes');
  const tabs = createTabs(data);
  const standalone = data.upgrades.filter(u => u.name === 'Roiling Anger');
  expect(standalone.map(u => u.xws)).toEqual(['roilinganger-rsl']);
  const raw = require('../data/manifest.json').upgrades.flatMap(path => require('../' + path));
  const included = raw.filter(u => u.standardLoadoutOnly && u.cost == null).map(u => 'upgrade:' + u.xws);
  expect(included).toContain('upgrade:attackspeed-battleofyavin');
  expect(tabs.flatMap(t => t.items).filter(c => included.includes(c.key))).toEqual([]);
  expect(data.upgrades.some(u => included.includes(u.key))).toBe(false);
  expect(data.pilots.some(p => p.standardLoadout?.includes('attackspeed-battleofyavin'))).toBe(true);
  expect(parseRoute('#card=upgrade%3Aattackspeed-battleofyavin', data).card).toBeUndefined();
  const generic = tabs.find(t => t.id === 'upgrades').items;
  expect(filterCards(generic, { search: 'roiling anger' }).map(c => c.key)).toContain('upgrade:roilinganger-rsl');
  expect(data.upgrades.find(u => u.xws === 'jammingbeam').pointsFormatted).toBe('0');
});

test('The release browser hides included upgrades while retaining independently priced cards', () => {
  const { isListedChange } = require('../docs/catalog');
  const bundled = { standardLoadoutOnly: true, cost: null };
  const free = { cost: 0 };
  expect(isListedChange({ before: null, after: bundled })).toBe(false);
  expect(isListedChange({ before: bundled, after: null })).toBe(false);
  expect(isListedChange({ before: bundled, after: bundled })).toBe(false);
  expect(isListedChange({ before: free, after: bundled })).toBe(true);
  expect(isListedChange({ before: null, after: { cost: { variable: 'size' } } })).toBe(true);
});

test('All tabs can iterate commit links, including on unchanged cards', () => {
  const { createTabs } = require('../docs/catalog');
  const tabs = createTabs(data);
  expect(tabs.every(tab => tab.items.every(card => Array.isArray(card.recentChanges)))).toBe(true);
  expect(tabs[0].items.every(card => card.recentChanges.length > 0)).toBe(true);
});

test('The initial catalog stays searchable without loading card art or maneuvers', () => {
  const details = require('../docs/details.json');
  for (const card of [...data.pilots, ...data.upgrades]) {
    expect(typeof card.ability).toBe('string');
    expect(card.image).toBeUndefined();
    expect(card.shipAbility).toBeUndefined();
    expect(details.cards[card.key]).toBeDefined();
  }
  for (const ship of Object.values(data.ships)) {
    expect(ship.dial).toBeUndefined();
    expect(details.ships[ship.xws].dial).toBeDefined();
  }
  expect(Buffer.byteLength(JSON.stringify(data))).toBeLessThan(950000);
});

test('The balance calendar distinguishes release tags from stored columns', () => {
  expect(data.meta.balanceFrom).toBe(data.cycles.filter(c => c.tag)[1].tag);
  expect(data.cycles.map(c => c.label)).toEqual(data.historyCycles);
  expect(data.cycles.find(c => c.label === 'Mar 23').tag).toBeNull();
  expect(data.cycles.filter(c => c.label === 'Sep 26').map(c => c.tag)).toEqual(['3.12.0']);
  expect(data.cycles.find(c => c.label === 'Mar 26').tag).toBe('3.10.0');
  expect(data.cycles.some(c => c.label === 'Dec 26')).toBe(true);
  expect(data.cycles.some(c => ['3.13.1', '3.13.2'].includes(c.tag))).toBe(false);
  const { history } = require('../docs/history.json');
  for (const key of ['pilot:r5d4', 'upgrade:r5d4']) {
    expect(history[key]['Dec 26']).toBeDefined();
    expect(history[key]['Sep 26']).toBeUndefined();
  }
  expect(data.releaseTags).toContain('3.9.1');
  expect(data.releaseTags).not.toContain('xwing-2.0');
});

test('Points represents the latest cycle once while the card timeline retains every cycle', () => {
  const { priceColumns, priceSource, priceTimeline } = require('../docs/catalog');
  const dec = { label: 'Dec 26', month: '2026-12', tag: '3.13.0', corrections: { 'pilot:same': '3.13.3' } };
  const sep = { label: 'Sep 26', month: '2026-09', tag: '3.12.0' };
  const cycles = [dec, sep];
  const { current, previous } = priceColumns(cycles);
  expect(current).toBe(dec);
  expect(previous.map(c => c.month)).toEqual(['2026-09']);
  expect(priceSource(current, [], 'pilot:same')).toBe('3.13.3');
  expect(priceSource(current, [], 'upgrade:same')).toBe('3.13.0');
  const rows = priceTimeline(cycles, { 'Dec 26': 0, 'Sep 26': 1 }, [], 'pilot:same');
  expect(rows.map(row => row.price)).toEqual([0, 1]);
  expect(rows[0].diff).toBe(-1);
  const next = { label: 'Mar 27', month: '2027-03', tag: 'HEAD' };
  expect(priceColumns([next, ...cycles])).toEqual({ current: next, previous: [dec, sep] });
  expect(priceColumns([dec]).previous).toEqual([]);
});

test('The default comparison uses the latest published tag and the previous minor series', () => {
  const { previousMinorTag } = require('../docs/releases');
  expect(previousMinorTag(['3.12.0', '3.13.0', '3.13.1'])).toBe('3.12.0');
  expect(previousMinorTag(['3.9.0', '3.9.1', '3.10.0', '3.10.1'])).toBe('3.9.1');
  expect(previousMinorTag(['3.13.0', '3.13.1'])).toBe('3.13.0');
});

test('Recent Changes keeps the previous minor baseline across tagged and pending patches', () => {
  const { getReleaseWindow } = require('../scripts/points-calendar');
  const tags = ['3.13.1', '3.12.0', '3.13.0', '3.11.0'];
  expect(getReleaseWindow(tags, '3.13.0').prevTag).toBe('3.12.0');
  expect(getReleaseWindow(tags, '3.13.1').prevTag).toBe('3.12.0');
  expect(getReleaseWindow(tags, '3.13.2')).toMatchObject({ currTag: 'HEAD', prevTag: '3.12.0' });
  expect(getReleaseWindow(tags, '3.14.0').prevTag).toBe('3.13.1');
});

test('Recent Changes uses the last available patch even across gaps in minor versions', () => {
  const { getReleaseWindow } = require('../scripts/points-calendar');
  const tags = ['3.9.0', '3.9.1', '3.10.0', '3.10.2', '3.10.10', '3.12.0', '3.12.1'];
  expect(getReleaseWindow(tags, '3.10.0').prevTag).toBe('3.9.1');
  expect(getReleaseWindow(tags, '3.12.1').prevTag).toBe('3.10.10');
});

test('A dated report overrides the commit month and follows the preview through publication', () => {
  const { getReleasePlan } = require('../scripts/points-calendar');
  const tags = ['3.9.0', '3.9.1', '3.14.0-rc.1', '3.15.0'];
  const sources = {
    snapshot: ref => ref === 'HEAD' || ref === '3.14.0' ? new Map([['pilot:new', { cost: 5 }]]) : new Map(),
    git: command => command === 'diff' ? 'changelog/2027-03-points-update.md' : '2027-04-01'
  };
  const preview = getReleasePlan(tags, '3.14.0', sources);
  expect(preview.releaseTags).toEqual(['3.9.0', '3.9.1']);
  expect(preview.cycles[0]).toEqual({ month: '2027-03', label: 'Mar 27', tag: 'HEAD' });
  expect(preview.balanceFrom).toBe('3.9.0');
  const plan = getReleasePlan([...tags, '3.14.0'], '3.14.0', sources);
  expect(plan.cycles[0]).toEqual({ ...preview.cycles[0], tag: '3.14.0' });
  expect(plan.pointsCycleTag).toBe('3.14.0');
  expect(() => getReleasePlan(tags, '3.14.0', {
    git: () => 'changelog/2027-03-points-update.md\nchangelog/2027-04-points-update.md'
  })).toThrow(/Multiple points reports/);
});

test('Calendar snapshots include chassis parameters without adding ships to release comparisons', () => {
  const { createSnapshotReader } = require('../scripts/release-snapshots');
  const key = 'ship:rebelalliance:t65xwing';
  const snapshot = createSnapshotReader({ forCalendar: true });
  expect(snapshot('3.13.0').get(key)).toMatchObject({
    size: 'Small', stats: expect.any(Array), actions: expect.any(Array), dial: expect.any(Array)
  });
  expect(createSnapshotReader()('3.13.0').has(key)).toBe(false);
});

test.each([
  ['a new pilot', undefined, { cost: 0 }],
  ['an upgrade slot', { slots: [] }, { slots: ['Crew'] }],
  ['a format', { standard: false }, { standard: true }],
  ['ability text', { ability: 'Before' }, { ability: 'After' }],
  ['a ship dial', { dial: ['1FB'] }, { dial: ['1FW'] }],
  ['a price', { cost: 2 }, { cost: 0 }]
])('A minor release changing %s uses the commit month without a report', (_, before, after) => {
  const { getReleasePlan } = require('../scripts/points-calendar');
  const snapshot = ref => {
    const card = ref === '3.9.0' ? before : after;
    return new Map(card ? [['pilot:test', card]] : []);
  };
  const git = command => command === 'diff' ? '' : '2027-01-05';
  const plan = getReleasePlan(['3.9.0', '3.10.0'], '3.10.0', { snapshot, git });
  expect(plan.cycles[0]).toEqual({ label: 'Jan 27', month: '2027-01', tag: '3.10.0' });
});

test('Patches correct individual prices in the last month while preserving its roster and balance tag', () => {
  const { getReleasePlan, createPointsReader } = require('../scripts/points-calendar');
  const { priceSource, priceTimeline } = require('../docs/catalog');
  const cards = (pilot, small, extra = []) => new Map([
    ['pilot:same', { cost: pilot }],
    ['upgrade:same', { cost: { variable: 'size', values: { Small: small, Large: 5 } } }],
    ...extra
  ]);
  const releases = {
    '3.9.0': cards(1, 2),
    '3.10.0': cards(2, 2, [['pilot:removed', { cost: 5 }]]),
    '3.10.1': cards(0, 2, [['pilot:new', { cost: 3 }]]),
    '3.10.2': cards(0, 3, [['pilot:new', { cost: 4 }]]),
    '3.11.0': cards(0, 3, [['pilot:new', { cost: 4 }]]),
    '3.12.0': cards(6, 8),
    HEAD: cards(5, 8)
  };
  const snapshot = tag => releases[tag];
  const git = (command, ...args) => {
    if (command === 'diff') return args.at(-3) === '3.10.0' ? 'changelog/2026-03-points-update.md' : '';
    return '2026-09-10';
  };
  const plan = version => getReleasePlan(Object.keys(releases).reverse(), version, { snapshot, git });
  const corrected = plan('3.11.0');
  expect(corrected.pointsCycleTag).toBe('3.10.0');
  expect(corrected.balanceFrom).toBe('3.9.0');
  expect(priceSource(plan('3.10.1').cycles[0], [], 'upgrade:same')).toBe('3.10.0');
  const cycles = plan('3.12.0').cycles.slice(0, 3);
  expect(cycles.map(c => c.month)).toEqual(['2026-09', '2026-03', '2025-12']);
  const read = createPointsReader(snapshot, cycles);
  const pilot = read('pilot:same').points;
  expect(pilot).toEqual({ 'Sep 26': '6', 'Mar 26': '0', 'Dec 25': '1' });
  expect(priceTimeline(cycles, pilot, [], 'pilot:same')[1]).toMatchObject({ source: '3.10.1', diff: -1 });
  expect(read('upgrade:same').points['Mar 26']).toBe('size Small=3 / Large=5');
  expect(priceSource(cycles[1], [], 'upgrade:same')).toBe('3.10.2');
  expect(read('pilot:new').points['Mar 26']).toBeUndefined();
  expect(read('pilot:removed').points['Mar 26']).toBe('5');
  const preview = plan('3.12.1').cycles.slice(0, 3);
  expect(preview[0].tag).toBe('3.12.0');
  expect(createPointsReader(snapshot, preview)('pilot:same').points['Sep 26']).toBe('5');
  expect(priceSource(preview[0], [], 'pilot:same')).toBe('Sep 2026 update');
  expect(priceSource(preview[0], [], 'upgrade:same')).toBe('3.12.0');
  expect(plan('3.10.0').cycles[0].corrections).toBeUndefined();
});

test('A missing tag entry keeps its stored price and an included card clears a stale price', () => {
  const { createPointsReader } = require('../scripts/points-calendar');
  const read = createPointsReader(tag => new Map([
    ['upgrade:same', { standardLoadoutOnly: true }],
    ['pilot:same', { cost: 0 }]
  ]), data.cycles);
  const stored = { 'Sep 26': '4', 'Mar 23': '7' };
  expect(read('upgrade:same', stored).points).toEqual({ 'Mar 23': '7' });
  expect(read('pilot:same', stored).points['Sep 26']).toBe('0');
  expect(read('pilot:other', stored).fallbackMonths).toEqual(['2026-09']);
  expect(stored['Sep 26']).toBe('4');
});

test('A dated cycle supplies the source when the tag or its card price is missing', () => {
  const { priceSource } = require('../docs/catalog');
  const { history, fallbackMonths } = require('../docs/history.json');
  const cycle = label => data.cycles.find(c => c.label === label);
  const pilot = 'pilot:adonfox-battleoverendor';
  expect(history[pilot]['Mar 24']).toBe('65');
  expect(cycle('Mar 24').month).toBe('2024-03');
  expect(fallbackMonths[pilot]).toContain('2024-03');
  expect(priceSource(cycle('Mar 24'), fallbackMonths[pilot])).toBe('Mar 2024 update');
  expect(priceSource(cycle('Mar 24'))).toBe('3.2.0');
  expect(priceSource(cycle('Mar 23'))).toBe('Mar 2023 update');
  expect(priceSource(cycle('Dec 22'))).toContain('2.5.3 baseline');
  expect(priceSource(cycle('Dec 22'), ['2022-12'])).toBe('Dec 2022 update');
  expect(priceSource({ ...cycle('Mar 24'), tag: 'HEAD' })).toBe('Mar 2024 update');
  expect(history['pilot:bodicavenj']['Sep 21']).toBeUndefined();
  for (const [key, months] of Object.entries(fallbackMonths)) {
    for (const month of months) {
      const { label } = data.cycles.find(c => c.month === month);
      expect(history[key][label]).toBeDefined();
      expect(history[key][label]).not.toBe('-');
    }
  }
});

test('Date-only history ignores placeholder values, preserves free cards and rejects unknown cycles', () => {
  const { createPointsReader } = require('../scripts/points-calendar');
  const read = createPointsReader(() => new Map(), data.cycles);
  const result = read('upgrade:test', { 'Mar 24': 0, 'Mar 23': '-', 'Sep 21': ' ' });
  expect(result.points).toEqual({ 'Mar 24': 0 });
  expect(result.fallbackMonths).toEqual(['2024-03']);
  expect(() => read('upgrade:test', { 'Unknown': 1 })).toThrow(/Unknown/);
});

test('Price changes belong to their update month and do not bridge missing or variable prices', () => {
  const { priceTimeline } = require('../docs/catalog');
  const { history, fallbackMonths } = require('../docs/history.json');
  const pilot = 'pilot:bladesquadronveteran';
  const timeline = priceTimeline(data.cycles, history[pilot], fallbackMonths[pilot]);
  expect(timeline.find(row => row.month === '2023-03')).toMatchObject({
    source: 'Mar 2023 update', price: '41', diff: -1
  });
  const sample = priceTimeline(data.cycles, { 'Sep 26': 0, 'Mar 26': '1', 'Mar 25': '0', 'Sep 24': 'size Small=3' });
  expect(sample.map(row => row.diff)).toEqual([-1, null, null, null]);
});

test('Format moves keep the previous release, all eligible formats and the source of each change', () => {
  const { formatMoves } = require('../docs/history.json');
  const nera = formatMoves['pilot:neradantels-wat1'];
  expect(nera).toContainEqual(expect.objectContaining({
    from: '3.10.0', to: '3.11.0', before: ['Wild Space', 'Epic'],
    changes: [expect.objectContaining({
      label: 'Standard', added: true, commit: expect.objectContaining({ sha: '13438c0' })
    })]
  }));
  const cannon = formatMoves['upgrade:autoblasters'];
  expect(cannon.find(move => move.to === '3.1.1')).toMatchObject({
    from: '3.1.0', before: ['Wild Space', 'Epic'],
    changes: [{ label: 'Standard', added: true, commit: { sha: '79abec5' } }]
  });
  expect(Object.values(formatMoves).flat().some(move => move.to === '3.0.0')).toBe(false);
});

test('Moved lists each current card once across all releases, independently of Recent Changes', () => {
  const { movedCards } = require('../docs/catalog');
  const { formatMoves } = require('../docs/history.json');
  const rows = movedCards(data, formatMoves);
  const keys = [...data.pilots, ...data.upgrades].map(card => card.key);
  expect(rows.map(card => card.key)).toEqual(keys.filter(key => formatMoves[key]?.length));
  expect(rows.find(card => card.key === 'pilot:neradantels-wat1')).toMatchObject({
    type: 'A/SF-01 B-wing', kind: 'pilot', formatMoves: formatMoves['pilot:neradantels-wat1']
  });
  expect(rows.find(card => card.key === 'upgrade:autoblasters')).toMatchObject({
    type: 'Cannon', kind: 'upgrade'
  });

  const catalog = {
    pilots: [{ key: 'pilot:same', shipName: 'X-wing' }],
    upgrades: [{ key: 'upgrade:same', type: 'Crew' }], summaryChanges: []
  };
  const moves = { 'pilot:same': [{ to: '3.2.0' }, { to: '3.1.0' }], 'upgrade:gone': [{ to: '3.2.0' }] };
  expect(movedCards(catalog, moves).map(card => card.key)).toEqual(['pilot:same']);
});

test('Moved links preserve search and the release pair for switching back to comparisons', () => {
  const { parseRoute, buildRoute } = require('../docs/routes');
  const state = parseRoute('#tab=changes&headers=0&from=3.12.0&to=3.13.1&filter=moved&find=autoblasters', data);
  expect(state).toMatchObject({ filter: 'moved', find: 'autoblasters', from: '3.12.0', to: '3.13.1' });
  expect(parseRoute(buildRoute(state), data)).toEqual(state);
});

test('Format history preserves reversals and simultaneous changes but skips initial flags and re-additions', () => {
  const { collectReleaseHistory } = require('../scripts/generate-data');
  const card = { standard: true, wildspace: true, epic: false };
  const archive = {
    tags: ['2.5.3', '3.0.0', '3.0.1', '3.1.0', '3.1.1', '3.2.0', '3.3.0'],
    commits: { a: { sha: 'a' }, b: { sha: 'b' } },
    cards: {
      'pilot:same': [
        { at: 0, set: { standard: false, wildspace: false, epic: false } },
        { at: 1, set: card },
        { at: 2, set: { standard: false, epic: true }, sources: { standard: 'a', epic: 'b' } },
        { at: 3, set: { cost: 10 } },
        { at: 4, set: { standard: true, epic: false } },
        { at: 5, set: null },
        { at: 6, set: card }
      ],
      'upgrade:same': [{ at: 2, set: card }, { at: 4, set: { cost: 0 } }]
    }
  };
  const { formatMoves } = collectReleaseHistory(archive);
  expect(Object.keys(formatMoves)).toEqual(['pilot:same']);
  expect(formatMoves['pilot:same']).toMatchObject([
    { from: '3.1.0', to: '3.1.1', before: ['Wild Space', 'Epic'],
      changes: [{ label: 'Standard', added: true }, { label: 'Epic', added: false }] },
    { from: '3.0.0', to: '3.0.1', before: ['Standard', 'Wild Space'],
      changes: [{ label: 'Standard', added: false, commit: { sha: 'a' } },
        { label: 'Epic', added: true, commit: { sha: 'b' } }] }
  ]);
});

test('Size-based prices keep the small-to-huge order in retrospective columns', () => {
  const { createPointsReader } = require('../scripts/points-calendar');
  const cost = { variable: 'size', values: { Huge: 12, Large: 7, Small: 0 } };
  const read = createPointsReader(() => new Map([['upgrade:example', { cost }]]), data.cycles);
  expect(read('upgrade:example').points['Sep 26']).toBe('size Small=0 / Large=7 / Huge=12');
});

test('Script fallbacks match the generated JSON and the two entry points are identical', () => {
  const fs = require('fs');
  const read = name => fs.readFileSync(require.resolve('../docs/' + name), 'utf8');
  for (const [file, global] of [['data', 'DATA'], ['details', 'DETAILS'], ['history', 'HISTORY'],
    ['releases-archive', 'RELEASES']]) {
    const expected = 'window.XWING_' + global + ' = ' + JSON.stringify(JSON.parse(read(file + '.json'))) + ';';
    expect(read(file + '.js').trim() === expected).toBe(true);
  }
  expect(read('index.html')).toBe(read('poc-terminal.html'));
});

test('Shared links preserve multiple types, typed IDs and filters while rejecting invalid options', () => {
  const { parseRoute, buildRoute } = require('../docs/routes');
  const state = {
    tab: 'galacticempire', format: 'standard', change: 'buffs', search: 'Ace & "pilot" + #1',
    types: ['TIE/ln Fighter', 'Crew'], sort: 'cost', ascending: false, headers: true, history: true,
    card: 'pilot:majorvynder'
  };
  const route = parseRoute(buildRoute(state), data);
  expect(route).toMatchObject(state);
  const bad = parseRoute('#tab=__proto__&card=bad&ship=constructor&sort=x&from=no&to=3.10.0', data);
  expect(bad.tab).toBe('changes');
  expect(bad.sort).toBe('type');
  expect(bad.card || bad.ship || bad.from).toBeFalsy();
});

test('Changing the same file later leaves each field linked to its own commit', () => {
  const { traceField } = require('../scripts/analyze-release');
  const parents = { final: ['rules'], rules: ['points'], points: ['base'] };
  const snapshots = {
    base: { cost: 0, slots: [] }, points: { cost: 1, slots: [] },
    rules: { cost: 1, slots: ['Crew'] }, final: { cost: 1, slots: ['Crew'] }
  };
  const source = field => traceField('final', parents, sha => snapshots[sha][field]);
  expect(source('cost')).toBe('points');
  expect(source('slots')).toBe('rules');
  expect(traceField('merge', { merge: ['base', 'topic'], topic: ['base'] },
    sha => sha === 'base' ? 0 : 1)).toBe('topic');
});

test('Comparison links always open in release order and preserve search and filters', () => {
  const { parseRoute, buildRoute } = require('../docs/routes');
  const route = parseRoute('#from=3.10.0&to=3.9.1&find=ace&filter=cost', data);
  expect(route).toMatchObject({ from: '3.9.1', to: '3.10.0', find: 'ace', filter: 'cost' });
  expect(parseRoute(buildRoute(route), data)).toMatchObject({ from: '3.9.1', to: '3.10.0' });
  expect(parseRoute('#from=3.10.0&to=3.10.0', data).from).toBeUndefined();
});

test('Comparisons always show changes from the older release to the newer one', () => {
  const { compare } = require('../docs/releases');
  const card = { name: 'Ace', type: 'X-wing', cost: 0, slots: [] };
  const archive = {
    tags: ['a', 'b', 'c'], commits: { x: { sha: 'x' }, y: { sha: 'y' } },
    cards: {
      'pilot:ace': [
        { at: 0, set: card },
        { at: 1, set: { cost: 5, slots: ['Talent'] }, sources: { cost: 'x', slots: 'x' } },
        { at: 2, set: { cost: 0 }, sources: { cost: 'y' } }
      ],
      'upgrade:ace': [{ at: 0, set: card }, { at: 2, set: null, sources: { card: 'y' } }],
      'pilot:new': [{ at: 1, set: card, sources: { card: 'x' } }],
      'upgrade:var': [{ at: 0, set: { ...card, cost: { variable: 'size', values: { Huge: 0 } } } },
        { at: 1, set: { cost: { variable: 'size', values: { Huge: 2 } } }, sources: { cost: 'x' } }]
    }
  };
  const diff = compare(archive, 'a', 'c');
  expect(diff['pilot:ace'].changes.map(c => c.field)).toEqual(['slots']);
  expect(diff['pilot:ace'].changes[0].commit.sha).toBe('x');
  expect(diff['upgrade:ace'].changes[0].type).toBe('removed');
  expect(diff['pilot:new'].changes[0].type).toBe('added');
  expect(diff['upgrade:var'].changes[0].newFormatted).toContain('H:2');
  expect(compare(archive, 'b', 'a')['pilot:ace'].changes.find(c => c.type === 'cost').diff).toBe(5);
  expect(compare(archive, 'b', 'c')['pilot:ace'].changes.find(c => c.type === 'cost').diff).toBe(-5);
  expect(compare(archive, 'c', 'a')).toEqual(diff);
  expect(compare(archive, 'b', 'b')).toEqual({});
  expect(() => compare(archive, 'bad', 'c')).toThrow();
});

test('The archive identifies the actual March points edit before the formatting pass', () => {
  const archive = require('../docs/releases-archive.json');
  const { compare } = require('../docs/releases');
  const changes = compare(archive, '3.9.1', '3.10.0');
  const prices = Object.values(changes).flatMap(c => c.changes).filter(c => c.type === 'cost');
  expect(prices.length).toBeGreaterThan(0);
  expect([...new Set(prices.map(c => c.commit.fullSha.slice(0, 7)))]).toEqual(['42e1fd3']);
});

test('Trailing commas in a historical edit do not hide the card behind its formatting commit', () => {
  const { parseIntermediate } = require('../scripts/release-snapshots');
  expect(parseIntermediate('[{"name":"Keep ,} and ,]", "slots": ["Crew",],},]'))
    .toEqual([{ name: 'Keep ,} and ,]', slots: ['Crew'] }]);
  expect(parseIntermediate('[{"name":"Bad" "cost":1}]')).toBeNull();
  const archive = require('../docs/releases-archive.json');
  const { compare } = require('../docs/releases');
  const change = compare(archive, '2.5.3', '3.0.0')['upgrade:heavylasercannon'];
  expect(change.changes.find(c => c.field === 'standard').commit.sha).toBe('2d29b71');
});

test('A malformed upgrade can still prove the presence of its typed XWS ID', () => {
  const { compare } = require('../docs/releases');
  const archive = require('../docs/releases-archive.json');
  const diff = compare(archive, '2.5.0', '2.5.1');
  expect(diff['upgrade:trackingtorpedoes'].changes[0].commit.sha).toBe('436d93b');
  expect(diff['upgrade:firstorderordnancetech'].changes[0].commit.sha).toBe('4fcf333');
});

test('A clone with only Legacy tags can resolve the upstream 2.x history without fetching another remote', () => {
  const { releaseRef, releaseTags } = require('../scripts/release-snapshots');
  const tags = releaseTags(['3.0.0', '3.10.0']);
  expect(tags.filter(tag => tag.startsWith('2.'))).toHaveLength(7);
  expect(releaseRef('2.4.0')).toBe('807f24ef156088732f130bb7fa25e48bc4f78a4a');
  expect(releaseRef('2.5.3')).toBe('23a402715f239a433a2d6bd6c3a1c4fa4c87799f');
  expect(releaseRef('3.10.0')).toBe('3.10.0');
  expect(new Set(releaseTags(tags)).size).toBe(tags.length);
});

test('Every historical release pair lists the cards that changed in Git', () => {
  const { createSnapshotReader } = require('../scripts/release-snapshots');
  const { compare } = require('../docs/releases');
  const archive = require('../docs/releases-archive.json');
  const snapshot = createSnapshotReader();
  const tags = data.releaseTags;
  expect(archive.tags.slice(0, tags.length)).toEqual(tags);
  const states = tags.map(tag => new Map([...snapshot(tag)].map(([key, card]) => [key, JSON.stringify(card)])));
  const mismatches = [];
  for (let i = 0; i < tags.length; i++) {
    for (let j = i + 1; j < tags.length; j++) {
      const before = states[i];
      const after = states[j];
      const expected = [...new Set([...before.keys(), ...after.keys()])].filter(key => before.get(key) !== after.get(key));
      const actual = compare(archive, tags[i], tags[j]);
      if (expected.length !== Object.keys(actual).length || expected.some(key => !actual[key])) {
        mismatches.push([tags[i], tags[j]]);
      }
    }
  }
  expect(mismatches).toEqual([]);
});
