const { isDeepStrictEqual } = require('node:util');
const { previousMinorTag } = require('../docs/releases');
const { git: runGit, createSnapshotReader } = require('./release-snapshots');

// Newest first. Unversioned columns survive only in the repository's retrospective.
function cycle(month, tag = null, baselineTag) {
  const date = new Date(month + '-01T00:00:00Z');
  const label = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  return { month, label, tag, ...(baselineTag && { baselineTag }) };
}

// Releases before the dated points reports include backfills and upstream tags.
const historicalCycles = [
  cycle('2025-12', '3.9.0'),
  cycle('2025-03', '3.6.0'),
  cycle('2024-09', '3.5.0'),
  cycle('2024-03', '3.2.0'),
  cycle('2023-09', '3.0.0'),
  cycle('2023-03'),
  cycle('2022-12', null, '2.5.3'),
  cycle('2022-10'),
  cycle('2022-09'),
  cycle('2022-05'),
  cycle('2022-04'),
  cycle('2021-09', '2.4.0')
];

function byVersion(a, b) {
  const x = a.split('.').map(Number);
  const y = b.split('.').map(Number);
  return x[0] - y[0] || x[1] - y[1] || x[2] - y[2];
}

function getReleaseWindow(tags, version) {
  const releaseTags = tags.filter(t => /^\d+\.\d+\.\d+$/.test(t) &&
    byVersion(t, historicalCycles.at(-1).tag) >= 0 && byVersion(t, version) <= 0).sort(byVersion);
  const tagged = releaseTags.at(-1) === version;
  const currTag = tagged ? version : 'HEAD';
  const prevTag = previousMinorTag(releaseTags, version) || currTag;
  return { releaseTags, currTag, prevTag };
}

function balanceMonth(from, to, snapshot, git) {
  // Only newly added reports count. A correction to an older report cannot date a new release.
  const added = git('diff', '--name-only', '--no-renames', '--diff-filter=A', from, to, '--', 'changelog');
  const reports = [...added.matchAll(/^changelog\/(\d{4}-(?:0[1-9]|1[0-2]))-points-update\.md$/gm)];
  if (reports.length > 1) throw new Error('Multiple points reports between ' + from + ' and ' + to);
  if (reports.length) return reports[0][1];

  const before = snapshot(from);
  for (const [key, card] of snapshot(to)) {
    if (!isDeepStrictEqual(before.get(key), card)) {
      return git('log', '-1', '--format=%cs', to).slice(0, 7);
    }
  }
  return null;
}

function applyPatchPrices(cycle, from, to, snapshot) {
  const before = snapshot(from);
  const original = snapshot(cycle.tag);
  for (const [key, card] of snapshot(to)) {
    const oldCost = before.get(key)?.cost;
    // Keep the balance roster and the source of every untouched price.
    if (original.get(key)?.cost == null || oldCost == null || card.cost == null) continue;
    if (formatCost(oldCost) !== formatCost(card.cost)) {
      (cycle.corrections ||= {})[key] = to;
    }
  }
}

function getReleasePlan(tags, version, { snapshot = createSnapshotReader({ forCalendar: true }), git = runGit } = {}) {
  const { releaseTags, currTag, prevTag } = getReleaseWindow(tags, version);
  const calendar = new Map(historicalCycles.filter(c => !c.tag || byVersion(c.tag, version) <= 0)
    .map(c => [c.month, { ...c }]));
  let current = calendar.get(historicalCycles[0].month);
  const refs = currTag === 'HEAD' ? [...releaseTags, 'HEAD'] : releaseTags;
  for (let i = 1; i < refs.length; i++) {
    const to = refs[i];
    const number = to === 'HEAD' ? version : to;
    if (byVersion(number, historicalCycles[0].tag) <= 0) continue;
    const from = refs[i - 1];
    if (!number.endsWith('.0')) {
      applyPatchPrices(current, from, to, snapshot);
      continue;
    }
    const month = balanceMonth(from, to, snapshot, git);
    if (month && month > historicalCycles[0].month) {
      const next = cycle(month, to);
      calendar.set(month, next);
      if (month >= current.month) current = next;
    }
  }
  const cycles = [...calendar.values()].sort((a, b) => b.month.localeCompare(a.month));
  const active = cycles.filter(c => c.tag);
  const pointsCycleTag = active[0]?.tag || currTag;
  const balanceFrom = active[1]?.tag || prevTag;
  return { releaseTags, currTag, prevTag, pointsCycleTag, balanceFrom, cycles };
}

function formatCost(cost) {
  if (cost === undefined || cost === null) return null;
  if (typeof cost === 'number' || typeof cost === 'string') return String(cost);
  if (typeof cost === 'object') {
    if (cost.value !== undefined) return String(cost.value);
    if (cost.variable) {
      if (cost.values && typeof cost.values === 'object') {
        const keys = Object.keys(cost.values);
        if (cost.variable === 'size') {
          const sizes = ['Small', 'Medium', 'Large', 'Huge'];
          keys.sort((a, b) => sizes.indexOf(a) - sizes.indexOf(b));
        }
        const pairs = keys.map(k => k + '=' + cost.values[k]).join(' / ');
        return `${cost.variable} ${pairs}`;
      }
      return String(cost.variable);
    }
  }
  return null;
}

// Resolve each price independently. A stored fallback must never be shown as Git evidence.
function createPointsReader(snapshot, calendar) {
  const labels = new Set(calendar.map(c => c.label));
  const sources = calendar.map(({ label, month, tag, baselineTag, corrections }) => ({
    label, month, corrections, cards: tag || baselineTag ? snapshot(tag || baselineTag) : null
  }));
  return (key, previous = {}) => {
    const points = {};
    for (const [raw, value] of Object.entries(previous)) {
      if (value == null || ['', '-', '—'].includes(String(value).trim())) continue;
      const label = raw.trim().replace(/^Sept /, 'Sep ');
      if (!labels.has(label)) throw new Error('Unknown update cycle ' + label + ' for ' + key);
      points[label] = value;
    }
    const fallbackMonths = [];
    for (const { label, month, cards, corrections } of sources) {
      const correction = corrections?.[key];
      const card = correction ? snapshot(correction).get(key) : cards?.get(key);
      const cost = formatCost(card?.cost);
      if (cost !== null) points[label] = cost;
      else if (card?.standardLoadoutOnly) delete points[label];
      else if (cards && points[label] != null) fallbackMonths.push(month);
    }
    return { points, fallbackMonths };
  };
}

module.exports = { getReleaseWindow, getReleasePlan, createPointsReader };
