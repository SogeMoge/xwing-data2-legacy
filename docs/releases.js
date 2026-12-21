// Shared by the static comparison view and the Pages generator.
const XWingReleases = (() => {
  // Tags are sorted oldest first and capped at the requested version.
  function previousMinorTag(tags, version = tags.at(-1)) {
    if (!version) return;
    const series = version.slice(0, version.lastIndexOf('.') + 1);
    return tags.findLast(tag => !tag.startsWith(series))
      || tags.at(tags.at(-1) === version ? -2 : -1);
  }

  function formatCostVal(cost) {
    if (typeof cost === 'number') return String(cost);
    if (!cost) return '-';
    if (typeof cost.value === 'number') return String(cost.value);
    if (cost.variable === 'size' && cost.values) {
      const sizes = ['Small', 'Medium', 'Large', 'Huge']
        .filter(size => cost.values[size] !== undefined)
        .map(size => `${size[0]}:${cost.values[size]}`);
      return `Base Size (${sizes.join(', ')})`;
    }
    if (cost.variable === 'initiative' && cost.values) {
      return `Initiative (${Object.entries(cost.values).map(([k, v]) => `${k}:${v}`).join(', ')})`;
    }
    if (cost.variable === 'agility' && cost.values) {
      return `Agility (${Object.entries(cost.values).map(([k, v]) => `${k}:${v}`).join(', ')})`;
    }
    return JSON.stringify(cost);
  }

  function formatValue(value) {
    if (value == null || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'Yes' : 'No';
    if (Array.isArray(value)) return value.map(formatValue).join(', ') || '—';
    if (typeof value === 'object') {
      return Object.entries(value).map(([k, v]) => k + ': ' + formatValue(v)).join(' · ');
    }
    return String(value);
  }

  const labels = {
    type: 'Chassis / type', slots: 'Upgrade slots', standardLoadout: 'Standard loadout',
    standardLoadoutOnly: 'Loadout only', wildspace: 'Wild Space', shipAbility: 'Ship ability',
    reverse: 'Other sides', grants: 'Grants', limited: 'Limited'
  };

  function describe(field, before, after, commit) {
    if (field === 'card') {
      const type = after ? 'added' : 'removed';
      return { type, field, summary: after ? 'Card added' : 'Card removed', commit };
    }
    const label = labels[field] || field[0].toUpperCase() + field.slice(1);
    const isCost = field === 'cost';
    const oldValue = before[field];
    const newValue = after[field];
    const format = isCost ? formatCostVal : formatValue;
    const type = ['standard', 'wildspace', 'epic'].includes(field) ? 'format' : field;
    const change = {
      field, type, label: isCost ? 'Points' : label, commit,
      oldFormatted: format(oldValue), newFormatted: format(newValue),
      summary: label + ' updated'
    };
    if (isCost) {
      change.diff = typeof oldValue === 'number' && typeof newValue === 'number' ? newValue - oldValue : null;
      change.summary = 'Points ' + change.oldFormatted + ' → ' + change.newFormatted;
    } else if (type === 'format') {
      change.summary = (newValue ? 'Added to ' : 'Removed from ') + label;
    }
    return change;
  }

  // Always report changes introduced by the newer release, even for legacy links.
  function compare(archive, from, to) {
    const start = archive.tags.indexOf(from);
    const end = archive.tags.indexOf(to);
    if (start < 0 || end < 0) throw new Error('Unknown release');
    const result = {};
    if (start === end) return result;
    const lo = Math.min(start, end);
    const hi = Math.max(start, end);
    for (const [key, events] of Object.entries(archive.cards)) {
      let before = null;
      let after = null;
      const sources = {};
      for (const { at, set, sources: edits } of events) {
        if (at > hi) break;
        after = set ? { ...after, ...set } : null;
        if (at <= lo) before = after;
        else {
          if (edits?.card) {
            for (const field of Object.keys(sources)) delete sources[field];
          }
          Object.assign(sources, edits);
        }
      }
      if (before === after) continue;
      const fields = !before || !after ? ['card'] :
        [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(field =>
          JSON.stringify(before[field] ?? null) !== JSON.stringify(after[field] ?? null));
      if (!fields.length) continue;
      const [kind, xws] = key.split(':');
      const { name, type, faction } = after || before;
      const changes = fields.map(field => describe(field, before, after,
        archive.commits[sources[field] || sources.card]));
      result[key] = { key, kind, xws, name, type, faction, before, after, changes };
    }
    return result;
  }

  return { compare, formatCostVal, previousMinorTag };
})();

if (typeof module !== 'undefined') module.exports = XWingReleases;
