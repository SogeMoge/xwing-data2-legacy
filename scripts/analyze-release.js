const { git, createSnapshotReader, releaseRef } = require('./release-snapshots');
const { compare, formatCostVal } = require('../docs/releases');

function equal(a, b) {
  return a === b || JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
}

// Follow the parent that already had this exact value through formatting passes and merges.
function traceField(sha, parents, read) {
  const value = read(sha);
  while (parents[sha]) {
    const values = parents[sha].map(read);
    const inherited = parents[sha].find((parent, i) => equal(values[i], value));
    if (!inherited) return values.includes(unknown) ? null : sha;
    sha = inherited;
  }
  return null;
}
const unknown = Symbol('Invalid intermediate snapshot');

function readLog(from, to) {
  const parents = {};
  const commits = {};
  const log = git('log', '--format=%H%x00%P%x00%ad%x00%s', '--date=short', from + '..' + to);
  for (const row of log.split('\n').filter(Boolean)) {
    const [fullSha, refs, date, message] = row.split('\0');
    parents[fullSha] = refs.split(' ').filter(Boolean);
    commits[fullSha] = {
      sha: fullSha.slice(0, 7), fullSha, message, date,
      url: 'https://github.com/SogeMoge/xwing-data2-legacy/commit/' + fullSha
    };
  }
  return { parents, commits };
}

function buildArchive(tags) {
  const snapshot = createSnapshotReader();
  const archive = { tags, cards: {}, commits: {} };
  const refs = tags.map(tag => git('rev-parse', '--verify', '--end-of-options', releaseRef(tag) + '^{commit}'));
  for (let at = 1; at < refs.length; at++) {
    const from = refs[at - 1];
    const to = refs[at];
    const before = snapshot(from);
    const after = snapshot(to);
    const { parents, commits } = readLog(from, to);
    for (const key of new Set([...before.keys(), ...after.keys()])) {
      const prev = before.get(key);
      const next = after.get(key);
      if (equal(prev, next)) continue;
      const events = archive.cards[key] ||= [];
      if (!events.length && prev) events.push({ at: 0, set: prev });

      let set = next || null;
      let fields = ['card'];
      if (prev && next) {
        fields = [...new Set([...Object.keys(prev), ...Object.keys(next)])]
          .filter(field => !equal(prev[field], next[field]));
        if (!fields.length) continue;
        set = Object.fromEntries(fields.map(field => [field, next[field] ?? null]));
      }
      const sources = {};
      for (const field of fields) {
        const sha = traceField(to, parents, ref => {
          const { cards, unreadable, partialUpgrades } = snapshot(ref, true);
          const card = cards.get(key);
          if (!card && partialUpgrades.has(key)) return field === 'card' ? true : unknown;
          if (!card && unreadable.has(key.split(':')[0])) return unknown;
          return field === 'card' ? !!card : card?.[field];
        });
        if (sha) {
          archive.commits[sha] = commits[sha];
          sources[field] = sha;
        }
      }
      events.push({ at, set, sources });
    }
  }
  return archive;
}

function analyzeRelease(from, to) {
  return compare(buildArchive([from, to]), from, to);
}

module.exports = { analyzeRelease, buildArchive, traceField, formatCostVal };

if (require.main === module) {
  const [from, to] = process.argv.slice(2);
  if (!from || !to) throw new Error('Usage: node scripts/analyze-release.js FROM TO');
  console.log(JSON.stringify(analyzeRelease(from, to), null, 2));
}
