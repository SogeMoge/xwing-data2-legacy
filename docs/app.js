(function () {
  let appData = null;
  let priceColumns;
  let currentTab = 'changes';
  const tabs = new Map();
  let showHistory = false;
  let historyLoaded = false;
  let fallbackMonths = {};
  let detail = null;
  let comparison;
  let restoring = false;
  let navigation = 0;
  let showHeaders = localStorage.getItem('xwing_show_headers') === 'true'; // false by default
  let sortField = 'type';
  let sortAsc = true;

  // DOM Elements
  const tabsNav = document.getElementById('tabsNav');
  const searchInput = document.getElementById('searchInput');
  const formatSelect = document.getElementById('formatSelect');
  const changeSelect = document.getElementById('changeSelect');
  const sectionTitle = document.getElementById('sectionTitle');
  const tableWrapper = document.querySelector('.table-wrapper');
  const typeFilter = document.getElementById('typeFilter');
  const typeSummary = document.getElementById('typeSummary');
  const typeOptions = document.getElementById('typeOptions');
  const clearFiltersBtn = document.getElementById('clearFiltersBtn');
  const toggleHeadersBtn = document.getElementById('toggleHeadersBtn');
  const toggleHistoryBtn = document.getElementById('toggleHistoryBtn');
  const exportBtn = document.getElementById('exportBtn');
  const dataTable = document.getElementById('dataTable');
  const tableHead = document.getElementById('tableHead');
  const tableBody = document.getElementById('tableBody');
  const rowCountEl = document.getElementById('rowCount');
  const releaseBadge = document.getElementById('releaseBadge');
  const commitBadge = document.getElementById('commitBadge');
  const modalBackdrop = document.getElementById('modalBackdrop');
  const modalClose = document.getElementById('modalClose');
  const mobFilterToggleBtn = document.getElementById('mobFilterToggleBtn');
  const mobFilterCountBadge = document.getElementById('mobFilterCountBadge');
  const toolbarCollapsible = document.getElementById('toolbarCollapsible');
  const mobViewToggleBtn = document.getElementById('mobViewToggleBtn');
  const toolbarViewCollapsible = document.getElementById('toolbarViewCollapsible');

  // Upgrade slot icon letter codes (xwing-miniatures font glyphs)
  const SLOT_ICONS = {
    'Talent': 'E',
    'Sensor': 'S',
    'Cannon': 'C',
    'Torpedo': 'P',
    'Missile': 'M',
    'Crew': 'W',
    'Gunner': 'Y',
    'Astromech': 'A',
    'Device': 'B',
    'Payload': 'B',
    'Illicit': 'I',
    'Modification': 'm',
    'Title': 't',
    'Configuration': 'n',
    'Force Power': 'F',
    'Tech': 'X',
    'Tactical Relay': 'Z',
    'Hardpoint': 'H',
    'Team': 'T',
    'Cargo': 'G',
    'Command': 'V',
    'Turret': 'U',
    'Hyperdrive': 'G'
  };

  // Bracketed game terminology to font glyph & style class
  const SYMBOL_MAP = {
    // Actions
    'focus': { glyph: 'f', cls: 'symbol-action', name: 'Focus' },
    'lock': { glyph: 'l', cls: 'symbol-action', name: 'Lock' },
    'target lock': { glyph: 'l', cls: 'symbol-action', name: 'Target Lock' },
    'evade': { glyph: 'e', cls: 'symbol-action', name: 'Evade' },
    'calculate': { glyph: 'a', cls: 'symbol-action', name: 'Calculate' },
    'reinforce': { glyph: 'i', cls: 'symbol-action', name: 'Reinforce' },
    'cloak': { glyph: 'k', cls: 'symbol-action', name: 'Cloak' },
    'coordinate': { glyph: 'o', cls: 'symbol-action', name: 'Coordinate' },
    'jam': { glyph: 'j', cls: 'symbol-action', name: 'Jam' },
    'reload': { glyph: '=', cls: 'symbol-action', name: 'Reload' },
    'slam': { glyph: 's', cls: 'symbol-action', name: 'SLAM' },
    'rotate arc': { glyph: 'R', cls: 'symbol-arc', name: 'Rotate Arc' },
    'rotatearc': { glyph: 'R', cls: 'symbol-arc', name: 'Rotate Arc' },
    'barrel roll': { glyph: 'r', cls: 'symbol-action', name: 'Barrel Roll' },
    'barrelroll': { glyph: 'r', cls: 'symbol-action', name: 'Barrel Roll' },
    'boost': { glyph: 'b', cls: 'symbol-action', name: 'Boost' },

    // Dice & Tokens
    'hit': { glyph: 'd', cls: 'symbol-hit', name: 'Hit' },
    'critical hit': { glyph: 'c', cls: 'symbol-crit', name: 'Critical Hit' },
    'crit': { glyph: 'c', cls: 'symbol-crit', name: 'Critical Hit' },
    'charge': { glyph: 'g', cls: 'symbol-charge', name: 'Charge' },
    'force': { glyph: 'h', cls: 'symbol-force', name: 'Force' },
    'shield': { glyph: '*', cls: 'symbol-shield', name: 'Shield' },
    'energy': { glyph: '(', cls: 'symbol-energy', name: 'Energy' },
    'agility': { glyph: '^', cls: 'symbol-evade', name: 'Agility' },
    'hull': { glyph: '&', cls: 'symbol-hull', name: 'Hull' },

    // Arcs
    'front arc': { glyph: '{', cls: 'symbol-arc', name: 'Front Arc' },
    'rear arc': { glyph: '|', cls: 'symbol-arc', name: 'Rear Arc' },
    'bullseye arc': { glyph: '}', cls: 'symbol-arc', name: 'Bullseye Arc' },
    'single turret arc': { glyph: 'p', cls: 'symbol-arc', name: 'Single Turret Arc' },
    'turret arc': { glyph: 'p', cls: 'symbol-arc', name: 'Turret Arc' },
    'double turret arc': { glyph: 'q', cls: 'symbol-arc', name: 'Double Turret Arc' },
    'full front arc': { glyph: '~', cls: 'symbol-arc', name: 'Full Front Arc' },
    'full rear arc': { glyph: '\u00a1', cls: 'symbol-arc', name: 'Full Rear Arc' },
    'left arc': { glyph: '\u00a3', cls: 'symbol-arc', name: 'Left Arc' },
    'right arc': { glyph: '\u00a2', cls: 'symbol-arc', name: 'Right Arc' },

    // Maneuvers
    'turn left': { glyph: '4', cls: 'symbol-maneuver', name: 'Turn Left' },
    'turn right': { glyph: '6', cls: 'symbol-maneuver', name: 'Turn Right' },
    'bank left': { glyph: '7', cls: 'symbol-maneuver', name: 'Bank Left' },
    'bank right': { glyph: '9', cls: 'symbol-maneuver', name: 'Bank Right' },
    'straight': { glyph: '8', cls: 'symbol-maneuver', name: 'Straight' },
    'koiogran turn': { glyph: '2', cls: 'symbol-maneuver', name: 'Koiogran Turn' },
    'k-turn': { glyph: '2', cls: 'symbol-maneuver', name: 'Koiogran Turn' },
    'segnors loop left': { glyph: '1', cls: 'symbol-maneuver', name: "Segnor's Loop Left" },
    "segnor's loop left": { glyph: '1', cls: 'symbol-maneuver', name: "Segnor's Loop Left" },
    's-loop left': { glyph: '1', cls: 'symbol-maneuver', name: "Segnor's Loop Left" },
    'segnors loop right': { glyph: '3', cls: 'symbol-maneuver', name: "Segnor's Loop Right" },
    "segnor's loop right": { glyph: '3', cls: 'symbol-maneuver', name: "Segnor's Loop Right" },
    's-loop right': { glyph: '3', cls: 'symbol-maneuver', name: "Segnor's Loop Right" },
    'tallon roll left': { glyph: ':', cls: 'symbol-maneuver', name: 'Tallon Roll Left' },
    't-roll left': { glyph: ':', cls: 'symbol-maneuver', name: 'Tallon Roll Left' },
    'tallon roll right': { glyph: ';', cls: 'symbol-maneuver', name: 'Tallon Roll Right' },
    't-roll right': { glyph: ';', cls: 'symbol-maneuver', name: 'Tallon Roll Right' },
    'stationary': { glyph: '5', cls: 'symbol-maneuver', name: 'Stationary' },
    'stop': { glyph: '5', cls: 'symbol-maneuver', name: 'Stationary' },
    'reverse straight': { glyph: 'K', cls: 'symbol-maneuver', name: 'Reverse Straight' },
    'reverse bank left': { glyph: 'J', cls: 'symbol-maneuver', name: 'Reverse Bank Left' },
    'reverse bank right': { glyph: 'L', cls: 'symbol-maneuver', name: 'Reverse Bank Right' },

    // Upgrade Slots
    'configuration': { glyph: 'n', cls: 'symbol-slot', name: 'Configuration' },
    'talent': { glyph: 'E', cls: 'symbol-slot', name: 'Talent' },
    'sensor': { glyph: 'S', cls: 'symbol-slot', name: 'Sensor' },
    'cannon': { glyph: 'C', cls: 'symbol-slot', name: 'Cannon' },
    'torpedo': { glyph: 'P', cls: 'symbol-slot', name: 'Torpedo' },
    'missile': { glyph: 'M', cls: 'symbol-slot', name: 'Missile' },
    'crew': { glyph: 'W', cls: 'symbol-slot', name: 'Crew' },
    'gunner': { glyph: 'Y', cls: 'symbol-slot', name: 'Gunner' },
    'astromech': { glyph: 'A', cls: 'symbol-slot', name: 'Astromech' },
    'device': { glyph: 'B', cls: 'symbol-slot', name: 'Device' },
    'payload': { glyph: 'B', cls: 'symbol-slot', name: 'Payload' },
    'illicit': { glyph: 'I', cls: 'symbol-slot', name: 'Illicit' },
    'modification': { glyph: 'm', cls: 'symbol-slot', name: 'Modification' },
    'title': { glyph: 't', cls: 'symbol-slot', name: 'Title' },
    'force power': { glyph: 'F', cls: 'symbol-slot', name: 'Force Power' },
    'tech': { glyph: 'X', cls: 'symbol-slot', name: 'Tech' },
    'tactical relay': { glyph: 'Z', cls: 'symbol-slot', name: 'Tactical Relay' },
    'hardpoint': { glyph: 'H', cls: 'symbol-slot', name: 'Hardpoint' },
    'team': { glyph: 'T', cls: 'symbol-slot', name: 'Team' },
    'cargo': { glyph: 'G', cls: 'symbol-slot', name: 'Cargo' },
    'command': { glyph: 'V', cls: 'symbol-slot', name: 'Command' },
    'turret': { glyph: 'U', cls: 'symbol-slot', name: 'Turret' },
    'hyperdrive': { glyph: 'G', cls: 'symbol-slot', name: 'Hyperdrive' },

    // Tokens, Sizes & Misc
    'ordnance': { glyph: 'B', cls: 'symbol-slot', name: 'Ordnance' },
    'victory': { glyph: '\u00d0', cls: 'symbol-slot', name: 'Victory' },
    'fuse': { glyph: ',', cls: 'symbol-action', name: 'Fuse' },
    'small': { glyph: '\u00c1', cls: 'symbol-base', name: 'Small Base' },
    'medium': { glyph: '\u00c2', cls: 'symbol-base', name: 'Medium Base' },
    'large': { glyph: '\u00c3', cls: 'symbol-base', name: 'Large Base' }
  };

  // Maneuver bearings and glyphs
  const BEARING_GLYPHS = {
    'T': { glyph: '4', name: 'Turn Left', col: 1 },
    'B': { glyph: '7', name: 'Bank Left', col: 2 },
    'F': { glyph: '8', name: 'Straight', col: 3 },
    'N': { glyph: '9', name: 'Bank Right', col: 4 },
    'Y': { glyph: '6', name: 'Turn Right', col: 5 },
    'K': { glyph: '2', name: 'Koiogran Turn', col: 6 },
    'L': { glyph: '1', name: "Segnor's Loop Left", col: 0 },
    'P': { glyph: '3', name: "Segnor's Loop Right", col: 7 },
    'E': { glyph: ':', name: 'Tallon Roll Left', col: 0 },
    'R': { glyph: ';', name: 'Tallon Roll Right', col: 7 },
    'S': { glyph: '5', name: 'Stationary', col: 3 },
    'O': { glyph: '5', name: 'Stationary', col: 3 },
    'A': { glyph: 'K', name: 'Reverse Straight', col: 3 },
    'D': { glyph: 'J', name: 'Reverse Bank Left', col: 2 },
    'C': { glyph: 'L', name: 'Reverse Bank Right', col: 4 }
  };

  function getSlotGlyph(slotName) {
    if (!slotName) return '';
    return SLOT_ICONS[slotName] || slotName[0] || '';
  }

  function renderSlotBar(slots) {
    if (!slots || !Array.isArray(slots) || slots.length === 0) return '<span class="text-dim">-</span>';
    return `<div class="upgrade-slot-bar">${slots.map(s => {
      const glyph = getSlotGlyph(s);
      return `<span class="slot-glyph" title="${s}">${glyph}</span>`;
    }).join('')}</div>`;
  }

  function renderInitiative(value) {
    if (!Number.isInteger(value)) return '';
    return `<span class="pilot-init-badge" title="Initiative ${value}">
      <img src="icons/initiative/i${value}.png" alt="${value}" hidden>
      <span>${value}</span>
    </span>`;
  }

  function renderGameText(text) {
    if (!text) return '';

    // 1. Handle speed-prefixed maneuvers like [1 [Turn Left]] or [3 [Straight]]
    let processed = text.replace(/\[(\d)\s*\[([^\]]+)\]\]/g, (match, speed, bearing) => {
      const key = bearing.toLowerCase().trim();
      const mapped = SYMBOL_MAP[key];
      if (mapped) {
        return `<span class="maneuver-template-chip" title="Speed ${speed} ${mapped.name}"><span class="maneuver-speed">${speed}</span><span class="game-symbol-glyph ${mapped.cls}">${mapped.glyph}</span></span>`;
      }
      return `[${speed} [${bearing}]]`;
    });

    // 2. Handle double-bracketed expressions like [[Bank Left] or [Bank Right]] or [[Straight]]
    processed = processed.replace(/\[\[([^\]]+)\]\s+or\s+\[([^\]]+)\]\]/g, (match, a, b) => {
      return `[${a}] or [${b}]`;
    });
    processed = processed.replace(/\[\[([^\]]+)\]\]/g, (match, a) => {
      return `[${a}]`;
    });

    // 3. Handle single-bracketed tokens [Term]
    return processed.replace(/\[([^\]]+)\]/g, (match, term) => {
      const key = term.toLowerCase().trim();
      const mapped = SYMBOL_MAP[key];
      if (mapped) {
        return `<span class="game-symbol-glyph ${mapped.cls}" title="${mapped.name}">${mapped.glyph}</span>`;
      }
      const titleCase = term.charAt(0).toUpperCase() + term.slice(1).toLowerCase();
      const slotGlyph = SLOT_ICONS[titleCase] || SLOT_ICONS[term];
      if (slotGlyph) {
        return `<span class="game-symbol-glyph symbol-slot" title="${term}">${slotGlyph}</span>`;
      }
      return `<span class="game-symbol" title="${term}">[${term}]</span>`;
    });
  }

  async function ensureHistoryLoaded() {
    if (historyLoaded) return;
    const bundle = await XWingBundles.history();
    fallbackMonths = bundle.fallbackMonths || {};
    for (const card of [...appData.pilots, ...appData.upgrades]) {
      card.history = bundle.history[card.key] || {};
      card.formatMoves = bundle.formatMoves?.[card.key];
    }
    historyLoaded = true;
  }

  function updateRoute(push = false) {
    if (restoring || !comparison) return;
    const hash = XWingRoutes.buildRoute({
      ...readFilters(), search: searchInput.value, tab: currentTab,
      sort: sortField, ascending: sortAsc, history: showHistory, headers: showHeaders,
      ...detail, ...comparison.state()
    });
    if (hash !== location.hash) {
      window.history[push ? 'pushState' : 'replaceState'](null, '', hash);
    }
  }

  async function restoreRoute() {
    const id = ++navigation;
    restoring = true;
    const route = XWingRoutes.parseRoute(location.hash, appData);
    detail = null;
    modalBackdrop.classList.remove('open');
    if (!route.from) comparison.close();
    selectTab(route.tab);
    searchInput.value = route.search;
    formatSelect.value = route.format;
    changeSelect.value = route.change;
    for (const option of typeOptions.querySelectorAll('input')) {
      option.checked = route.types.includes(option.value);
    }
    sortField = route.sort;
    sortAsc = route.ascending;
    showHeaders = route.headers ?? (localStorage.getItem('xwing_show_headers') === 'true');
    updateTabCounts();
    showHistory = false;
    if (route.history) {
      try {
        await ensureHistoryLoaded();
        if (id !== navigation) return;
        showHistory = true;
      } catch {
        if (id !== navigation) return;
        alert('Could not load points history. Use Show History to retry.');
      }
    }
    updateHistoryButton();
    render();
    if (route.card || route.ship) openDetails(route.card ? { card: route.card } : { ship: route.ship });
    if (route.from) comparison.open(route);
    restoring = false;
    updateRoute();
  }

  async function copyLink(event) {
    const button = event.currentTarget;
    const url = new URL(location.href);
    if (url.protocol === 'file:') {
      // Share the hosted equivalent without disclosing a local filesystem path.
      url.href = 'https://sogemoge.github.io/xwing-data2-legacy/' + url.hash;
    }
    try {
      await navigator.clipboard.writeText(url.href);
      button.textContent = 'Copied!';
      setTimeout(() => { button.textContent = 'Copy link'; }, 1600);
    } catch {
      window.prompt('Copy this link', url.href);
    }
  }

  function updateHistoryButton() {
    toggleHistoryBtn.classList.toggle('btn-toggle-active', showHistory);
    toggleHistoryBtn.textContent = showHistory ? '📜 Hide History' : '📜 Show History';
  }

  function setupTheme() {
    const btnTerminal = document.getElementById('btnThemeTerminal');
    const btnStandard = document.getElementById('btnThemeStandard');
    if (!btnTerminal || !btnStandard) return;

    let savedTheme = null;
    try {
      savedTheme = localStorage.getItem('xwing_theme');
    } catch (e) { }

    const isTerminal = savedTheme !== 'standard';

    function applyThemeState(termActive) {
      document.body.classList.toggle('terminal-theme', termActive);

      btnTerminal.classList.toggle('active', termActive);
      btnTerminal.setAttribute('aria-pressed', termActive ? 'true' : 'false');

      btnStandard.classList.toggle('active', !termActive);
      btnStandard.setAttribute('aria-pressed', !termActive ? 'true' : 'false');

      const brandTitle = document.querySelector('.brand-title');
      const brandSubtitle = document.querySelector('.brand-subtitle');
      if (brandTitle && brandSubtitle) {
        if (termActive) {
          brandTitle.innerHTML = 'X-Wing 2.0 Legacy<span class="full-label"> // Tactical HUD</span>';
          brandSubtitle.textContent = 'Tactical Flight Computer & Points Collation Terminal';
        } else {
          brandTitle.textContent = 'X-Wing 2.0 Legacy Points';
          brandSubtitle.textContent = 'Interactive Points Document & Balance Retrospect';
        }
      }
    }

    applyThemeState(isTerminal);

    btnTerminal.addEventListener('click', () => {
      try {
        localStorage.setItem('xwing_theme', 'terminal');
      } catch (e) { }
      applyThemeState(true);
    });

    btnStandard.addEventListener('click', () => {
      try {
        localStorage.setItem('xwing_theme', 'standard');
      } catch (e) { }
      applyThemeState(false);
    });
  }

  function setupLayout() {
    const btnAuto = document.getElementById('btnLayoutAuto');
    const btnMobile = document.getElementById('btnLayoutMobile');
    const btnDesktop = document.getElementById('btnLayoutDesktop');

    let savedMode = 'auto';
    try {
      savedMode = localStorage.getItem('xwing_view_layout') || 'auto';
    } catch (e) { }

    function detectIsMobileDevice() {
      // 1. Touch device detection (touchscreens, mobile phones, foldables)
      const hasTouch = (('ontouchstart' in window) || (navigator.maxTouchPoints > 0));

      // 2. Physical screen dimension check (handles Android Chrome with "Desktop site" enabled where window.innerWidth is spoofed to 980px/1024px)
      const screenMin = Math.min(window.screen.width || 9999, window.screen.height || 9999);
      const isMobilePhysicalScreen = screenMin <= 840;

      // 3. User agent check (OnePlus, Android, iPhone, Mobile browsers)
      const ua = navigator.userAgent || '';
      const isMobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|CriOS|OnePlus/i.test(ua);

      // 4. Viewport width check
      const isNarrowViewport = window.innerWidth <= 840 ||
        window.matchMedia('(pointer: coarse) and (max-width: 960px)').matches;

      if (isNarrowViewport) return true;
      if (isMobileUA && isMobilePhysicalScreen) return true;
      if (hasTouch && isMobilePhysicalScreen) return true;

      return false;
    }

    function applyLayout(mode) {
      savedMode = mode;
      try {
        localStorage.setItem('xwing_view_layout', mode);
      } catch (e) { }

      let isMobile = false;
      if (mode === 'mobile') {
        isMobile = true;
      } else if (mode === 'desktop') {
        isMobile = false;
      } else {
        isMobile = detectIsMobileDevice();
      }

      document.body.classList.toggle('mobile-view', isMobile);

      if (btnAuto) {
        btnAuto.classList.toggle('active', mode === 'auto');
        btnAuto.setAttribute('aria-pressed', mode === 'auto' ? 'true' : 'false');
      }
      if (btnMobile) {
        btnMobile.classList.toggle('active', mode === 'mobile');
        btnMobile.setAttribute('aria-pressed', mode === 'mobile' ? 'true' : 'false');
      }
      if (btnDesktop) {
        btnDesktop.classList.toggle('active', mode === 'desktop');
        btnDesktop.setAttribute('aria-pressed', mode === 'desktop' ? 'true' : 'false');
      }
    }

    applyLayout(savedMode);

    if (btnAuto) btnAuto.addEventListener('click', () => applyLayout('auto'));
    if (btnMobile) btnMobile.addEventListener('click', () => applyLayout('mobile'));
    if (btnDesktop) btnDesktop.addEventListener('click', () => applyLayout('desktop'));

    // Dynamic re-detection on window resize or foldable fold/unfold orientation change
    window.addEventListener('resize', () => {
      if (savedMode === 'auto') {
        const isMobile = detectIsMobileDevice();
        document.body.classList.toggle('mobile-view', isMobile);
      }
    });

    window.addEventListener('orientationchange', () => {
      if (savedMode === 'auto') {
        setTimeout(() => {
          const isMobile = detectIsMobileDevice();
          document.body.classList.toggle('mobile-view', isMobile);
        }, 150);
      }
    });
  }

  async function init() {
    try {
      setupTheme();
      setupLayout();
      document.body.addEventListener('load', event => {
        if (event.target.matches('.pilot-init-badge img')) event.target.hidden = false;
      }, true);

      if (window.XWING_DATA) {
        appData = window.XWING_DATA;
      } else {
        const res = await fetch('data.json');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        appData = await res.json();
      }
      console.log('Loaded X-Wing dataset with font icons:', appData.meta);

      priceColumns = XWingCatalog.priceColumns(appData.cycles);
      setupHeader();
      setupTabs();
      setupFilters();
      comparison = setupComparison(appData, updateRoute, renderFormatTimeline);
      document.querySelectorAll('.copy-link').forEach(button => button.addEventListener('click', copyLink));
      window.addEventListener('hashchange', restoreRoute);
      await restoreRoute();
    } catch (err) {
      console.error('Failed to load dataset:', err);
      tableBody.replaceChildren();
      const cell = tableBody.insertRow().insertCell();
      cell.colSpan = 10;
      cell.className = 'empty-state';
      cell.textContent = `Failed to load data.json: ${err.message}. (If opening via file://, ensure data.js exists or use a local server like 'npm run serve:pages')`;
    }
  }

  function setupHeader() {
    if (!appData || !appData.meta) return;
    const meta = appData.meta;
    if (releaseBadge) {
      const published = meta.latestTag !== 'HEAD';
      releaseBadge.textContent = `${published ? 'Release' : 'Preview'} ${meta.version}`;
      releaseBadge.href = published ? `${meta.repoUrl}/releases/tag/${meta.latestTag}` : `${meta.repoUrl}/releases`;
    }
    if (commitBadge && meta.commit) {
      commitBadge.textContent = `commit ${meta.commit.sha}`;
      commitBadge.href = `${meta.repoUrl}/commit/${meta.commit.fullSha}`;
    }
  }

  function isPilotCard(item) {
    if (!item) return false;
    return item.kind === 'pilot' || (item.key && item.key.startsWith('pilot:')) || (item.initiative !== undefined && item.initiative !== null);
  }

  function setupTabs() {
    const classes = {
      changes: 'changes', upgrades: 'upgrades', rebelalliance: 'rebel',
      galacticempire: 'empire', scumandvillainy: 'scum', resistance: 'resistance',
      firstorder: 'firstorder', galacticrepublic: 'republic', separatistalliance: 'separatist'
    };
    for (const tab of XWingCatalog.createTabs(appData)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `tab-btn tab-${classes[tab.id]}`;
      button.setAttribute('aria-label', tab.name);
      if (tab.color) button.style.setProperty('--tab-color', tab.color);
      button.innerHTML = '<span class="tab-faction-glyph" aria-hidden="true"></span>' +
        '<span class="tab-label"></span><span class="tab-count"></span>';
      button.querySelector('.tab-faction-glyph').textContent = tab.fontGlyph;
      button.querySelector('.tab-label').textContent = tab.name;
      tabsNav.appendChild(button);
      tabs.set(tab.id, { ...tab, button });
      button.addEventListener('click', () => {
        if (currentTab === tab.id) return;
        selectTab(tab.id);
        updateRoute(true);
        render();
      });
    }
    selectTab(currentTab);
    updateTabCounts();
  }

  function updateTabCounts() {
    for (const tab of tabs.values()) {
      const count = tab.items.filter(item => XWingCatalog.matchesFormat(item, formatSelect.value)).length;
      tab.button.querySelector('.tab-count').textContent = count;
      tab.button.title = `${tab.name} (${count})`;
    }
  }

  function selectTab(id) {
    currentTab = id;
    for (const tab of tabs.values()) {
      const active = tab.id === id;
      tab.button.classList.toggle('active', active);
      tab.button.setAttribute('aria-pressed', String(active));
    }
    const tab = tabs.get(id);
    sectionTitle.textContent = tab.name;
    tableWrapper.scrollTo(0, 0);
    typeFilter.open = false;
    typeOptions.replaceChildren();
    const chassis = new Set();
    const slots = new Set();
    for (const item of tab.items) {
      if (isPilotCard(item)) chassis.add(item.shipName);
      else slots.add(item.type);
    }
    for (const [title, values] of [['Chassis', chassis], ['Upgrade types', slots]]) {
      if (!values.size) continue;
      const group = document.createElement('fieldset');
      const legend = document.createElement('legend');
      legend.textContent = title;
      group.appendChild(legend);
      for (const value of [...values].sort((a, b) => a.localeCompare(b))) {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'checkbox';
        input.value = value;
        label.append(input, value);
        group.appendChild(label);
      }
      typeOptions.appendChild(group);
    }
  }

  function readFilters() {
    return {
      format: formatSelect.value,
      change: changeSelect.value,
      search: searchInput.value.trim().toLowerCase(),
      types: new Set(Array.from(typeOptions.querySelectorAll('input:checked'), input => input.value))
    };
  }

  function updateHeadersVisibility() {
    if (dataTable) {
      dataTable.classList.toggle('hide-chassis-headers', !showHeaders);
    }
    if (toggleHeadersBtn) {
      toggleHeadersBtn.classList.toggle('btn-toggle-active', showHeaders);
      toggleHeadersBtn.innerHTML = showHeaders ? '<span>🏷️ Hide Headers</span>' : '<span>🏷️ Show Headers</span>';
    }
  }

  function updateActiveFilterCount() {
    const { format, change, search, types } = readFilters();
    const count = [format !== 'all', change !== 'all', search, types.size].filter(Boolean).length;
    typeSummary.textContent = types.size === 0 ? 'All chassis / types'
      : types.size === 1 ? [...types][0] : `${types.size} chassis / types`;
    clearFiltersBtn.disabled = count === 0;
    mobFilterCountBadge.textContent = `(${count})`;
    mobFilterToggleBtn.classList.toggle('has-active-filters', count > 0);
    mobViewToggleBtn.classList.toggle('has-active-view', showHistory || showHeaders);
  }

  function setupFilters() {
    const panels = [
      [mobFilterToggleBtn, toolbarCollapsible],
      [mobViewToggleBtn, toolbarViewCollapsible]
    ];
    for (const [toggle] of panels) {
      toggle.addEventListener('click', () => {
        for (const [button, panel] of panels) {
          const open = button === toggle && !panel.classList.contains('open');
          panel.classList.toggle('open', open);
          button.classList.toggle('active', open);
          button.setAttribute('aria-expanded', String(open));
        }
      });
    }

    document.addEventListener('click', e => {
      if (!typeFilter.contains(e.target)) typeFilter.open = false;
    });
    document.addEventListener('focusin', e => {
      if (!typeFilter.contains(e.target)) typeFilter.open = false;
    });
    document.addEventListener('keydown', e => {
      if (typeFilter.open && e.key === 'Escape') {
        typeFilter.open = false;
        typeSummary.focus();
      }
    });
    searchInput.addEventListener('input', render);
    formatSelect.addEventListener('change', () => {
      updateTabCounts();
      render();
    });
    changeSelect.addEventListener('change', render);
    typeOptions.addEventListener('change', render);
    clearFiltersBtn.addEventListener('click', () => {
      searchInput.value = '';
      formatSelect.value = 'all';
      changeSelect.value = 'all';
      typeOptions.querySelectorAll('input:checked').forEach(input => { input.checked = false; });
      updateTabCounts();
      render();
    });

    toggleHistoryBtn.addEventListener('click', async () => {
      if (!showHistory && !historyLoaded) {
        toggleHistoryBtn.classList.add('btn-toggle-active');
        toggleHistoryBtn.innerHTML = '<span>⏳ Loading History...</span>';
        toggleHistoryBtn.disabled = true;
        try {
          await ensureHistoryLoaded();
        } catch (e) {
          alert('Could not load retrospective points history: ' + e.message);
          toggleHistoryBtn.classList.remove('btn-toggle-active');
          toggleHistoryBtn.innerHTML = '<span>📜 Show History</span>';
          return;
        } finally {
          toggleHistoryBtn.disabled = false;
        }
      }
      showHistory = !showHistory;
      updateHistoryButton();
      render();
    });

    if (toggleHeadersBtn) {
      toggleHeadersBtn.addEventListener('click', () => {
        showHeaders = !showHeaders;
        try {
          localStorage.setItem('xwing_show_headers', showHeaders ? 'true' : 'false');
        } catch (e) { }
        updateHeadersVisibility();
        updateActiveFilterCount();
        updateRoute();
      });
    }

    exportBtn.addEventListener('click', exportCSV);

    if (modalClose) {
      modalClose.addEventListener('click', closeModal);
    }
    if (modalBackdrop) {
      modalBackdrop.addEventListener('click', e => {
        if (e.target === modalBackdrop) closeModal();
      });
    }
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') closeModal();
    });

    // Dismiss active chassis/slot tooltip on click outside
    document.addEventListener('click', e => {
      if (!e.target.closest('.chassis-cell')) {
        document.querySelectorAll('.chassis-cell.active-tip').forEach(c => c.classList.remove('active-tip'));
      }
    });
  }

  function getFilteredItems() {
    return XWingCatalog.filterCards(tabs.get(currentTab).items, readFilters());
  }

  function sortItems(items) {
    return items.slice().sort((a, b) => {
      let valA = a[sortField];
      let valB = b[sortField];

      if (sortField === 'type') {
        valA = a.shipName || a.type || '';
        valB = b.shipName || b.type || '';
      } else if (sortField === 'cost') {
        const getCostVal = (c) => {
          if (typeof c === 'number') return c;
          if (c && typeof c.value === 'number') return c.value;
          return 999;
        };
        valA = getCostVal(a.cost);
        valB = getCostVal(b.cost);
      } else if (sortField === 'diff') {
        valA = a.diff !== null && a.diff !== undefined ? a.diff : 0;
        valB = b.diff !== null && b.diff !== undefined ? b.diff : 0;
      }

      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? valA - valB : valB - valA;
    });
  }

  function render() {
    const items = sortItems(getFilteredItems());
    updateActiveFilterCount();
    rowCountEl.textContent = `${items.length} card${items.length === 1 ? '' : 's'}`;

    renderHeader();
    renderBody(items);
    updateHeadersVisibility();
    updateRoute();
  }

  function renderHeader() {
    let cols = [];

    if (currentTab === 'changes') {
      cols = [
        { id: 'name', label: 'Name', sortable: true, sticky: true },
        { id: 'type', label: 'Type / Chassis', compact: 'Type', sortable: true },
        { id: 'cost', label: 'Current Points', compact: 'Points', sortable: true },
        { id: 'diff', label: 'Diff', sortable: true },
        { id: 'prevPoints', label: 'Points in ' + appData.meta.previousTag, compact: appData.meta.previousTag, sortable: false },
        { id: 'paramChanges', label: 'Parameter Changes', compact: 'Changes', sortable: false },
        { id: 'commit', label: 'Commit in Repo', compact: 'Commit', sortable: false }
      ];
    } else {
      cols = [
        { id: 'name', label: 'Name', sortable: true, sticky: true },
        { id: 'type', label: currentTab === 'upgrades' ? 'Slot' : 'Chassis / Slot', compact: currentTab === 'upgrades' ? 'Slot' : 'Chassis', sortable: true },
        { id: 'slots', label: 'Upgrade Bar', sortable: false },
        { id: 'format', label: 'Format', sortable: false },
        { id: 'restrictions', label: 'Restrictions', sortable: false },
        { id: 'keywords', label: 'Keywords', sortable: false },
        { id: 'commit', label: 'Commit', sortable: false },
        { id: 'cost', label: 'Points', sortable: true },
        { id: 'diff', label: 'Diff', sortable: true }
      ];
    }
    for (const cycle of historyColumns()) {
      cols.push({ id: `hist_${cycle.label}`, label: cycle.label, sortable: false, isHistory: true });
    }

    const current = showHistory && priceColumns.current;
    tableHead.innerHTML = `<tr>${cols.map(c => `
      <th class="${c.sortable ? 'sortable' : ''} ${c.isHistory ? 'th-history' : ''} ${c.sticky ? 'col-sticky-name' : ''} col-${c.id.toLowerCase().replace(/[^a-z0-9]/g, '')}" data-col="${c.id}">
        ${c.compact ? `<span class="full-label">${c.label}</span><span class="compact-label">${c.compact}</span>` : c.label} ${sortField === c.id ? (sortAsc ? '▲' : '▼') : ''}
        ${c.id === 'cost' && current ? `<time class="points-month" datetime="${current.month}">${current.label}</time>` : ''}
      </th>
    `).join('')}</tr>`;

    tableHead.querySelectorAll('th.sortable').forEach(th => {
      th.addEventListener('click', () => {
        const col = th.dataset.col;
        if (sortField === col) {
          sortAsc = !sortAsc;
        } else {
          sortField = col;
          sortAsc = true;
        }
        render();
      });
    });
  }

  function historyColumns() {
    return showHistory ? priceColumns.previous : [];
  }

  function renderHistoryCells(item) {
    return historyColumns().map(cycle => {
      const value = item.history?.[cycle.label];
      if (value == null) return '<td class="td-history"></td>';
      const source = XWingCatalog.priceSource(cycle, fallbackMonths[item.key], item.key);
      return `<td class="td-history"><time class="points-hist" datetime="${cycle.month}" title="${source}">${escapeHtml(value)}</time></td>`;
    }).join('');
  }

  function getTableColSpan() {
    return tableHead.rows[0].cells.length;
  }

  function groupPilotsByChassis(items) {
    const groups = new Map();
    items.forEach(p => {
      const shipKey = p.shipXws || p.shipName || 'unknown';
      if (!groups.has(shipKey)) {
        const shipObj = (appData.ships && appData.ships[shipKey]) || {
          name: p.shipName || p.type || shipKey,
          xws: shipKey,
          size: p.shipSize || 'Small',
          fontGlyph: p.shipFontGlyph || '',
          stats: [],
          dial: []
        };
        groups.set(shipKey, {
          ship: shipObj,
          items: []
        });
      }
      groups.get(shipKey).items.push(p);
    });

    const groupList = Array.from(groups.values());

    // Sort chassis groups
    groupList.sort((a, b) => {
      const nameA = a.ship.name || '';
      const nameB = b.ship.name || '';
      if (sortField === 'type') {
        return sortAsc ? nameA.localeCompare(nameB) : nameB.localeCompare(nameA);
      }
      return nameA.localeCompare(nameB);
    });

    // Sort pilots within each chassis
    groupList.forEach(grp => {
      grp.items.sort((a, b) => {
        if (sortField === 'cost') {
          const costA = typeof a.cost === 'number' ? a.cost : (a.cost?.value ?? 999);
          const costB = typeof b.cost === 'number' ? b.cost : (b.cost?.value ?? 999);
          return sortAsc ? costA - costB : costB - costA;
        }
        if (sortField === 'name') {
          return sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
        }
        if (sortField === 'diff') {
          const diffA = a.diff !== null && a.diff !== undefined ? a.diff : 0;
          const diffB = b.diff !== null && b.diff !== undefined ? b.diff : 0;
          return sortAsc ? diffA - diffB : diffB - diffA;
        }

        // Default within chassis: Initiative descending (I6 -> I1), then uniques (••• -> • -> generic), then cost descending
        const initDiff = (b.initiative || 0) - (a.initiative || 0);
        if (initDiff !== 0) return initDiff;

        const limitA = a.limited !== undefined ? a.limited : 0;
        const limitB = b.limited !== undefined ? b.limited : 0;
        const limitDiff = limitB - limitA;
        if (limitDiff !== 0) return limitDiff;

        const costValA = typeof a.cost === 'number' ? a.cost : (a.cost?.value ?? 0);
        const costValB = typeof b.cost === 'number' ? b.cost : (b.cost?.value ?? 0);
        const costDiff = costValB - costValA;
        if (costDiff !== 0) return costDiff;

        return a.name.localeCompare(b.name);
      });
    });

    return groupList;
  }

  function groupUpgradesBySlot(items) {
    const groups = new Map();
    items.forEach(u => {
      const slotKey = u.type || 'Other';
      if (!groups.has(slotKey)) {
        groups.set(slotKey, {
          slot: slotKey,
          items: []
        });
      }
      groups.get(slotKey).items.push(u);
    });

    const groupList = Array.from(groups.values());

    const slotOrder = [
      'Talent', 'Sensor', 'Cannon', 'Turret', 'Torpedo', 'Missile',
      'Crew', 'Gunner', 'Astromech', 'Device', 'Payload', 'Illicit',
      'Modification', 'Title', 'Configuration', 'Force Power', 'Tech',
      'Tactical Relay', 'Hyperdrive', 'Hardpoint', 'Team', 'Cargo', 'Command'
    ];

    groupList.sort((a, b) => {
      const idxA = slotOrder.indexOf(a.slot);
      const idxB = slotOrder.indexOf(b.slot);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      if (idxA !== -1) return -1;
      if (idxB !== -1) return 1;
      return a.slot.localeCompare(b.slot);
    });

    groupList.forEach(grp => {
      grp.items.sort((a, b) => {
        if (sortField === 'cost') {
          const costA = typeof a.cost === 'number' ? a.cost : (a.cost?.value ?? 999);
          const costB = typeof b.cost === 'number' ? b.cost : (b.cost?.value ?? 999);
          return sortAsc ? costA - costB : costB - costA;
        }
        if (sortField === 'diff') {
          const diffA = a.diff !== null && a.diff !== undefined ? a.diff : 0;
          const diffB = b.diff !== null && b.diff !== undefined ? b.diff : 0;
          return sortAsc ? diffA - diffB : diffB - diffA;
        }
        return sortAsc ? a.name.localeCompare(b.name) : b.name.localeCompare(a.name);
      });
    });

    return groupList;
  }

  function renderChassisHeaderRow(ship, pilotCount) {
    if (!ship) return '';
    const colSpan = getTableColSpan();

    const statPills = [];
    if (ship.stats && Array.isArray(ship.stats)) {
      const statMap = {
        'attack': { glyph: '%', cls: 'stat-attack', label: 'Attack' },
        'agility': { glyph: '^', cls: 'stat-agility', label: 'Agility' },
        'hull': { glyph: '&', cls: 'stat-hull', label: 'Hull' },
        'shields': { glyph: '*', cls: 'stat-shields', label: 'Shields' },
        'energy': { glyph: '(', cls: 'stat-energy', label: 'Energy' },
        'force': { glyph: 'h', cls: 'stat-force', label: 'Force' },
        'charge': { glyph: 'g', cls: 'stat-charge', label: 'Charge' }
      };
      ship.stats.forEach(s => {
        const meta = statMap[s.type] || { glyph: s.type[0], cls: 'stat-hull', label: s.type };
        const arc = s.arc ? `<span class="game-symbol-glyph symbol-arc" style="font-size: 0.85em;">{</span>` : '';
        statPills.push(`<span class="chassis-stat-pill ${meta.cls}" title="${meta.label}: ${s.value}">
          <span class="xwing-icon">${meta.glyph}</span>${arc} ${s.value}
        </span>`);
      });
    }

    return `
      <tr class="chassis-header-row" data-ship-xws="${ship.xws}">
        <td colspan="${colSpan}">
          <div class="chassis-header-content">
            <div class="chassis-header-left">
              ${ship.fontGlyph ? `<span class="xwing-ship chassis-header-glyph" title="${ship.name}">${ship.fontGlyph}</span>` : ''}
              <span class="chassis-header-name">${ship.name}</span>
              <span class="chassis-header-size">${ship.size}</span>
              <div class="chassis-header-stats">${statPills.join('')}</div>
            </div>
            <div class="chassis-header-right">
              <button class="chassis-dial-btn" data-ship="${ship.xws}" title="View Maneuver Dial for ${ship.name}">
                <span>Dial</span> ⬡
              </button>
              <span class="chassis-pilot-count">${pilotCount} pilot${pilotCount === 1 ? '' : 's'}</span>
            </div>
          </div>
        </td>
      </tr>
    `;
  }

  function renderSlotHeaderRow(slotType, upgradeCount) {
    const colSpan = getTableColSpan();
    const glyph = SLOT_ICONS[slotType] || '';

    return `
      <tr class="slot-header-row" data-slot="${slotType}">
        <td colspan="${colSpan}">
          <div class="slot-header-content">
            <div class="slot-header-left">
              ${glyph ? `<span class="slot-glyph slot-header-glyph">${glyph}</span>` : ''}
              <span class="slot-header-name">${slotType}</span>
            </div>
            <div class="slot-header-right">
              <span class="slot-card-count">${upgradeCount} card${upgradeCount === 1 ? '' : 's'}</span>
            </div>
          </div>
        </td>
      </tr>
    `;
  }

  function renderBody(items) {
    if (items.length === 0) {
      tableBody.innerHTML = `<tr><td colspan="${getTableColSpan()}" class="empty-state">No matching cards found.</td></tr>`;
      return;
    }

    if (currentTab === 'changes') {
      tableBody.innerHTML = items.map(item => renderChangesRow(item)).join('');
      attachRowEvents();
      return;
    }

    if (currentTab === 'upgrades') {
      const grouped = groupUpgradesBySlot(items);
      let html = '';
      for (const group of grouped) {
        html += renderSlotHeaderRow(group.slot, group.items.length);
        html += group.items.map(item => renderCardRow(item)).join('');
      }
      tableBody.innerHTML = html;
      attachRowEvents();
      return;
    }

    // Faction tabs: pilots grouped by chassis, followed by faction-restricted upgrades grouped by slot
    const pilots = items.filter(isPilotCard);
    const upgrades = items.filter(i => !isPilotCard(i));

    let html = '';
    if (pilots.length > 0) {
      const groupedPilots = groupPilotsByChassis(pilots);
      for (const group of groupedPilots) {
        html += renderChassisHeaderRow(group.ship, group.items.length);
        html += group.items.map(item => renderCardRow(item)).join('');
      }
    }

    if (upgrades.length > 0) {
      const groupedUpgrades = groupUpgradesBySlot(upgrades);
      for (const group of groupedUpgrades) {
        html += renderSlotHeaderRow(group.slot, group.items.length);
        html += group.items.map(item => renderCardRow(item)).join('');
      }
    }

    tableBody.innerHTML = html;
    attachRowEvents();
  }

  function attachRowEvents() {
    tableBody.querySelectorAll('tr.clickable').forEach(tr => {
      tr.addEventListener('click', (e) => {
        if (e.target.closest('a, button:not(.chassis-cell)')) return;
        const chassisCell = e.target.closest('.chassis-cell');
        if (chassisCell) {
          const wasActive = chassisCell.classList.contains('active-tip');
          document.querySelectorAll('.chassis-cell.active-tip').forEach(c => c.classList.remove('active-tip'));
          if (!wasActive) {
            chassisCell.classList.add('active-tip');
            setTimeout(() => {
              chassisCell.classList.remove('active-tip');
            }, 3000);
          }
          return;
        }
        const key = tr.dataset.key;
        openDetails({ card: key });
      });
    });

    tableBody.querySelectorAll('button.chassis-dial-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const shipXws = btn.dataset.ship;
        openDetails({ ship: shipXws });
      });
    });

    tableBody.querySelectorAll('tr.chassis-header-row').forEach(tr => {
      tr.addEventListener('click', (e) => {
        if (e.target.tagName === 'BUTTON' || e.target.closest('button')) return;
        const shipXws = tr.dataset.shipXws;
        if (shipXws) openDetails({ ship: shipXws });
      });
    });
  }

  function renderDiffBadge(diff, hasCostChange, isNewCard) {
    if (isNewCard) {
      return `<span class="diff-badge diff-new" title="New card">NEW</span>`;
    }
    if (diff !== null && diff !== undefined && diff !== 0) {
      if (diff < 0) {
        return `<span class="diff-badge diff-buff" title="Buff: ${diff} points">${diff}</span>`;
      }
      return `<span class="diff-badge diff-nerf" title="Nerf: +${diff} points">+${diff}</span>`;
    }
    if (hasCostChange) {
      return `<span class="diff-badge diff-changed" title="Variable points updated"><span class="full-label">changed</span><span class="compact-label">Var.</span></span>`;
    }
    return `<span class="diff-badge diff-neutral">-</span>`;
  }

  function escapeHtml(value) {
    return String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function renderCommitChips(changes) {
    const commits = new Map();
    for (const { commit } of changes) {
      if (commit?.sha) commits.set(commit.fullSha, commit);
    }
    if (!commits.size) return '<span class="text-dim">-</span>';
    return [...commits.values()].map(commit =>
      `<a class="commit-chip" href="${commit.url}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(commit.message || '')}">#${commit.sha}</a>`
    ).join(' ');
  }

  function renderTypeCell(item) {
    const name = escapeHtml(item.shipName || item.type);
    const glyph = item.shipFontGlyph || item.slotFontGlyph;
    const iconClass = isPilotCard(item) ? 'xwing-ship' : 'slot-glyph';
    if (!glyph) return name;
    return `<button type="button" class="chassis-cell" title="${name}" aria-label="${name}">
      <span class="${iconClass} chassis-icon-glyph" aria-hidden="true">${escapeHtml(glyph)}</span>
      <span class="chassis-text-label">${name}</span>
      <span class="chassis-tooltip">${name}</span>
    </button>`;
  }

  function renderPointsCell(item) {
    const variable = item.cost?.variable;
    const current = showHistory && priceColumns.current;
    const source = current && item.history?.[current.label] != null
      ? XWingCatalog.priceSource(current, fallbackMonths[item.key], item.key) : '';
    return `<td class="col-cost"><span class="points-curr ${variable ? 'points-variable' : ''}"${source ? ` title="${escapeHtml(source)}"` : ''}>${item.pointsFormatted}</span></td>`;
  }

  function renderChangesRow(item) {
    const changesList = item.recentChanges || [];
    const costChange = changesList.find(c => c.type === 'cost');
    const paramChanges = changesList.filter(c => c.type !== 'cost');

    const isNew = changesList.some(c => c.type === 'added');
    const diffHtml = costChange
      ? renderDiffBadge(costChange.diff, true, false)
      : (isNew ? renderDiffBadge(null, false, true) : '<span class="diff-badge diff-neutral">-</span>');

    const prevPointsHtml = costChange ? costChange.oldFormatted : '-';

    const paramsHtml = paramChanges.length > 0
      ? paramChanges.map(p => `<span class="param-changed-badge" title="${escapeHtml(p.summary)}">${escapeHtml(p.summary)}</span>`).join(' ')
      : '<span class="text-dim">Points only</span>';

    return `<tr class="clickable" data-key="${item.key}">
      <td class="col-sticky-name">
        <div class="card-name-container">
          <span class="card-title">${item.name}</span>
        </div>
      </td>
      <td class="col-type">${renderTypeCell(item)}</td>
      ${renderPointsCell(item)}
      <td class="col-diff">${diffHtml}</td>
      <td class="col-prevpoints"><span class="points-hist">${prevPointsHtml}</span></td>
      <td class="col-paramchanges">${paramsHtml}</td>
      <td class="col-commit">${renderCommitChips(changesList)}</td>
      ${renderHistoryCells(item)}
    </tr>`;
  }

  function renderCardRow(item) {
    const isPilot = isPilotCard(item);
    const hasChanges = item.recentChanges && item.recentChanges.length > 0;
    const hasCostChange = hasChanges && item.recentChanges.some(c => c.type === 'cost');
    const isNew = hasChanges && item.recentChanges.some(c => c.type === 'added');
    const formatChange = hasChanges && item.recentChanges.find(c => c.type === 'format');
    const kwChange = hasChanges && item.recentChanges.find(c => c.type === 'keywords');
    const slotsChange = hasChanges && item.recentChanges.find(c => c.type === 'slots');
    const restChange = hasChanges && item.recentChanges.find(c => c.type === 'restrictions');

    const format = XWingCatalog.formatFor(item);

    let bullets = '';
    if (item.limited === 1) bullets = '<span class="card-unique-dot">•</span>';
    else if (item.limited === 2) bullets = '<span class="card-unique-dot">••</span>';
    else if (item.limited === 3) bullets = '<span class="card-unique-dot">•••</span>';

    let extraTag = '';
    if (item.xws && item.xws.endsWith('-lsl')) {
      extraTag = '<span class="card-tag tag-lsl">LSL</span>';
    } else if (item.standardLoadout) {
      extraTag = '<span class="card-tag tag-sl">SL</span>';
    }

    // Upgrade Bar / Slots rendered with font glyphs
    const slotBarHtml = isPilot ? renderSlotBar(item.slots) : (item.slots && item.slots.length > 0 ? renderSlotBar(item.slots) : '<span class="text-dim">-</span>');

    // Restrictions
    let restText = '';
    if (item.restrictions && item.restrictions.length > 0) {
      restText = item.restrictions.map(r => {
        if (r.factions) return r.factions.join(', ');
        if (r.sizes) return r.sizes.join(', ') + ' ship';
        if (r.ships) return r.ships.join(', ');
        return JSON.stringify(r);
      }).join('; ');
    }

    const kwHtml = (item.keywords || []).map(k => `<span class="keyword-chip">${k}</span>`).join('');

    return `<tr class="clickable ${hasChanges ? 'cell-highlight-blue' : ''}" data-key="${item.key}">
      <td class="col-sticky-name">
        <div class="card-name-container">
          <span class="card-title">
            ${isPilot ? renderInitiative(item.initiative) : ''}
            <span>${bullets ? `${bullets}&nbsp;` : ''}${item.name}</span>
            ${extraTag}
          </span>
          ${item.caption ? `<span class="card-caption">${item.caption}</span>` : ''}
        </div>
      </td>
      <td class="col-type">${renderTypeCell(item)}</td>
      <td class="col-slots">
        ${slotBarHtml}
        ${slotsChange ? `<span class="param-changed-badge" title="${escapeHtml(slotsChange.summary)}">Slots</span>` : ''}
      </td>
      <td class="col-format">
        <span class="format-${format.id}">${format.label}</span>
        ${formatChange ? `<span class="param-changed-badge" title="${escapeHtml(formatChange.summary)}">Moved</span>` : ''}
      </td>
      <td class="col-restrictions">
        <span style="font-size: 0.78rem; color: var(--text-muted);">${restText || '-'}</span>
        ${restChange ? `<span class="param-changed-badge" title="${escapeHtml(restChange.summary)}">Updated</span>` : ''}
      </td>
      <td class="col-keywords">
        ${kwHtml || '<span class="text-dim">-</span>'}
        ${kwChange ? `<span class="param-changed-badge" title="${escapeHtml(kwChange.summary)}">+Kw</span>` : ''}
      </td>
      <td class="col-commit">${renderCommitChips(item.recentChanges)}</td>
      ${renderPointsCell(item)}
      <td class="col-diff">${renderDiffBadge(item.diff, hasCostChange, isNew)}</td>
      ${renderHistoryCells(item)}
    </tr>`;
  }

  function renderManeuverDial(dialArray) {
    if (!dialArray || !Array.isArray(dialArray) || dialArray.length === 0) return '';

    // Group maneuvers by speed (0 to 5)
    const maneuversBySpeed = {};
    dialArray.forEach(m => {
      const speed = parseInt(m[0], 10);
      const bearing = m[1];
      const diff = m[2];
      if (!maneuversBySpeed[speed]) maneuversBySpeed[speed] = [];
      maneuversBySpeed[speed].push({ bearing, diff });
    });

    const diffClassMap = {
      'B': 'maneuver-blue',
      'W': 'maneuver-white',
      'R': 'maneuver-red',
      'P': 'maneuver-purple'
    };

    // Columns: [S-Loop/T-Roll Left, Turn Left, Bank Left, Straight, Bank Right, Turn Right, K-Turn/Stationary, S-Loop/T-Roll Right]
    const speeds = Object.keys(maneuversBySpeed).map(s => parseInt(s, 10)).sort((a, b) => b - a);

    let rowsHtml = speeds.map(speed => {
      const list = maneuversBySpeed[speed];
      const cells = new Array(8).fill('');

      list.forEach(m => {
        const info = BEARING_GLYPHS[m.bearing] || { glyph: m.bearing, name: m.bearing, col: 3 };
        const cls = diffClassMap[m.diff] || 'maneuver-white';
        cells[info.col] = `<span class="maneuver-glyph ${cls}" title="${info.name}">${info.glyph}</span>`;
      });

      return `<tr>
        <td class="dial-speed-cell">${speed}</td>
        ${cells.map(c => `<td>${c}</td>`).join('')}
      </tr>`;
    }).join('');

    return `
      <div class="detail-section">
        <div class="detail-section-title">Maneuver Dial</div>
        <table class="maneuver-dial-table">
          <thead>
            <tr style="color: var(--text-dim); font-size: 0.72rem;">
              <th title="Speed">Spd</th><th title="Special left">Sp</th><th>Turn</th><th>Bank</th>
              <th title="Straight">Str</th><th>Bank</th><th>Turn</th><th title="Koiogran Turn">K</th><th title="Special right">Sp</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function renderShipStatsAndActions(ship, pilot) {
    if (!ship) return '';

    // Stats
    const statGlyphs = {
      'agility': { glyph: '^', cls: 'stat-agility', label: 'Agility' },
      'hull': { glyph: '&', cls: 'stat-hull', label: 'Hull' },
      'shields': { glyph: '*', cls: 'stat-shields', label: 'Shields' },
      'energy': { glyph: '(', cls: 'stat-energy', label: 'Energy' },
      'force': { glyph: 'h', cls: 'stat-force', label: 'Force' },
      'charge': { glyph: 'g', cls: 'stat-charge', label: 'Charge' },
      'attack': { glyph: '%', cls: 'stat-attack', label: 'Attack' }
    };

    let statsHtml = '';
    if (ship.stats && Array.isArray(ship.stats)) {
      statsHtml = `<div class="ship-stats-bar">${ship.stats.map(s => {
        const meta = statGlyphs[s.type] || { glyph: s.type[0], cls: 'stat-hull', label: s.type };
        const arc = s.arc ? `<span class="game-symbol-glyph symbol-arc" style="font-size: 0.9em;">{</span>` : '';
        return `<span class="ship-stat-pill ${meta.cls}" title="${meta.label}">
          <span class="xwing-icon">${meta.glyph}</span> ${arc} ${s.value}
        </span>`;
      }).join('')}</div>`;
    }

    // Actions
    let actionsHtml = '';
    const actions = pilot?.shipActions ?? ship.actions;
    if (Array.isArray(actions)) {
      actionsHtml = `<div class="ship-actions-bar">${actions.map(a => {
        const actKey = a.type.toLowerCase().replace(/[^a-z]/g, '');
        const meta = SYMBOL_MAP[actKey] || { glyph: a.type[0] };
        const diffCls = a.difficulty === 'Red' ? 'action-difficulty-red' : (a.difficulty === 'Purple' ? 'action-difficulty-purple' : 'action-difficulty-white');

        let linkedHtml = '';
        if (a.linked) {
          const lKey = a.linked.type.toLowerCase().replace(/[^a-z]/g, '');
          const lMeta = SYMBOL_MAP[lKey] || { glyph: a.linked.type[0] };
          const lDiffCls = a.linked.difficulty === 'Red' ? 'action-difficulty-red' : (a.linked.difficulty === 'Purple' ? 'action-difficulty-purple' : 'action-difficulty-white');
          linkedHtml = ` <span class="xwing-icon" style="color: var(--text-dim);">></span> <span class="action-pill ${lDiffCls}"><span class="xwing-icon action-icon">${lMeta.glyph}</span> ${a.linked.type}</span>`;
        }

        return `<span class="action-pill ${diffCls}">
          <span class="xwing-icon action-icon">${meta.glyph}</span> ${a.type}
        </span>${linkedHtml}`;
      }).join('')}</div>`;
    }

    return `
      <div class="detail-section">
        <div class="detail-section-title">Ship Statistics & Action Bar</div>
        ${statsHtml}
        ${actionsHtml}
      </div>
    `;
  }

  async function openDetails(target) {
    detail = target;
    updateRoute(true);
    const content = document.getElementById('drawerContent');
    const card = target.card && [...appData.pilots, ...appData.upgrades].find(item => item.key === target.card);
    document.getElementById('drawerTitle').textContent = card ? card.name : appData.ships[target.ship].name;
    content.textContent = 'Loading details…';
    content.scrollTop = 0;
    modalBackdrop.classList.add('open');

    const [details, history] = await Promise.allSettled([
      XWingBundles.details(), card ? ensureHistoryLoaded() : null
    ]);
    if (detail !== target) return;
    const bundle = details.value || { cards: {}, ships: {} };
    const xws = target.ship || card.shipXws;
    const ship = xws && { ...appData.ships[xws], ...bundle.ships[xws] };
    if (card) renderCardDrawer({ ...card, ...bundle.cards[card.key] }, ship);
    else renderShipDrawer(ship);
    if (details.status === 'rejected' || history.status === 'rejected') {
      const warning = document.createElement('p');
      warning.textContent = 'Some details could not load. Reopen this card to retry.';
      content.prepend(warning);
    }
  }

  function renderShipDrawer(ship) {
    const shipXws = ship.xws;
    const drawerTitle = document.getElementById('drawerTitle');
    const drawerContent = document.getElementById('drawerContent');

    let titleGlyph = '';
    if (ship.fontGlyph) {
      titleGlyph = `<span class="xwing-ship" style="font-size: 1.8rem; margin-right: 0.5rem; color: var(--accent-blue);">${ship.fontGlyph}</span>`;
    }

    drawerTitle.innerHTML = `${titleGlyph} ${ship.name}`;

    const statsActionsHtml = renderShipStatsAndActions(ship);
    const dialHtml = renderManeuverDial(ship.dial);

    // List pilots for this ship (matching current faction if on a faction tab)
    const factionPilots = appData.pilots.filter(p => {
      if (p.shipXws !== shipXws || !XWingCatalog.matchesFormat(p, formatSelect.value)) return false;
      if (currentTab !== 'changes' && currentTab !== 'upgrades' && p.faction !== currentTab) return false;
      return true;
    });

    let pilotsSectionHtml = '';
    if (factionPilots.length > 0) {
      pilotsSectionHtml = `
        <div class="detail-section">
          <div class="detail-section-title">Pilots (${factionPilots.length})</div>
          <div style="display: flex; flex-direction: column; gap: 0.4rem;">
            ${factionPilots.map(p => `
              <div class="clickable" data-pilot-key="${p.key}" style="display: flex; justify-content: space-between; align-items: center; padding: 0.45rem 0.65rem; background: rgba(255,255,255,0.04); border-radius: 4px; font-size: 0.85rem; cursor: pointer; transition: background 0.15s;">
                <div style="display: flex; align-items: center; gap: 0.4rem;">
                  ${renderInitiative(p.initiative)}
                  <strong>${p.name}</strong>
                  ${p.caption ? `<span class="card-caption" style="margin-left: 0.25rem;">${p.caption}</span>` : ''}
                </div>
                <div style="display: flex; align-items: center; gap: 0.75rem;">
                  <span class="points-curr">${p.pointsFormatted}</span>
                </div>
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    drawerContent.innerHTML = `
      ${statsActionsHtml}
      ${dialHtml}
      ${pilotsSectionHtml}
    `;

    drawerContent.querySelectorAll('[data-pilot-key]').forEach(el => {
      el.addEventListener('click', () => {
        const key = el.dataset.pilotKey;
        openDetails({ card: key });
      });
    });

  }

  function renderPointsTrendGraph(currentHist) {
    if (!Object.keys(currentHist).length) return '';

    // Collect all cycles in chronological order (oldest to newest)
    const cyclesList = appData.historyCycles.slice().reverse();

    const dataPoints = [];
    cyclesList.forEach(cycle => {
      const rawVal = currentHist?.[cycle];
      if (rawVal !== undefined && rawVal !== null && rawVal !== '' && rawVal !== '-') {
        const strVal = String(rawVal).trim();
        if (/^-?\d+(\.\d+)?$/.test(strVal)) {
          const num = parseFloat(strVal);
          if (!isNaN(num)) {
            dataPoints.push({
              cycle,
              val: num,
              raw: strVal
            });
          }
        }
      }
    });

    if (dataPoints.length === 0) {
      return `
        <div class="timeline-graph-empty">
          <span>⚡ Variable point cost depends on ship attributes (see timeline below).</span>
        </div>
      `;
    }

    if (dataPoints.length === 1) {
      const p = dataPoints[0];
      return `
        <div class="timeline-graph-single">
          <div class="timeline-trend-badge trend-stable">
            <span class="trend-icon">★</span>
            <span class="trend-label">${p.cycle} · <strong>${p.val} pts</strong></span>
          </div>
        </div>
      `;
    }

    const firstPt = dataPoints[0];
    const lastPt = dataPoints[dataPoints.length - 1];
    const delta = lastPt.val - firstPt.val;

    let trendClass = 'trend-stable';
    let trendIcon = '➡️';
    let trendText = dataPoints.every(point => point.val === firstPt.val)
      ? `Stable across ${dataPoints.length} cycles (${lastPt.val} pts)`
      : `No net change since ${firstPt.cycle} (${lastPt.val} pts)`;

    if (delta < 0) {
      trendClass = 'trend-buff';
      trendIcon = '▼';
      trendText = `Buff: ${delta} pts since ${firstPt.cycle} (${firstPt.val} → ${lastPt.val})`;
    } else if (delta > 0) {
      trendClass = 'trend-nerf';
      trendIcon = '▲';
      trendText = `Nerf: +${delta} pts since ${firstPt.cycle} (${firstPt.val} → ${lastPt.val})`;
    }

    const svgWidth = 520;
    const svgHeight = 135;
    const padL = 36;
    const padR = 24;
    const padT = 20;
    const padB = 26;

    const plotW = svgWidth - padL - padR;
    const plotH = svgHeight - padT - padB;

    let minVal = Math.min(...dataPoints.map(d => d.val));
    let maxVal = Math.max(...dataPoints.map(d => d.val));
    if (minVal === maxVal) {
      minVal = Math.max(0, minVal - 2);
      maxVal = maxVal + 2;
    } else {
      const span = maxVal - minVal;
      const margin = Math.max(1, Math.ceil(span * 0.15));
      minVal = Math.max(0, minVal - margin);
      maxVal = maxVal + margin;
    }

    const n = dataPoints.length;
    const coords = dataPoints.map((d, idx) => {
      const x = padL + (idx / (n - 1)) * plotW;
      const yRatio = (d.val - minVal) / (maxVal - minVal);
      const y = padT + (1 - yRatio) * plotH;
      return { ...d, x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10 };
    });

    const linePath = coords.map((c, i) => `${i === 0 ? 'M' : 'L'} ${c.x} ${c.y}`).join(' ');
    const bottomY = padT + plotH;
    const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${bottomY} L ${coords[0].x} ${bottomY} Z`;

    const midVal = Math.round((minVal + maxVal) / 2);
    const midY = padT + (1 - (midVal - minVal) / (maxVal - minVal)) * plotH;
    const maxY = padT;
    const minY = bottomY;

    function formatCycleLabel(cycle) {
      const parts = cycle.split(' ');
      if (parts.length === 2) {
        return `${parts[0].slice(0, 1)}'${parts[1].slice(-2)}`;
      }
      return cycle;
    }

    const gridHtml = `
      <line x1="${padL}" y1="${minY}" x2="${padL + plotW}" y2="${minY}" class="graph-grid-line" />
      <line x1="${padL}" y1="${midY}" x2="${padL + plotW}" y2="${midY}" class="graph-grid-line dashed" />
      <line x1="${padL}" y1="${maxY}" x2="${padL + plotW}" y2="${maxY}" class="graph-grid-line dashed" />
      <text x="${padL - 6}" y="${minY + 3}" class="graph-axis-label">${Math.round(minVal)}</text>
      <text x="${padL - 6}" y="${midY + 3}" class="graph-axis-label">${midVal}</text>
      <text x="${padL - 6}" y="${maxY + 3}" class="graph-axis-label">${Math.round(maxVal)}</text>
    `;

    let dotsHtml = '';
    coords.forEach((c, idx) => {
      let dotColorClass = 'dot-neutral';
      if (idx > 0) {
        if (c.val < coords[idx - 1].val) dotColorClass = 'dot-buff';
        else if (c.val > coords[idx - 1].val) dotColorClass = 'dot-nerf';
      }

      const valChanged = (idx === 0 || idx === coords.length - 1 || c.val !== coords[idx - 1].val);
      const textLabel = valChanged ? `<text x="${c.x}" y="${Math.max(12, c.y - 7)}" class="graph-point-label">${c.val}</text>` : '';

      dotsHtml += `
        <g class="graph-point-group">
          <title>${c.cycle}: ${c.val} pts</title>
          <circle cx="${c.x}" cy="${c.y}" r="4" class="graph-dot ${dotColorClass}" />
          ${textLabel}
          <text x="${c.x}" y="${svgHeight - 8}" class="graph-x-label">${formatCycleLabel(c.cycle)}</text>
        </g>
      `;
    });

    return `
      <div class="timeline-graph-wrapper">
        <div class="timeline-trend-badge ${trendClass}">
          <span class="trend-icon">${trendIcon}</span>
          <span class="trend-label">Points Trend: <strong>${trendText}</strong></span>
        </div>
        <div class="timeline-svg-container">
          <svg class="timeline-svg" viewBox="0 0 ${svgWidth} ${svgHeight}" preserveAspectRatio="xMidYMid meet">
            <defs>
              <linearGradient id="trendAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="var(--term-cyan, #38bdf8)" stop-opacity="0.28" />
                <stop offset="100%" stop-color="var(--term-cyan, #38bdf8)" stop-opacity="0.0" />
              </linearGradient>
            </defs>
            ${gridHtml}
            <path d="${areaPath}" fill="url(#trendAreaGrad)" class="graph-area-path" />
            <path d="${linePath}" fill="none" class="graph-line-path" />
            ${dotsHtml}
          </svg>
        </div>
      </div>
    `;
  }

  function renderFormatTimeline(item) {
    const moves = item.formatMoves;
    const formats = XWingCatalog.availableFormats(item);
    if (!formats.length) formats.push(XWingCatalog.formatFor(item));
    const initial = moves.at(-1);
    const rows = moves.map(move => `
      <li>
        <code>${move.to === 'HEAD' ? 'Unreleased' : escapeHtml(move.to)}</code>
        <div>
          ${move.changes.map(change => `
            <div class="format-edit">
              <strong class="${change.added ? 'format-added' : 'format-removed'}">
                ${change.added ? '+' : '−'} ${escapeHtml(change.label)}
              </strong>
              ${change.commit ? renderCommitChips([change]) : '<small>Source unavailable</small>'}
            </div>`).join('')}
        </div>
      </li>`).join('');

    return `
      <div class="format-now">
        Now
        ${formats.map(format => `<span class="format-${format.id}">${format.label}</span>`).join('')}
      </div>
      <ol class="format-timeline">
        ${rows}
        <li><code>${escapeHtml(initial.from)}</code>
          <span>${escapeHtml(initial.before.join(' · ') || 'No Legacy format')}</span>
        </li>
      </ol>`;
  }

  function renderFormatHistory(item) {
    if (!item.formatMoves?.length) return '';
    return `
      <section class="detail-section format-history" aria-labelledby="formatHistoryTitle">
        <div class="detail-section-title">
          <span id="formatHistoryTitle">Format history</span>
          <span class="param-changed-badge">Moved</span>
        </div>
        ${renderFormatTimeline(item)}
      </section>`;
  }

  function renderCardHistory(item) {
    const currentHist = item.history || {};
    const timeline = XWingCatalog.priceTimeline(appData.cycles, currentHist, fallbackMonths[item.key], item.key);
    const historyRowsHtml = timeline.map(({ label, month, price, diff, source }) => {
      const badge = diff ? renderDiffBadge(diff, true, false) : '';
      return `<tr>
        <td><time datetime="${month}">${label}</time></td>
        <td>${escapeHtml(price)} ${badge}</td>
        <td>${source}</td>
      </tr>`;
    }).join('') || `<tr><td>Current</td><td>${item.pointsFormatted}</td><td>${appData.meta.version}</td></tr>`;

    return `
      <div class="detail-section">
        <div class="detail-section-title">Retrospective Points Timeline</div>
        <div id="drawerHistGraphContainer">
          ${renderPointsTrendGraph(currentHist)}
        </div>
        <table class="history-table">
          <thead><tr><th>Cycle</th><th>Points</th><th>Source</th></tr></thead>
          <tbody>${historyRowsHtml}</tbody>
        </table>
      </div>
    `;
  }

  function renderCardDrawer(item, ship) {
    const drawerTitle = document.getElementById('drawerTitle');
    const drawerContent = document.getElementById('drawerContent');

    const isPilot = isPilotCard(item);

    let titleGlyph = '';
    if (isPilot && item.shipFontGlyph) {
      titleGlyph = `<span class="xwing-ship" style="font-size: 1.8rem; margin-right: 0.5rem; color: var(--accent-blue);">${item.shipFontGlyph}</span>`;
    } else if (item.slotFontGlyph) {
      titleGlyph = `<span class="slot-glyph" style="font-size: 1.3rem; width: 28px; height: 28px; margin-right: 0.5rem; color: var(--accent-gold);">${item.slotFontGlyph}</span>`;
    }

    drawerTitle.innerHTML = `${titleGlyph} ${escapeHtml(item.name)}`;

    const imgHtml = item.image ? `
      <div class="card-image-frame">
        <img class="card-image-preview" src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" loading="lazy" />
      </div>` : '';

    const statsActionsHtml = ship ? renderShipStatsAndActions(ship, item) : '';
    const dialHtml = ship ? renderManeuverDial(ship.dial) : '';

    const abilityHtml = item.ability ? `
      <div class="detail-section">
        <div class="detail-section-title">Ability & Card Text</div>
        <div class="ability-text">${renderGameText(item.ability)}</div>
      </div>
    ` : '';

    const shipAbilityHtml = item.shipAbility ? `
      <div class="detail-section">
        <div class="detail-section-title">Ship Ability: ${item.shipAbility.name}</div>
        <div class="ability-text">${renderGameText(item.shipAbility.text)}</div>
      </div>
    ` : '';

    const historySectionHtml = renderCardHistory(item);

    let changesSectionHtml = '';
    const cardChanges = item.recentChanges || [];
    if (cardChanges.length > 0) {
      changesSectionHtml = `
        <div class="detail-section">
          <div class="detail-section-title">Recent Parameter & Points Changes</div>
          <div style="display: flex; flex-direction: column; gap: 0.5rem;">
            ${cardChanges.map(c => `
              <div style="font-size: 0.85rem; padding: 0.5rem; background: rgba(255,255,255,0.04); border-radius: 4px; border-left: 3px solid #38bdf8;">
                <div><strong>${escapeHtml(c.summary)}</strong></div>
                ${c.label && c.type !== 'cost' ? `<div>${escapeHtml(c.oldFormatted)} → ${escapeHtml(c.newFormatted)}</div>` : ''}
                ${c.commit ? `<div style="margin-top: 0.35rem;">Commit: <a class="commit-chip" href="${c.commit.url}" target="_blank">#${c.commit.sha} - ${escapeHtml(c.commit.message)}</a></div>` : ''}
              </div>
            `).join('')}
          </div>
        </div>
      `;
    }

    let restrictionsHtml = '';
    if (item.restrictions && item.restrictions.length > 0) {
      const restText = item.restrictions.map(r => {
        if (r.factions) return r.factions.join(', ');
        if (r.sizes) return r.sizes.join(', ') + ' ship';
        if (r.ships) return r.ships.join(', ');
        return JSON.stringify(r);
      }).join('; ');
      restrictionsHtml = `
        <div class="detail-section">
          <div class="detail-section-title">Restrictions</div>
          <div style="font-size: 0.9rem; color: var(--text-primary);">${restText}</div>
        </div>
      `;
    }

    drawerContent.innerHTML = `
      ${imgHtml}
      ${statsActionsHtml}
      ${abilityHtml}
      ${shipAbilityHtml}
      ${dialHtml}
      ${restrictionsHtml}
      ${changesSectionHtml}
      ${historySectionHtml}
      ${renderFormatHistory(item)}
    `;

  }

  function closeModal() {
    if (!detail) return;
    detail = null;
    modalBackdrop.classList.remove('open');
    updateRoute();
  }

  async function exportCSV() {
    if (showHistory && !historyLoaded) {
      exportBtn.disabled = true;
      exportBtn.innerHTML = '<span>⏳ Exporting...</span>';
      try {
        await ensureHistoryLoaded();
      } catch (e) {
        console.warn('Could not load history for export:', e);
      } finally {
        exportBtn.disabled = false;
        exportBtn.innerHTML = '<span>📥 Export CSV</span>';
      }
    }

    const items = sortItems(getFilteredItems());
    if (items.length === 0) {
      alert('No items to export.');
      return;
    }

    const headers = ['Format', 'Type', 'Name', 'UpgradeBar', 'Restrictions', 'Keywords',
      'CurrentPoints', 'ChangeVs' + appData.meta.previousTag, ...historyColumns().map(c => c.month)];

    const rows = items.map(item => {
      const isPilot = isPilotCard(item);
      const type = item.shipName || item.type || '';
      const format = XWingCatalog.formatFor(item).label;
      const slots = isPilot ? (item.slots || []).join(', ') : (item.slots ? item.slots.join(', ') : '');
      const rest = (item.restrictions || []).map(r => JSON.stringify(r)).join('; ');
      const kw = (item.keywords || []).join(', ');
      const diff = item.diff !== null && item.diff !== undefined ? item.diff : '';

      const r = [
        `"${format}"`,
        `"${type.replace(/"/g, '""')}"`,
        `"${item.name.replace(/"/g, '""')}"`,
        `"${slots}"`,
        `"${rest.replace(/"/g, '""')}"`,
        `"${kw.replace(/"/g, '""')}"`,
        `"${item.pointsFormatted.replace(/"/g, '""')}"`,
        `"${diff}"`
      ];

      for (const cycle of historyColumns()) {
        const value = String(item.history?.[cycle.label] ?? '');
        r.push(`"${value.replace(/"/g, '""')}"`);
      }

      return r.join(',');
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `xwing-legacy-points-${currentTab}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  window.addEventListener('DOMContentLoaded', init);
})();
