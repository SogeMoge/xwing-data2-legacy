const { execFileSync } = require('child_process');
const path = require('path');

const options = { cwd: path.resolve(__dirname, '..'), maxBuffer: 64 * 1024 * 1024 };
function git(...args) {
  return execFileSync('git', args, { ...options, encoding: 'utf8' }).trim();
}

// The Legacy fork contains these commits but not the tag refs from xwingtmg/xwing-data2.
// Resolve them locally so a full clone and a checkout with upstream tags agree.
const upstreamTags = new Map([
  ['2.4.0', '807f24ef156088732f130bb7fa25e48bc4f78a4a'],
  ['2.4.1', '0db149b758e9cef4e2d33e8fe0745e73fdbc9419'],
  ['2.4.2', 'e445a9d966fb7113957becd84ab9450be822ca62'],
  ['2.5.0', 'b4764d74c67c5f0f3f6f9ec72a7152b9a389cf9c'],
  ['2.5.1', '012fbc69b4b5373e50c39d5220693ed3f88a4815'],
  ['2.5.2', '8b16e1a26a4ab35d0995302cf101188e5aa624a5'],
  ['2.5.3', '23a402715f239a433a2d6bd6c3a1c4fa4c87799f']
]);

function releaseRef(tag) {
  return upstreamTags.get(tag) || tag;
}

function releaseTags(local = git('tag', '--merged', 'HEAD').split('\n')) {
  if (git('rev-parse', '--is-shallow-repository') === 'true') {
    throw new Error('Pages requires a full Git checkout with tags.');
  }
  const tags = new Set(local);
  const lastUpstream = releaseRef('2.5.3');
  if (git('merge-base', lastUpstream, 'HEAD') === lastUpstream) {
    for (const tag of upstreamTags.keys()) tags.add(tag);
  }
  return [...tags];
}

// Normalize key order, preserve repeated slots and ordered multi-sided cards.
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
}

function normalize(card, ship) {
  const face = ship ? card : card.sides[0];
  const result = {
    name: card.name, type: ship ? ship.name : face.type,
    cost: card.cost?.value ?? card.cost ?? null,
    limited: card.limited ?? 0,
    standard: !!card.standard, wildspace: !!card.wildspace, epic: !!card.epic,
    keywords: [...(card.keywords || [])].sort(),
    slots: [...(face.slots || [])].sort(),
    ability: face.ability || face.text || ''
  };
  if (ship) {
    Object.assign(result, {
      faction: ship.faction.toLowerCase().replace(/[^a-z]/g, '').replace('scumvillainy', 'scumandvillainy'),
      initiative: card.initiative, caption: card.caption || '',
      standardLoadout: card.standardLoadout || []
    });
  } else {
    Object.assign(result, {
      restrictions: card.restrictions || [],
      standardLoadoutOnly: !!card.standardLoadoutOnly,
      reverse: card.sides.slice(1).map(({ image, artwork, alt, ...side }) => side)
    });
  }
  for (const field of ['charges', 'force', 'shipAbility', 'shipActions', 'shipStats', 'engagement',
    'conditions', 'grants', 'actions', 'attack', 'device']) {
    if (face[field] != null) result[field] = face[field];
  }
  return canonical(result);
}

