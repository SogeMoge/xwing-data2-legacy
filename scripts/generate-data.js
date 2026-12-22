const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');
const { buildArchive } = require('./analyze-release');
const { compare, formatCostVal } = require('../docs/releases');
const { availableFormats, isLoadoutOnly } = require('../docs/catalog');
const { getReleasePlan, createPointsReader } = require('./points-calendar');
const { releaseTags: getReleaseTags, createSnapshotReader } = require('./release-snapshots');

const repoRoot = path.resolve(__dirname, '..');
const docsDir = path.join(repoRoot, 'docs');

if (!fs.existsSync(docsDir)) {
  fs.mkdirSync(docsDir, { recursive: true });
}

function writeBundle(name, globalName, data) {
  const serialized = JSON.stringify(data);
  fs.writeFileSync(path.join(docsDir, name + '.json'), JSON.stringify(data, null, 2));
  fs.writeFileSync(path.join(docsDir, name + '.js'), 'window.' + globalName + ' = ' + serialized + ';\n');
  console.log(name + '.js ' + (Buffer.byteLength(serialized) / 1024).toFixed(1) + ' KiB');
}

function getCurrentCommitInfo() {
  try {
    const sha = execSync('git rev-parse --short HEAD', { cwd: repoRoot }).toString('utf8').trim();
    const fullSha = execSync('git rev-parse HEAD', { cwd: repoRoot }).toString('utf8').trim();
    const date = execSync('git log -1 --format=%cd --date=short', { cwd: repoRoot }).toString('utf8').trim();
    return { sha, fullSha, date };
  } catch (e) {
    return { sha: 'unknown', fullSha: '', date: new Date().toISOString().slice(0, 10) };
  }
}

const SHIP_FONT_ALIASES = {
  'customizedn1starfighter': 'nabooroyaln1starfighter',
  'cr90corelliancorvette': 'cr90corvette',
  'yt2400lightfreighter2023': 'yt2400lightfreighter',
  'tieininterceptor': 'tieinterceptor'
};

const SLOT_TO_ICON_KEY = {
  'astromech': 'astromech',
  'cannon': 'cannon',
  'cargo': 'cargo',
  'command': 'command',
  'configuration': 'config',
  'crew': 'crew',
  'device': 'device',
  'force power': 'forcepower',
  'force-power': 'forcepower',
  'forcepower': 'forcepower',
  'gunner': 'gunner',
  'hardpoint': 'hardpoint',
  'hyperdrive': 'cargo',
  'illicit': 'illicit',
  'missile': 'missile',
  'modification': 'modification',
  'payload': 'device',
  'sensor': 'sensor',
  'tactical relay': 'tacticalrelay',
  'tactical-relay': 'tacticalrelay',
  'tacticalrelay': 'tacticalrelay',
  'talent': 'talent',
  'team': 'team',
  'tech': 'tech',
  'title': 'title',
  'torpedo': 'torpedo',
  'turret': 'turret'
};

function collectReleaseHistory(archive) {
  const untraced = [];
  const formatMoves = {};
  for (let i = 1; i < archive.tags.length; i++) {
    const from = archive.tags[i - 1];
    const to = archive.tags[i];
    for (const { key, before, after, changes } of Object.values(compare(archive, from, to))) {
      for (const change of changes) {
        if (!change.commit) untraced.push(to + '/' + key + '/' + change.field);
      }
      // Upstream 2.x had no Legacy flags. The first 3.x snapshot establishes eligibility.
      if (from.startsWith('2.') || !before || !after || isLoadoutOnly(before) || isLoadoutOnly(after)) continue;
      const edits = changes.filter(change => change.type === 'format');
      if (!edits.length) continue;
      (formatMoves[key] ||= []).unshift({
        from, to, before: availableFormats(before).map(format => format.label),
        changes: edits.map(({ field, label, commit }) => ({ label, added: after[field], commit }))
      });
    }
  }
  return { formatMoves, untraced };
}

