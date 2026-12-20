const fs = require('fs');
const path = require('path');
const { buildData } = require('./generate-data');

const repoRoot = path.resolve(__dirname, '..');
const docsDir = path.join(repoRoot, 'docs');
const fontsSrcDir = path.join(repoRoot, 'data', 'fonts');
const fontsDestDir = path.join(docsDir, 'fonts');

function copyFonts() {
  if (!fs.existsSync(fontsDestDir)) {
    fs.mkdirSync(fontsDestDir, { recursive: true });
  }

  if (fs.existsSync(fontsSrcDir)) {
    const files = fs.readdirSync(fontsSrcDir);
    files.forEach(f => {
      const src = path.join(fontsSrcDir, f);
      const dest = path.join(fontsDestDir, f);
      fs.copyFileSync(src, dest);
    });
    console.log(`Copied ${files.length} font asset(s) to docs/fonts/`);
  }
}

async function main() {
  console.log('=== Generating X-Wing 2.0 Legacy GitHub Pages Website ===');
  const startTime = Date.now();

  // 1. Copy font assets
  copyFonts();

  // Copy colors.json
  const colorsSrc = path.join(repoRoot, 'data', 'colors.json');
  const colorsDest = path.join(docsDir, 'colors.json');
  if (fs.existsSync(colorsSrc)) {
    fs.copyFileSync(colorsSrc, colorsDest);
  }

  // 2. Build data.json
  const dataset = buildData();

  // Keep the original preview URL in sync with the main entry point.
  fs.copyFileSync(path.join(docsDir, 'index.html'), path.join(docsDir, 'poc-terminal.html'));

  // 3. Validate output files
  const requiredFiles = [
    'index.html', 'poc-terminal.html', 'style.css', 'terminal.css', 'colors.json',
    'app.js', 'catalog.js', 'bundles.js', 'routes.js', 'comparison.js', 'releases.js',
    ...['data', 'history', 'details', 'releases-archive'].flatMap(name => [name + '.json', name + '.js'])
  ];
  for (const f of requiredFiles) {
    const p = path.join(docsDir, f);
    if (!fs.existsSync(p)) {
      throw new Error(`Required file ${f} is missing from docs directory!`);
    }
  }

  const duration = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(`\n✅ GitHub Pages site generated successfully in ${duration}s!`);
  console.log(`- Version: ${dataset.meta.version}`);
  console.log(`- Output Directory: ${docsDir}`);
  console.log(`- Total Pilots: ${dataset.pilots.length}`);
  console.log(`- Total Upgrades: ${dataset.upgrades.length}`);
  console.log(`- Total Ships: ${Object.keys(dataset.ships).length}`);
  console.log(`- Changed Cards in Release: ${dataset.summaryChanges.length}`);
  console.log(`\nTo test locally, open docs/index.html in your browser or run: npx serve docs`);
}

main().catch(err => {
  console.error('Error generating GitHub Pages:', err);
  process.exit(1);
});