// A few pre-format commits used trailing commas. Leave quoted text untouched.
function parseIntermediate(text) {
  const cleaned = text.replace(/"(?:[^"\\]|\\.)*"|,(?=\s*[}\]])/g, token => token === ',' ? '' : token);
  try {
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

// Read each unique Git blob once. Batch lengths are bytes, including for non-ASCII names.
function loadBlobs(ids, cache, nonstandard, forCalendar) {
  if (!ids.length) return;
  const bytes = execFileSync('git', ['cat-file', '--batch'], { ...options, input: ids.join('\n') + '\n' });
  let pos = 0;
  for (const id of ids) {
    const end = bytes.indexOf(10, pos);
    const [sha, type, length] = bytes.toString('ascii', pos, end).split(' ');
    if (sha !== id || type !== 'blob') throw new Error('Missing Git blob ' + id);
    pos = end + 1;
    const body = bytes.toString('utf8', pos, pos + Number(length));
    pos += Number(length) + 1;
    let raw;
    try {
      raw = JSON.parse(body);
    } catch (error) {
      nonstandard.add(id);
      raw = parseIntermediate(body);
      if (!raw) {
        // A missing comma between fields can break the document while leaving
        // individual XWS properties intact. Only use these for upgrade membership.
        const ids = [...body.matchAll(/^\s*"xws"\s*:\s*"([a-z0-9-]+)"\s*,?\s*$/gm)].map(m => m[1]);
        const complete = ids.length > 0 && ids.length === (body.match(/"xws"\s*:/g) || []).length;
        cache.set(id, { ids, complete });
        continue;
      }
    }
    if (Array.isArray(raw)) {
      cache.set(id, raw.map(u => {
        const card = normalize(u);
        if (forCalendar) card.faceRestrictions = u.sides[0].restrictions || [];
        return ['upgrade:' + u.xws, card];
      }));
    } else if (raw.upgrades && raw.pilots) {
      cache.set(id, [...raw.pilots.flatMap(f => f.ships), ...raw.upgrades]);
    } else {
      const entries = raw.pilots.map(p => ['pilot:' + p.xws, normalize(p, raw)]);
      // Check chassis changes once per ship without adding ship rows to the card archive.
      if (forCalendar) {
        const { faction, xws, size, stats, dial, actions } = raw;
        entries.push(['ship:' + faction + ':' + xws, { size, stats, dial, actions }]);
      }
      cache.set(id, entries);
    }
  }
}

function createSnapshotReader({ forCalendar = false } = {}) {
  const blobs = new Map();
  const nonstandard = new Set();
  const snapshots = new Map();
  function read(ref) {
    const tree = git('ls-tree', '-r', ref, '--', 'data/manifest.json', 'data/pilots', 'data/upgrades');
    const files = Object.fromEntries(tree.split('\n').map(line => {
      const [info, filename] = line.split('\t');
      return [filename, info.split(' ')[2]];
    }));
    const manifest = files['data/manifest.json'];
    if (!blobs.has(manifest)) loadBlobs([manifest], blobs, nonstandard);
    const paths = blobs.get(manifest);
    if (!paths || nonstandard.has(manifest)) throw new Error('Invalid manifest at ' + ref);
    const ids = new Set();
    for (const file of paths) {
      if (!files[file]) throw new Error('Missing ' + file + ' in ' + ref);
      ids.add(files[file]);
    }
    loadBlobs([...ids].filter(id => !blobs.has(id)), blobs, nonstandard, forCalendar);
    const cards = new Map();
    const invalidFiles = paths.filter(file => nonstandard.has(files[file]));
    const unreadable = new Set();
    const partialUpgrades = new Set();
    for (const file of paths) {
      const entries = blobs.get(files[file]);
      if (Array.isArray(entries)) {
        for (const [key, record] of entries) cards.set(key, record);
      } else if (file.startsWith('data/upgrades/') && entries.complete) {
        for (const id of entries.ids) partialUpgrades.add('upgrade:' + id);
      } else {
        unreadable.add(file.startsWith('data/upgrades/') ? 'upgrade' : 'pilot');
      }
    }
    return { cards, invalidFiles, unreadable, partialUpgrades };
  }
  return (ref, intermediate = false) => {
    ref = releaseRef(ref);
    if (!snapshots.has(ref)) snapshots.set(ref, read(ref));
    const record = snapshots.get(ref);
    if (intermediate) return record;
    if (record.invalidFiles.length) throw new Error(ref + ' has invalid JSON in ' + record.invalidFiles.join(', '));
    return record.cards;
  };
}

module.exports = { createSnapshotReader, git, parseIntermediate, releaseRef, releaseTags };
