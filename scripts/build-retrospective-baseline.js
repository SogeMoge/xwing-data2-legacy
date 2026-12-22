const { createSnapshotReader, releaseTags } = require('./release-snapshots');
const fs = require('fs');
const path = require('path');
const { createPointsReader, getReleasePlan } = require('./points-calendar');

const repoRoot = path.resolve(__dirname, '..');

/**
 * Retrospective Baseline Builder for X-Wing 2.0 Legacy
 *
 * NOTE: The Google Sheet is used ONLY for visual reference and MUST NOT be used
 * as a data source. All points data and card definitions MUST be derived
 * exclusively from xwing-data2-legacy repository files and git release tags.
 */

const currentHistoryPath = path.join(repoRoot, 'data', 'retrospective', 'points_history.json');
const currentHistory = fs.existsSync(currentHistoryPath)
  ? JSON.parse(fs.readFileSync(currentHistoryPath, 'utf8')) : {};

// Load active database manifest
const activeManifestPath = path.join(repoRoot, 'data', 'manifest.json');
const activeManifest = JSON.parse(fs.readFileSync(activeManifestPath, 'utf8'));
const snapshot = createSnapshotReader({ forCalendar: true });
const { cycles } = getReleasePlan(releaseTags(), activeManifest.version, { snapshot });
const readPoints = createPointsReader(snapshot, cycles);

const finalHistory = {};

// 1. Process Pilots strictly from data/pilots
activeManifest.pilots.forEach(f => {
  f.ships.forEach(sRel => {
    const ship = JSON.parse(fs.readFileSync(path.join(repoRoot, sRel), 'utf8'));
    ship.pilots.forEach(p => {
      const key = `pilot:${p.xws}`;
      const { points: pts } = readPoints(key, currentHistory[key]?.pointsHistory);
      finalHistory[key] = {
        key,
        xws: p.xws,
        cardType: 'pilot',
        tab: f.faction,
        name: p.name,
        sheetName: p.name,
        type: ship.name,
        format: p.standard ? 'Standard' : (p.wildspace ? 'Wild Space' : (p.epic ? 'Epic' : '')),
        upgradeBar: (p.slots || []).join(', '),
        restrictions: '',
        keywords: (p.keywords || []).join(', '),
        pointsHistory: pts
      };
    });
  });
});

// 2. Process Upgrades strictly from data/upgrades
activeManifest.upgrades.forEach(uRel => {
  const upList = JSON.parse(fs.readFileSync(path.join(repoRoot, uRel), 'utf8'));
  const defaultSlot = path.basename(uRel, '.json');
  upList.forEach(u => {
    const key = `upgrade:${u.xws}`;
    const side = (u.sides && u.sides[0]) || {};
    const { points: pts } = readPoints(key, currentHistory[key]?.pointsHistory);
    finalHistory[key] = {
      key,
      xws: u.xws,
      cardType: 'upgrade',
      tab: 'Generic upgrades',
      name: u.name,
      sheetName: u.name,
      type: side.type || defaultSlot,
      format: u.standard ? 'Standard' : (u.wildspace ? 'Wild Space' : (u.epic ? 'Epic' : '')),
      upgradeBar: '',
      restrictions: (u.restrictions || []).map(r => JSON.stringify(r)).join('; '),
      keywords: (u.keywords || []).join(', '),
      pointsHistory: pts
    };
  });
});

const outDir = path.join(repoRoot, 'data', 'retrospective');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

fs.writeFileSync(currentHistoryPath, JSON.stringify(finalHistory, null, 2), 'utf8');
console.log(`Saved retrospective history for ${Object.keys(finalHistory).length} cards to ${currentHistoryPath}`);
