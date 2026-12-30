const fs = require('fs');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const docsDir = path.join(repoRoot, 'docs');
const dataJsonPath = path.join(docsDir, 'data.json');

describe('GitHub Pages & Data Generator Validation', () => {
  test('Docs directory contains required static files', () => {
    const requiredFiles = [
      'index.html',
      'poc-terminal.html',
      'style.css',
      'terminal.css',
      'app.js',
      'catalog.js',
      'data.json',
      'data.js',
      'history.json',
      'history.js',
      'colors.json',
      'fonts/xwing-miniatures.ttf',
      'fonts/xwing-miniatures-ships.ttf',
      'fonts/icons-map.json',
      'fonts/ships-map.json',
      ...Array.from({ length: 9 }, (_, i) => `icons/initiative/i${i}.png`)
    ];

    for (const file of requiredFiles) {
      const fullPath = path.join(docsDir, file);
      expect(fs.existsSync(fullPath)).toBe(true);
      const stat = fs.statSync(fullPath);
      expect(stat.size).toBeGreaterThan(0);
    }
  });

  test('Font assets are valid and non-empty', () => {
    const shipFont = path.join(docsDir, 'fonts', 'xwing-miniatures-ships.ttf');
    const iconFont = path.join(docsDir, 'fonts', 'xwing-miniatures.ttf');
    expect(fs.statSync(shipFont).size).toBeGreaterThan(50000);
    expect(fs.statSync(iconFont).size).toBeGreaterThan(50000);
  });

  test('data.json contains valid structure and non-empty collections', () => {
    expect(fs.existsSync(dataJsonPath)).toBe(true);
    const raw = fs.readFileSync(dataJsonPath, 'utf8');
    const data = JSON.parse(raw);

    // Meta check
    expect(data.meta).toBeDefined();
    expect(data.meta.version).toMatch(/^\d+\.\d+\.\d+$/);
    expect(data.meta.generatedAt).toBeDefined();
    expect(data.meta.repoUrl).toBe('https://github.com/SogeMoge/xwing-data2-legacy');

    // Pilots check
    expect(Array.isArray(data.pilots)).toBe(true);
    expect(data.pilots.length).toBeGreaterThan(600);
    const pilotSample = data.pilots[0];
    expect(pilotSample.name).toBeDefined();
    expect(pilotSample.xws).toBeDefined();
    expect(pilotSample.faction).toBeDefined();
    expect(pilotSample.shipXws).toBeDefined();
    expect(pilotSample.cost).toBeDefined();
    expect(pilotSample.history).toBeDefined();

    // Upgrades check
    expect(Array.isArray(data.upgrades)).toBe(true);
    expect(data.upgrades.length).toBeGreaterThan(400);
    const upgradeSample = data.upgrades[0];
    expect(upgradeSample.name).toBeDefined();
    expect(upgradeSample.xws).toBeDefined();
    expect(upgradeSample.type).toBeDefined();
    expect(upgradeSample.history).toBeDefined();

    // Ships map check
    expect(typeof data.ships).toBe('object');
    const shipCount = Object.keys(data.ships).length;
    expect(shipCount).toBeGreaterThan(50);
    for (const [shipXws, shipObj] of Object.entries(data.ships)) {
      expect(shipObj.name).toBeDefined();
      expect(shipObj.xws).toBe(shipXws);
      expect(shipObj.fontGlyph).toBeDefined();
    }

    // Retrospective history columns
    expect(Array.isArray(data.historyCycles)).toBe(true);
    expect(data.historyCycles.length).toBeGreaterThanOrEqual(15);

    // Summary changes
    expect(Array.isArray(data.summaryChanges)).toBe(true);
    for (const change of data.summaryChanges) {
      expect(change.xws).toBeDefined();
      expect(change.name).toBeDefined();
      expect(change.type).toBeDefined();
      expect(Array.isArray(change.changes)).toBe(true);
      for (const c of change.changes) {
        expect(c.type).toBeDefined();
        expect(c.summary).toBeDefined();
        if (c.commit && c.commit.sha) {
          expect(c.commit.url).toContain('https://github.com/SogeMoge/xwing-data2-legacy/commit/');
        }
      }
    }
  });

  test('R5-D4 keeps its pilot ID and hyphenated display name', () => {
    const { pilots, summaryChanges } = require('../docs/data.json');
    expect(pilots.find(p => p.key === 'pilot:r5d4')).toMatchObject({ name: 'R5-D4', xws: 'r5d4' });
    for (const change of summaryChanges.filter(c => c.key === 'pilot:r5d4')) {
      expect(change.name).toBe('R5-D4');
    }
  });

  test('Pilot details preserve action overrides separately from the chassis', () => {
    const { cards, ships } = require('../docs/details.json');
    const actions = cards['pilot:r5d4'].shipActions;
    expect(actions).toEqual([
      { type: 'Calculate', difficulty: 'White' },
      { type: 'Lock', difficulty: 'White' },
      { type: 'Boost', difficulty: 'White', linked: { type: 'Evade', difficulty: 'Red' } },
      { type: 'Barrel Roll', difficulty: 'White', linked: { type: 'Evade', difficulty: 'Red' } }
    ]);
    expect(ships.customizedn1starfighter.actions[0].type).toBe('Focus');
    expect(cards['pilot:themandalorian-customizedn1starfighter'].shipActions).toBeUndefined();
  });

  test('history.json and history.js contain valid partitioned retrospective matrix', () => {
    const historyJsonPath = path.join(docsDir, 'history.json');
    const historyJsPath = path.join(docsDir, 'history.js');
    expect(fs.existsSync(historyJsonPath)).toBe(true);
    expect(fs.existsSync(historyJsPath)).toBe(true);

    const historyData = JSON.parse(fs.readFileSync(historyJsonPath, 'utf8'));
    expect(historyData.meta).toBeDefined();
    expect(Array.isArray(historyData.meta.cycles)).toBe(true);
    expect(historyData.meta.cycles.length).toBeGreaterThanOrEqual(15);

    expect(typeof historyData.history).toBe('object');
    const cardKeys = Object.keys(historyData.history);
    expect(cardKeys.length).toBeGreaterThan(1000);

    // Test history.js format
    const jsContent = fs.readFileSync(historyJsPath, 'utf8');
    expect(jsContent).toContain('window.XWING_HISTORY =');
  });

  test('Bundled loadout upgrades do not inherit their standalone versions’ points', () => {
    const { history } = require('../docs/history.json');
    for (const [bundled, standalone] of [
      ['roilinganger-siegeofcoruscant', 'roilinganger-rsl'],
      ['seekermissiles-swz103', 'seekermissiles-rsl'],
      ['contingencyprotocol-siegeofcoruscant', 'contingencyprotocol-rsl']
    ]) {
      for (const cycle of ['Dec 25', 'Mar 26', 'Sep 26', 'Dec 26']) {
        expect(history[`upgrade:${bundled}`]?.[cycle]).toBeUndefined();
        expect(history[`upgrade:${standalone}`][cycle]).toBeDefined();
      }
    }
  });

  test('Release summary references the checked out catalog and its version', () => {
    const data = require('../docs/data.json');
    const cards = new Set([...data.pilots, ...data.upgrades].map(c => c.key));
    expect(data.meta.version).toBe(require('../data/manifest.json').version);
    expect([data.meta.version, 'HEAD']).toContain(data.meta.latestTag);
    expect(data.summaryChanges.filter(c => !cards.has(c.key))).toEqual([]);
  });

  test('Recent Changes contains all listed cards changed since the previous minor release', () => {
    const data = require('../docs/data.json');
    const archive = require('../docs/releases-archive.json');
    const { compare } = require('../docs/releases');
    const { isLoadoutOnly } = require('../docs/catalog');
    const { getReleaseWindow } = require('../scripts/points-calendar');
    const { prevTag: previous } = getReleaseWindow(archive.tags, data.meta.version);
    const current = archive.tags.at(-1);
    expect(data.meta.previousTag).toBe(previous);
    expect(data.meta.latestTag).toBe(current);
    const expected = Object.values(compare(archive, previous, current))
      .filter(change => change.after && !isLoadoutOnly(change.after));
    expect(data.summaryChanges.map(c => c.key).sort()).toEqual(expected.map(c => c.key).sort());
    const byKey = new Map(expected.map(c => [c.key, c.changes]));
    for (const card of [...data.pilots, ...data.upgrades]) {
      const cost = byKey.get(card.key)?.find(c => c.type === 'cost');
      expect(card.prevPoints).toBe(cost?.oldFormatted ?? '-');
      expect(card.diff).toBe(cost?.diff ?? null);
    }
  });

  test('A custom comparison can span a price change and a later restriction edit', () => {
    const { compare } = require('../docs/releases');
    const archive = require('../docs/releases-archive.json');
    const besh = compare(archive, '3.10.0', '3.12.0')['upgrade:alpha3bbesh'];
    expect(besh.changes).toEqual(expect.arrayContaining([
      expect.objectContaining({ type: 'cost', oldFormatted: '0', diff: 1 }),
      expect.objectContaining({ type: 'restrictions' })
    ]));
  });

  test('Ship mappings use the actual silhouettes in the bundled font', () => {
    const data = require('../docs/data.json');
    const glyphs = {
      st70assaultship: "'",
      tiesebomber: '!',
      tiesabomber: 'B',
      gauntletfighter: '6',
      tridentclassassaultship: '7',
      btanr2ywing: '{',
      tiewiwhispermodifiedinterceptor: '#',
      clonez95headhunter: '}',
      rogueclassstarfighter: '|'
    };
    for (const [ship, glyph] of Object.entries(glyphs)) {
      expect(data.ships[ship].fontGlyph).toBe(glyph);
    }
    for (const pilot of data.pilots) {
      expect(pilot.shipFontGlyph).toBe(data.ships[pilot.shipXws].fontGlyph);
    }
  });

  test('Size-based points include Huge if the upgrade defines it', () => {
    const { upgrades } = require('../docs/data.json');
    for (const upgrade of upgrades.filter(u => u.cost?.variable === 'size')) {
      const { Huge } = upgrade.cost.values;
      if (Huge !== undefined) expect(upgrade.pointsFormatted).toContain(`H:${Huge}`);
      else expect(upgrade.pointsFormatted).not.toContain('H:');
    }
  });

  test('Ship font glyphs coverage is complete or mapped', () => {
    const raw = fs.readFileSync(dataJsonPath, 'utf8');
    const data = JSON.parse(raw);
    const missingGlyphs = [];
    for (const [xws, ship] of Object.entries(data.ships)) {
      if (!/^[!-~]$/.test(ship.fontGlyph)) {
        missingGlyphs.push(xws);
      }
    }
    expect(missingGlyphs).toEqual([]);
  });

  test('All retrospective points cycles are chronological and unique', () => {
    const raw = fs.readFileSync(dataJsonPath, 'utf8');
    const data = JSON.parse(raw);
    const cols = data.historyCycles;
    const uniqueCols = new Set(cols);
    expect(uniqueCols.size).toBe(cols.length);
    expect(cols[cols.length - 1]).toBe('Sep 21');
    expect(cols).not.toContain('Sept 23');
    expect(cols).not.toContain('Sept 22');
    expect(cols).toContain('Sep 23');
    expect(cols).toContain('Sep 22');
  });

  test('Canonical X-Wing colors and component mapping are valid and complete', () => {
    const colorsDataPath = path.join(repoRoot, 'data', 'colors.json');
    const colorsDocsPath = path.join(docsDir, 'colors.json');
    expect(fs.existsSync(colorsDataPath)).toBe(true);
    expect(fs.existsSync(colorsDocsPath)).toBe(true);

    const colors = JSON.parse(fs.readFileSync(colorsDataPath, 'utf8'));
    expect(colors.source).toBe('https://xhud.sirjorj.com/xwing.cgi/colors2');
    expect(colors.attributes.initiative).toBe('#e77e29');
    expect(colors.attributes.cost).toBe('#41bef0');
    expect(colors.attributes.attack).toBe('#ed3638');
    expect(colors.attributes.agility).toBe('#6abe46');
    expect(colors.attributes.hull).toBe('#f0e531');
    expect(colors.attributes.shield).toBe('#82d1e1');
    expect(colors.attributes.charge).toBe('#fdbf10');
    expect(colors.attributes.force).toBe('#c4a0ca');
    expect(colors.attributes.energy).toBe('#e71583');

    expect(colors.actions.white).toBe('#ffffff');
    expect(colors.actions.red).toBe('#ec1f21');
    expect(colors.actions.purple).toBe('#c4a0ca');

    expect(colors.arcs.attack).toBe('#ed3638');
    expect(colors.componentMapping).toBeDefined();
    expect(colors.componentMapping.actionWhite).toBe('#ffffff');
    expect(colors.componentMapping.actionRed).toBe('#ec1f21');
    expect(colors.componentMapping.actionPurple).toBe('#c4a0ca');
    expect(colors.componentMapping.attackArc).toBe('#ed3638');

    // Also check embedded colors in data.json
    const raw = fs.readFileSync(dataJsonPath, 'utf8');
    const data = JSON.parse(raw);
    expect(data.colors).toBeDefined();
    expect(data.colors.attributes.attack).toBe('#ed3638');
  });

  test('Game text elements, slots, and template maneuvers are properly mapped to font glyphs', () => {
    const appJsContent = fs.readFileSync(path.join(docsDir, 'app.js'), 'utf8');
    expect(appJsContent).toContain("'configuration':");
    expect(appJsContent).toContain("'turn left':");
    expect(appJsContent).toContain("'turn right':");
    expect(appJsContent).toContain("'torpedo':");
    expect(appJsContent).toContain("'astromech':");
    expect(appJsContent).toContain('maneuver-template-chip');
  });

  test('Upgrades do not display initiative badges in UI rendering logic', () => {
    const appJsContent = fs.readFileSync(path.join(docsDir, 'app.js'), 'utf8');
    expect(appJsContent).not.toMatch(/const isPilot = item\.kind === ['"]pilot['"] \|\| item\.slots;/);
    expect(appJsContent).toContain("isPilot ? renderInitiative(item.initiative) : ''");
    expect(appJsContent).toContain("if (!Number.isInteger(value)) return '';");
  });

  test('Upgrades with faction restrictions are properly tagged and routed to faction tabs', () => {
    const raw = fs.readFileSync(dataJsonPath, 'utf8');
    const data = JSON.parse(raw);

    // Verify upgrades have factions array
    const moldyCrow = data.upgrades.find(u => u.xws === 'moldycrow');
    expect(moldyCrow).toBeDefined();
    expect(moldyCrow.factions).toEqual(expect.arrayContaining(['rebelalliance', 'scumandvillainy']));

    const theChild = data.upgrades.find(u => u.xws === 'thechild');
    expect(theChild).toBeDefined();
    expect(theChild.factions).toEqual(expect.arrayContaining(['rebelalliance', 'galacticempire', 'scumandvillainy']));

    const bistan = data.upgrades.find(u => u.xws === 'bistan');
    expect(bistan).toBeDefined();
    expect(bistan.factions).toEqual(['rebelalliance']);

    const agileGunner = data.upgrades.find(u => u.xws === 'agilegunner');
    expect(agileGunner).toBeDefined();
    expect(agileGunner.factions).toEqual([]);

    const tabs = require('../docs/catalog').createTabs(data);
    const items = id => tabs.find(tab => tab.id === id).items;
    expect(items('rebelalliance')).toContain(moldyCrow);
    expect(items('scumandvillainy')).toContain(moldyCrow);
    expect(items('upgrades')).not.toContain(moldyCrow);
    expect(items('upgrades')).toContain(agileGunner);
  });

  test('Legacy formats exclude unassigned variants while keeping them searchable separately', () => {
    const { filterCards, formatFor } = require('../docs/catalog');
    const { pilots } = require('../docs/data.json');
    const variants = pilots.filter(p => p.name === 'Major Vynder');
    expect(filterCards(variants).map(p => p.xws).sort()).toEqual([
      'majorvynder', 'majorvynder-pnp-lsl'
    ]);
    const unavailable = filterCards(variants, { format: 'unavailable' });
    expect(unavailable.map(p => p.xws)).toEqual(['majorvynder-ssl']);
    expect(formatFor(unavailable[0]).label).toBe('No Legacy format');
    expect(filterCards(variants, { search: 'helping hand' }).map(p => p.xws))
      .toEqual(['majorvynder-pnp-lsl']);
  });

  test('Selected chassis and upgrade types form a union within the other filters', () => {
    const { filterCards } = require('../docs/catalog');
    const data = require('../docs/data.json');
    const types = new Set(['TIE/ph Phantom', 'Crew']);
    const results = filterCards([...data.pilots, ...data.upgrades], { types, format: 'standard' });
    const ids = results.map(card => card.key);
    expect(ids).toContain('pilot:whisper');
    expect(ids).toContain('upgrade:admiralsloane');
    expect(ids).not.toContain('pilot:whisper-pnp');
    expect(ids).not.toContain('pilot:majorvynder');
    expect(filterCards(results, { types: new Set() })).toEqual(results);
  });

  test('Recent Changes can filter and export pilot and upgrade cards with identical XWS', () => {
    const { createTabs, filterCards } = require('../docs/catalog');
    const pilot = { key: 'pilot:same', shipName: 'ST-70', standard: true, cost: 46, diff: -1 };
    const upgrade = { key: 'upgrade:same', type: 'Crew', factions: [], epic: true, diff: 1 };
    const data = {
      factions: [], pilots: [pilot], upgrades: [upgrade],
      summaryChanges: [{ key: 'pilot:same' }, { key: 'upgrade:same' }]
    };
    const changes = createTabs(data).find(tab => tab.id === 'changes').items;
    expect(filterCards(changes, { format: 'standard', change: 'buffs' })).toEqual([pilot]);
    expect(filterCards(changes, { format: 'epic', change: 'nerfs' })).toEqual([upgrade]);
  });
});