function reportCoverage(dataset, untraced, history, fallbackMonths, upgradeIds) {
  const { pilots, upgrades, releaseTags, summaryChanges } = dataset;
  const cards = [...pilots, ...upgrades];
  const missing = cards.filter(c => c.cost == null).map(c => c.key);
  const noHistory = cards.filter(c => !history[c.key]).map(c => c.key);
  const unresolved = new Set(pilots.flatMap(p => p.standardLoadout || []).filter(id => !upgradeIds.has(id)));
  const stored = Object.values(fallbackMonths).flat().length;
  console.log('Release tags:', releaseTags.length, '· Prices attributed to a cycle instead of its tag or baseline:', stored);
  for (const [label, ids] of [
    ['Missing current prices', missing], ['Priced cards without history', noHistory],
    ['Unresolved loadout upgrade IDs', [...unresolved]], ['Untraced release fields', untraced]
  ]) {
    console.log(label + ':', ids.length, ids.slice(0, 5).join(', '));
  }
  const recent = summaryChanges.flatMap(card => card.changes).filter(change => !change.commit);
  if (recent.length) console.warn('Recent edits without a confirmed source:', recent.length);
}

function buildData() {
  console.log('Building dataset for GitHub Pages...');

  const manifestPath = path.join(repoRoot, 'data', 'manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'package.json'), 'utf8'));

  const tags = getReleaseTags();
  const snapshot = createSnapshotReader({ forCalendar: true });
  const { currTag, prevTag, pointsCycleTag, balanceFrom, releaseTags, cycles } =
    getReleasePlan(tags, manifest.version, { snapshot });
  if (!releaseTags.includes(balanceFrom) || !releaseTags.includes(cycles.at(-1).tag)) {
    throw new Error('Missing balance tags. Fetch the full history and tags before generating Pages.');
  }
  const commitInfo = getCurrentCommitInfo();

  console.log(`Current version: ${pkg.version}, Latest tag: ${currTag}, Previous tag: ${prevTag}`);
  console.log('Latest balance:', cycles[0].month, pointsCycleTag, '· Previous balance:', balanceFrom);

  // Load font mappings
  const shipsMapPath = path.join(repoRoot, 'data', 'fonts', 'ships-map.json');
  const iconsMapPath = path.join(repoRoot, 'data', 'fonts', 'icons-map.json');
  const colorsPath = path.join(repoRoot, 'data', 'colors.json');
  let shipsMap = {};
  let iconsMap = {};
  let colors = {};
  if (fs.existsSync(shipsMapPath)) {
    shipsMap = JSON.parse(fs.readFileSync(shipsMapPath, 'utf8')).ships || {};
  }
  if (fs.existsSync(iconsMapPath)) {
    iconsMap = JSON.parse(fs.readFileSync(iconsMapPath, 'utf8')).icons || {};
  }
  if (fs.existsSync(colorsPath)) {
    colors = JSON.parse(fs.readFileSync(colorsPath, 'utf8'));
  }

  const archive = buildArchive(currTag === 'HEAD' ? [...releaseTags, 'HEAD'] : releaseTags);
  const releaseChanges = compare(archive, prevTag, currTag);
  const details = { cards: {}, ships: {} };

  // Load Retrospective points history baseline
  const historyPath = path.join(repoRoot, 'data', 'retrospective', 'points_history.json');
  let pointsHistory = {};
  if (fs.existsSync(historyPath)) {
    pointsHistory = JSON.parse(fs.readFileSync(historyPath, 'utf8'));
  }

  // Load Ships
  const ships = {};
  const pilots = [];

  manifest.pilots.forEach(f => {
    const faction = f.faction;
    f.ships.forEach(shipFile => {
      const shipData = JSON.parse(fs.readFileSync(path.join(repoRoot, shipFile), 'utf8'));
      const fontKey = SHIP_FONT_ALIASES[shipData.xws] || shipData.xws.replace(/[^a-z0-9]/g, '');
      const shipGlyph = shipsMap[fontKey] || shipsMap[shipData.xws] || '';

      if (!ships[shipData.xws]) {
        details.ships[shipData.xws] = { dial: shipData.dial || [], actions: shipData.actions || [] };
        ships[shipData.xws] = {
          name: shipData.name,
          xws: shipData.xws,
          size: shipData.size,
          stats: shipData.stats || [],
          fontGlyph: shipGlyph,
          faction
        };
      }

      shipData.pilots.forEach(p => {
        const key = `pilot:${p.xws}`;
        const cardChanges = releaseChanges[key];

        const currentPointsStr = formatCostVal(p.cost);

        let prevPointsStr = '-';
        let diff = null;

        if (cardChanges) {
          const costChange = cardChanges.changes.find(c => c.type === 'cost');
          if (costChange) {
            prevPointsStr = costChange.oldFormatted;
            diff = costChange.diff;
          }
        }

        details.cards[key] = {
          image: p.image || p.artwork || '',
          shipAbility: p.shipAbility || null,
          shipActions: p.shipActions
        };
        pilots.push({
          key,
          xws: p.xws,
          name: p.name,
          caption: p.caption || '',
          initiative: p.initiative,
          limited: p.limited,
          cost: p.cost,
          pointsFormatted: currentPointsStr,
          prevPoints: prevPointsStr,
          diff,
          slots: p.slots || [],
          standardLoadout: p.standardLoadout || null,
          standard: Boolean(p.standard),
          wildspace: Boolean(p.wildspace),
          epic: Boolean(p.epic),
          keywords: p.keywords || [],
          ability: p.ability || p.text || '',
          shipName: shipData.name,
          shipXws: shipData.xws,
          shipSize: shipData.size,
          shipFontGlyph: shipGlyph,
          faction,
          history: {}
        });
      });
    });
  });

function getUpgradeFactions(upgrade) {
  if (!upgrade || !upgrade.restrictions || !Array.isArray(upgrade.restrictions)) {
    return [];
  }
  const factions = new Set();
  upgrade.restrictions.forEach(r => {
    if (r.factions && Array.isArray(r.factions)) {
      r.factions.forEach(f => {
        if (typeof f === 'string') factions.add(f.toLowerCase().trim());
      });
    }
  });
  return Array.from(factions);
}

  // Load Upgrades
  const upgrades = [];
  const upgradeIds = new Set();
  manifest.upgrades.forEach(upFile => {
    const upList = JSON.parse(fs.readFileSync(path.join(repoRoot, upFile), 'utf8'));
    const defaultType = path.basename(upFile, '.json');

    upList.forEach(u => {
      // Keep every ID for pilot references, but only list separately priced upgrades.
      upgradeIds.add(u.xws);
      if (isLoadoutOnly(u)) return;
      const key = `upgrade:${u.xws}`;
      const cardChanges = releaseChanges[key];

      const currentPointsStr = formatCostVal(u.cost);

      let prevPointsStr = '-';
      let diff = null;

      if (cardChanges) {
        const costChange = cardChanges.changes.find(c => c.type === 'cost');
        if (costChange) {
          prevPointsStr = costChange.oldFormatted;
          diff = costChange.diff;
        }
      }

      const side = (u.sides && u.sides[0]) || {};
      const slotType = side.type || defaultType;
      const normalizedSlotType = slotType.toLowerCase().replace(/[^a-z]/g, '');
      const iconKey = SLOT_TO_ICON_KEY[normalizedSlotType] || normalizedSlotType;
      const slotGlyph = iconsMap[iconKey] || '';

      details.cards[key] = { image: side.image || side.artwork || '' };
      upgrades.push({
        key,
        xws: u.xws,
        name: u.name,
        limited: u.limited,
        cost: u.cost,
        pointsFormatted: currentPointsStr,
        prevPoints: prevPointsStr,
        diff,
        type: slotType,
        slotFontGlyph: slotGlyph,
        slots: side.slots || [slotType],
        restrictions: u.restrictions || [],
        factions: getUpgradeFactions(u),
        keywords: u.keywords || [],
        standard: Boolean(u.standard),
        wildspace: Boolean(u.wildspace),
        epic: Boolean(u.epic),
        standardLoadoutOnly: Boolean(u.standardLoadoutOnly),
        ability: side.ability || side.text || '',
        history: {}
      });
    });
  });

  const standardCycleOrder = cycles.map(c => c.label);
  const cardsByKey = new Map([...pilots, ...upgrades].map(card => [card.key, card]));
  // The live catalog only lists existing cards. Removed cards remain in release comparisons.
  const allChangedCards = Object.values(releaseChanges)
    .filter(change => change.after && !isLoadoutOnly(change.after))
    .map(({ key, xws, kind, type, changes }) => {
      const card = cardsByKey.get(key);
      if (!card) throw new Error('Missing changed card ' + key + ' in ' + manifest.version);
      return { key, name: card.name, xws, kind, type, prevPoints: card.prevPoints, diff: card.diff, changes };
    });

  const dataset = {
    meta: {
      title: `X-Wing 2.0 Legacy Points Reference`,
      version: pkg.version,
      generatedAt: new Date().toISOString(),
      commit: commitInfo,
      repoUrl: 'https://github.com/SogeMoge/xwing-data2-legacy',
      latestTag: currTag,
      previousTag: prevTag,
      pointsCycleTag,
      balanceFrom
    },
    colors,
    factions: [
      { id: 'all', name: 'All Factions', color: '#888888' },
      {
        id: 'rebelalliance',
        name: 'Rebel Alliance',
        color: (colors.factions && colors.factions.rebelalliance && colors.factions.rebelalliance.color) || (colors.componentMapping && colors.componentMapping.tabRebel) || '#cb120e',
        fontGlyph: (colors.factions && colors.factions.rebelalliance && colors.factions.rebelalliance.glyph) || iconsMap['rebel'] || '!'
      },
      {
        id: 'galacticempire',
        name: 'Galactic Empire',
        color: (colors.factions && colors.factions.galacticempire && colors.factions.galacticempire.color) || (colors.componentMapping && colors.componentMapping.tabEmpire) || '#d6d6dd',
        fontGlyph: (colors.factions && colors.factions.galacticempire && colors.factions.galacticempire.glyph) || iconsMap['empire'] || '@'
      },
      {
        id: 'scumandvillainy',
        name: 'Scum & Villainy',
        color: (colors.factions && colors.factions.scumandvillainy && colors.factions.scumandvillainy.color) || (colors.componentMapping && colors.componentMapping.tabScum) || '#f4d118',
        fontGlyph: (colors.factions && colors.factions.scumandvillainy && colors.factions.scumandvillainy.glyph) || iconsMap['scum'] || '#'
      },
      {
        id: 'resistance',
        name: 'Resistance',
        color: (colors.factions && colors.factions.resistance && colors.factions.resistance.color) || (colors.componentMapping && colors.componentMapping.tabResistance) || '#d87325',
        fontGlyph: (colors.factions && colors.factions.resistance && colors.factions.resistance.glyph) || iconsMap['rebel'] || '!'
      },
      {
        id: 'firstorder',
        name: 'First Order',
        color: (colors.factions && colors.factions.firstorder && colors.factions.firstorder.color) || (colors.componentMapping && colors.componentMapping.tabFirstOrder) || '#b42828',
        fontGlyph: (colors.factions && colors.factions.firstorder && colors.factions.firstorder.glyph) || iconsMap['firstorder'] || '+'
      },
      {
        id: 'galacticrepublic',
        name: 'Galactic Republic',
        color: (colors.factions && colors.factions.galacticrepublic && colors.factions.galacticrepublic.color) || (colors.componentMapping && colors.componentMapping.tabRepublic) || '#4faddd',
        fontGlyph: (colors.factions && colors.factions.galacticrepublic && colors.factions.galacticrepublic.glyph) || iconsMap['republic'] || '/'
      },
      {
        id: 'separatistalliance',
        name: 'Separatist Alliance',
        color: (colors.factions && colors.factions.separatistalliance && colors.factions.separatistalliance.color) || (colors.componentMapping && colors.componentMapping.tabSeparatist) || '#337ab7',
        fontGlyph: (colors.factions && colors.factions.separatistalliance && colors.factions.separatistalliance.glyph) || iconsMap['separatists'] || '.'
      },
      {
        id: 'upgrades',
        name: 'Generic Upgrades',
        color: '#38bdf8',
        fontGlyph: iconsMap['modification'] || 'm'
      }
    ],
    fonts: {
      icons: iconsMap,
      ships: shipsMap
    },
    historyCycles: standardCycleOrder,
    cycles,
    releaseTags,
    summaryChanges: allChangedCards,
    pilots,
    upgrades,
    ships
  };

  writeBundle('data', 'XWING_DATA', dataset);
  writeBundle('details', 'XWING_DETAILS', details);
  writeBundle('releases-archive', 'XWING_RELEASES', archive);

  // Build partitioned retrospective history dataset
  const historyMap = {};
  const fallbackMonths = {};
  const readPoints = createPointsReader(snapshot, cycles);
  for (const key of cardsByKey.keys()) {
    const previous = pointsHistory[key]?.pointsHistory || {};
    const { points, fallbackMonths: months } = readPoints(key, previous);
    if (Object.keys(points).length) historyMap[key] = points;
    if (months.length) fallbackMonths[key] = months;
  }

  const { formatMoves, untraced } = collectReleaseHistory(archive);
  const historyDataset = {
    meta: {
      title: 'X-Wing 2.0 Legacy Retrospective Points History',
      version: pkg.version,
      generatedAt: new Date().toISOString(),
      cycles: standardCycleOrder,
      totalCards: Object.keys(historyMap).length
    },
    formatMoves,
    fallbackMonths,
    history: historyMap
  };

  writeBundle('history', 'XWING_HISTORY', historyDataset);
  reportCoverage(dataset, untraced, historyMap, fallbackMonths, upgradeIds);
  return dataset;
}

module.exports = { buildData, collectReleaseHistory };

if (require.main === module) {
  buildData();
}
