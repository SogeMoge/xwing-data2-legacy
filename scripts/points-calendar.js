// Newest first. Unversioned columns survive only in the repository's retrospective.
function cycle(month, tag = null, baselineTag) {
  const date = new Date(month + '-01T00:00:00Z');
  const label = date.toLocaleDateString('en-US', { month: 'short', year: '2-digit', timeZone: 'UTC' });
  return { month, label, tag, ...(baselineTag && { baselineTag }) };
}

const cycles = [
  cycle('2026-09', '3.11.0'),
  cycle('2026-03', '3.10.0'),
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

function getReleasePlan(tags, version, calendar = cycles) {
  const releaseTags = tags.filter(t => /^\d+\.\d+\.\d+$/.test(t) &&
    byVersion(t, calendar.at(-1).tag) >= 0 && byVersion(t, version) <= 0).sort(byVersion);
  const tagged = releaseTags.at(-1) === version;
  const currTag = tagged ? version : 'HEAD';
  // Keep the entire current minor series visible, including in an untagged preview.
  const series = version.slice(0, version.lastIndexOf('.') + 1);
  const prevTag = releaseTags.findLast(tag => !tag.startsWith(series))
    || releaseTags.at(tagged ? -2 : -1) || currTag;
  const visible = calendar.filter(c => !c.tag || byVersion(c.tag, version) <= 0)
    .map(c => c.tag === version ? { ...c, tag: currTag } : c);
  const active = visible.filter(c => c.tag);
  const pointsCycleTag = active[0]?.tag || currTag;
  const balanceFrom = active[1]?.tag || prevTag;
  return { releaseTags, currTag, prevTag, pointsCycleTag, balanceFrom, cycles: visible };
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
function createPointsReader(snapshot, calendar = cycles) {
  const labels = new Set(calendar.map(c => c.label));
  const sources = calendar.map(({ label, month, tag, baselineTag }) => ({
    label, month, cards: tag || baselineTag ? snapshot(tag || baselineTag) : null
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
    for (const { label, month, cards } of sources) {
      const card = cards?.get(key);
      const cost = formatCost(card?.cost);
      if (cost !== null) points[label] = cost;
      else if (card?.standardLoadoutOnly) delete points[label];
      else if (cards && points[label] != null) fallbackMonths.push(month);
    }
    return { points, fallbackMonths };
  };
}

module.exports = { cycles, getReleasePlan, createPointsReader };
