# X-Wing 2.0 Legacy — Points Reference & Retrospective Web Architecture

> **Audience**: AI Agents & Maintainers  
> **Status**: Living Architectural Reference  
> **Last Updated**: December 2026
> **Repository**: `xwing-data2-legacy` (Branch: `feat/github-pages-reference`)

---

## 1. Executive Overview & Problem Context

Historically, balance changes and points cycles for Star Wars: X-Wing (Second Edition / 2.0 Legacy) were maintained in a multi-tab **Google Spreadsheet**. While the spreadsheet provided a familiar tabular workspace for the community balance committee, it suffered from critical operational issues:

1. **Desynchronization**: Disconnect between the human-edited spreadsheet and the machine-readable JSON files in `xwing-data2-legacy` consumed by squad builders (YASB Legacy, LaunchBayNext, 4-A7 bot).
2. **Lack of Traceability**: Cell values had no audit trail connecting changes to specific Git commit SHAs, PR reviews, or balance rationale.
3. **Ergonomic Limitations**: Cumbersome on mobile devices, no integrated card artwork or ship maneuver dials, and raw text representations instead of canonical X-Wing typography.
4. **Formatting & Data Typos**: Manual naming mismatches and typos (`Depa Billoba`, `Essara Rill`, incorrect `-lsl` vs `standardLoadout` variants).

The **Web-Interpretation Reference** hosted on GitHub Pages ([https://sogemoge.github.io/xwing-data2-legacy/](https://sogemoge.github.io/xwing-data2-legacy/)) solves these challenges by establishing an automated, zero-infrastructure, static single-page application (SPA) compiled directly from the canonical data and Git history upon each release.

---

## 2. End-to-End System Architecture

```mermaid
flowchart TD
    subgraph RepoData ["Repository Data Sources"]
        Manifest["data/manifest.json"]
        Pilots["data/pilots/**/*.json"]
        Upgrades["data/upgrades/*.json"]
        Baseline["data/retrospective/points_history.json"]
        GitLog["Git History & Tags (fromTag..toTag)"]
        Fonts["data/fonts/ & data/colors.json"]
    end

    subgraph BuildPipeline ["Build & Pipeline (Node.js)"]
        Analyzer["scripts/analyze-release.js"]
        DataGen["scripts/generate-data.js"]
        PagesGen["scripts/generate-pages.js"]
    end

    subgraph StaticArtifacts ["Static Distribution (docs/)"]
        DataJson["docs/data.json & docs/data.js (Active Data)"]
        HistoryJson["docs/history.json & docs/history.js (Partitioned History)"]
        SPA["index.html, catalog.js, app.js, style.css"]
        FontAssets["docs/fonts/* (TTF & glyph maps)"]
    end

    subgraph Hosting ["Deployment & CI/CD"]
        GHA[".github/workflows/deploy-pages.yml"]
        PagesHost["GitHub Pages CDN"]
    end

    Manifest --> DataGen
    Pilots --> DataGen
    Upgrades --> DataGen
    Baseline --> DataGen
    GitLog --> Analyzer
    Analyzer --> DataGen
    Fonts --> PagesGen
    DataGen --> PagesGen

    PagesGen --> DataJson
    PagesGen --> HistoryJson
    PagesGen --> SPA
    PagesGen --> FontAssets

    StaticArtifacts --> GHA
    GHA --> PagesHost
```

---

## 3. Subsystem Breakdown

### 3.1 Release Diff Analyzer (`scripts/analyze-release.js`)
* **Execution**: Executed during data generation. Takes `fromRef` (previous tag) and `toRef` (current tag / HEAD).
* **Git-Native Delta Analysis**:
  * The generator searches numeric version tags reachable from `HEAD` and selects the version in the manifest. Before its tag exists the comparison runs from the last reachable release to `HEAD`. Full history and tags are needed for meaningful results.
  * For 3.12.0 the generator also includes the 3.10.0 to 3.11.0 points changes. It combines changes by typed XWS key and field. A later rules change can coexist with a price change for the same card. The build rejects changes without a matching catalog entry.
  * Scans `git diff --name-only <fromRef> <toRef> -- data/` to limit parsing solely to changed files.
  * Inspects prior JSON state using `git show <fromRef>:<filePath>`.
  * Detects numeric point changes (`diff = new - old`).
  * Detects non-points errata:
    * Format movements (`standard`, `wildspace`, `epic`).
    * Keyword additions/removals (`keywords` array symmetric difference).
    * Upgrade slot bar alterations (`slots` array comparisons).
    * Initiative shifts and ability wording errata.
* **Commit Interlinking**:
  * A link identifies the latest commit for the source file within that comparison. Several changes to different cards in one file can share a link.
  * Executes `git log <fromRef>..<toRef> --format="%h|%H|%s|%an|%ad" -- <filePath>`.
  * Extracts short SHA, full SHA, message, author, date, and pulls detected PR numbers (`#\d+`).
  * Emits canonical GitHub URLs:
    * Commit: `https://github.com/SogeMoge/xwing-data2-legacy/commit/<fullSha>`
    * Pull Request: `https://github.com/SogeMoge/xwing-data2-legacy/pull/<pr>`

### 3.2 Retrospective Baseline Engine (`scripts/build-retrospective-baseline.js`)
* **Authoritative Data Source**:
  * **Strict Data Rule**: External spreadsheets (e.g. Google Sheets) are used **strictly for visual reference** and **MUST NOT be used as a data source**.
  * All points history, card schemas, and identities are derived exclusively from `xwing-data2-legacy` repository files (`data/pilots/**/*.json`, `data/upgrades/*.json`) and git release tags (`3.11.0`, `3.10.0`, `3.9.0`, `3.6.0`, `3.5.0`, `3.2.0`, `3.0.0`, `2.5.3`, `2.4.0`).
* **Namespace Isolation & Pilot vs. Upgrade Disambiguation**:
  * Every card belongs strictly to its card type namespace: `pilot:${xws}` for pilots and `upgrade:${xws}` for upgrades.
  * Eliminates cross-contamination where faction-restricted upgrades sharing a character name (e.g., “Zeb” Orrelios Crew vs. Attack Shuttle pilot; “Chopper” Crew vs. Gauntlet Fighter pilot; Darth Vader Crew vs. TIE Advanced x1 pilot; Luke Skywalker Gunner vs. T-65 pilot) previously collided.
* **Historical Release Matrix**:
  * Keeps intermediate cycles from the baseline and replaces values for known tags. An unpriced Standard Loadout upgrade clears any inherited price for that cycle.
  * Tracks points evolution across historical balance update cycles: `Sep 26` (HEAD / 3.11.0), `Mar 26` (3.10.0), `Dec 25` (3.9.0), `Mar 25` (3.6.0), `Sep 24` (3.5.0), `Mar 24` (3.2.0), `Sep 23` (3.0.0), `Dec 22` (2.5.3), and `Sep 21` (2.4.0), preserving stable legacy points for all intermediate intervals.
* **Persistence**: Stored in [`data/retrospective/points_history.json`](../data/retrospective/points_history.json), keyed cleanly by `${cardType}:${xws}`.

### 3.3 Data & Site Compilers (`scripts/generate-data.js` & `scripts/generate-pages.js`)
* **Partitioned Bundle Architecture**:
  * Ingests manifests, pilots, upgrades, chassis definitions, font mappings, and git diffs.
  * Emits **primary payload**: [`docs/data.json`](./data.json) and [`docs/data.js`](./data.js) containing all active pilots, upgrades, chassis, dials, format flags, and recent release changes without the historical matrix bloat.
  * Emits **partitioned retrospective history**: [`docs/history.json`](./history.json) and [`docs/history.js`](./history.js) containing the historical points matrix keyed by card identifier.
* **Dual Distribution Strategy (Zero-Server `file://` Support)**:
  * In parallel with JSON files, generates `.js` companion files declares (`window.XWING_DATA` and `window.XWING_HISTORY`).
  * When opened via `file:///`, browser CORS security prohibits local `fetch()`. The application gracefully falls back to synchronous globals or dynamic `<script>` injection, providing full offline portability without a web server.
* **Asynchronous On-Demand Lazy Loading**:
  * Initial page load executes in milliseconds since `history.json` is not requested upfront.
  * Clicking **"📜 Show History"**, inspecting a card drawer, or exporting full CSV dynamically triggers `ensureHistoryLoaded()`, binding historical points to the in-memory cards on demand.

### 3.4 Interactive client
[`catalog.js`](./catalog.js) builds sections and filters cards. [`app.js`](./app.js) handles controls, table rendering, drawers and CSV export. Each section references the original card objects so that search, eligibility, export and lazy history agree. Recent Changes joins the summary to the catalog by typed key, including when a pilot and an upgrade share an XWS ID.

* **Design & Typography**:
  * Modern cockpit dark theme utilizing SirJorj's canonical color tokens (`data/colors.json`).
  * Custom TTF font icons: `xwing-miniatures.ttf` (arcs, actions, dice, upgrade slots) and `xwing-miniatures-ships.ttf` (ship chassis silhouettes).
  * Dynamic symbol injection: bracketed text like `[Focus]` or `[1 [Straight]]` is converted into styled font glyphs and maneuver chips.
* **Navigation & Mobile Architecture**:
  * Faction tabs with official faction glyphs and colors.
  * Generic Upgrades tab standardized to the modification upgrade icon (`'m'` in `xwing-miniatures`).
  * Nine icon buttons share the mobile navigation row. Each has an accessible name and pressed state. The table heading displays the selected section and filtered count.
  * **Device & Foldable Detection (`setupLayout`)**: 3-way layout switcher (`Auto` / `Mobile` / `Desktop`) saved to `localStorage`. Automatic detection checks touch capabilities, physical screen dimensions (preventing false desktop zoom on foldables like OnePlus Open), mobile user agents, and viewport widths.
* **Toolbar Architecture (Filters vs. View Split)**:
  * The default view includes cards with at least one Legacy format flag. The separate `No Legacy format` selection exposes all-false variants for inspection. Standard Loadout and LSL tags describe the card variant independently.
  * Search includes captions. Chassis and upgrade types are a union within a selection. Format, change type and search narrow that union. Switching sections resets the type selection and table scroll. Clear filters also resets search, format and change type. View preferences persist.
  * On compact screens the Filters and View panels are mutually exclusive. Desktop shows both control groups inline.
* **Table Column Sequence & Sticky 4-Col Mobile Layout**:
  * **Column Reordering**: The active points columns (`Sep 26` and `Diff`) are positioned at the end of the table right before the retrospective history columns:
    `Name` (sticky) | `Chassis/Slot` (icon) | `Upgrade Bar` | `Format` | `Restrictions` | `Keywords` | `Commit` | `Sep 26` | `Diff` | *(History Cycles...)*
  * **Variant 2 Sticky 4-Col Table**: On mobile, the `Name` column (`col-sticky-name`) stays anchored at `left: 0` during horizontal swipes. Chassis and slot type cells render as icon-only glyphs with tap/hover popover tooltips.
  * Compact headings and wrapped card names keep the pinned column readable. Only the table scrolls sideways.
* **History and CSV**
  * The first entry in `historyCycles` is the current points cycle. Show History appends the remaining cycles to every section, including Recent Changes.
  * The export uses the active filters and includes earlier cycles when visible. Standard Loadout upgrades without a separate cost show `Included`.
* **Chassis Headers & Density**:
  * Pilots grouped by ship chassis with visual header bars showing ship stats and dials.
  * Header toggle button (`showHeaders`) stored in `localStorage` to maximize table density.
* **Card Details Slide-out Drawer**:
  * Full card image/artwork preview.
  * Ship statistics bar and action bar.
  * Maneuver dial matrix (speeds 0–5 color-coded: blue, white, red, purple).
  * Ability text with dynamic game symbols.
  * Changes with links to the associated source file commits.
  * **Retrospective Points Timeline & SVG Trend Graph (`renderPointsTrendGraph`)**:
    * Responsive vector sparkline displaying historical points progression from the earliest cycle (`Sep 21`) to `Sep 26`.
    * Net points delta badges (Buff: `-X pts`, Nerf: `+X pts`, Stable: `0 pts`, Initial release).
    * Avionics HUD styling: glowing curve, gradient fill beneath, min/mid/max gridlines, data dot tooltips, and abbreviated X-axis cycle labels.
    * Asynchronous re-rendering when retrospective history loads on demand, with robust fallback for variable-cost and single-cycle cards.
* **Design Specification Reference**: For exhaustive token tables, color mappings, font glyph charts, and interaction states, see [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md).

### 3.5 CI/CD & Automated Quality Gates (`.github/workflows/deploy-pages.yml`, `tests/pages.test.js`)
* **Zero-Touch Automation**: Deploys to GitHub Pages on every release publication or push to `master`.
* **Jest Test Suite**:
  * Asserts all static files (`data.json`, `data.js`, `style.css`, font TTFs) exist and are non-empty.
  * Checks the rebuilt catalog version, typed change keys, format filtering, silhouette mappings and history cycles.
  * Enforces valid commit URLs on all detected changes.

---

## 4. Evaluation vs. Legacy Google Spreadsheet

| Criteria | Google Spreadsheet Workflow | Current Web Reference (`docs/`) |
| :--- | :--- | :--- |
| **Data Integrity** | Prone to desync with repository JSON; manual data entry. | Build reads the repository catalog. Earlier cycles depend on the retrospective baseline. |
| **Commit Traceability** | None; changes exist without Git context. | Links to relevant file commits. Exact field attribution needs a per-commit comparison. |
| **Game Ergonomics** | Plain text abbreviations (`E`, `1TR`, `Focus`). | **Official X-Wing font icons**, colored maneuver dials, card artwork. |
| **Errata Highlighting** | Hidden in cell comments or inconsistent notes. | **Explicit badges** for format moves, slot changes, keyword edits. |
| **Mobile Friendliness** | Extremely difficult to pan/zoom multi-column sheets. | **Responsive layout** with slide-out drawer, chassis grouping, search. |
| **Editing Capability** | Collaborative multi-user editing directly in cells. | **Read-only**. Changes must be made via Git PR. |

---

## 5. Comparative Architectural Solutions Matrix

| Architecture | Strategy | Data Size & Bandwidth | Query Power | Maintenance & Hosting | Authoring Workflow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Current Implementation**<br>*(SSG Monolithic SPA)* | Precomputed `data.json` + Vanilla JS/DOM in `docs/` | ~2.5 MB single payload (cached after 1st visit) | In-memory JS array filtering; fast for <2,000 records | **Zero cost**; static GitHub Pages, no server | Read-only consumption. Changes authored in JSON/PRs. |
| **2. Multi-Page Static Site (SSG)**<br>*(Astro / 11ty / Starlight)* | Pre-rendered static HTML routes per chassis, faction, and release | ~30–80 KB per page; assets cached | Static routes + client search index (Pagefind / Stork) | **Zero cost**; GitHub Pages / Cloudflare Pages | Read-only; excellent SEO and deep-linking per card. |
| **3. Client-Side Analytical DB (WASM)**<br>*(DuckDB-WASM / SQLite-WASM)* | Parquet or SQLite binary file loaded into browser WASM engine | ~400 KB DB file + ~1.5 MB WASM engine | **Extremely high**; arbitrary SQL queries, aggregations, trend analysis | **Zero cost**; static hosting of binary assets | Read-only; enables community data scientists to run SQL on balance trends. |
| **4. Edge / Serverless API**<br>*(Cloudflare Workers + D1 / Next.js)* | Headless JSON REST/GraphQL endpoints with edge caching | Dynamic payloads (few KB per query); high initial efficiency | High; server-side pagination, arbitrary git ref diffing | Low to Moderate; requires Cloudflare/Vercel account & edge compute limits | Read-only with potential for authenticated draft preview endpoints. |
| **5. Collaborative Hybrid CMS**<br>*(Directus / Baserow / Sheet-to-Git Sync)* | Web-based relational GUI for committee with two-way Git sync | Synced via Webhooks / GitHub Actions | Medium; standard relational views | Moderate; requires hosting CMS or managing Google Cloud Service Accounts | **Full Replacement**: Committee edits in UI/Sheet, action commits to repo. |
| **6. Partitioned Delta-Patch Architecture**<br>*(Chunked Static JSON)* | `meta.json` + `factions/<id>.json` + lazy-loaded `history.json` | ~60 KB initial load; history loaded on-demand | In-memory JS within active partition | **Zero cost**; static GitHub Pages | Read-only; highly optimized for mobile devices. |

---

## 6. Guide for AI Agents & Maintainers

When updating, debugging, or extending the Pages reference, adhere to the following rules:

### 6.1 Code & Asset Locations
* Master site generator: [`scripts/generate-pages.js`](../scripts/generate-pages.js)
* Data compilation & diffs: [`scripts/generate-data.js`](../scripts/generate-data.js) and [`scripts/analyze-release.js`](../scripts/analyze-release.js)
* Static client app: [`docs/index.html`](./index.html), [`docs/app.js`](./app.js), [`docs/style.css`](./style.css)
* Baseline retrospective data: [`data/retrospective/points_history.json`](../data/retrospective/points_history.json)
* Font assets & glyph mappings: [`data/fonts/`](../data/fonts/) and [`data/colors.json`](../data/colors.json)

### 6.2 Essential Commands
```bash
# 1. Regenerate docs/data.json, docs/data.js, and copy font assets
npm run build:pages

# 2. Run automated validation tests for Pages artifacts
npx jest tests/pages.test.js

# 3. Preview the application locally via HTTP server
npm run serve:pages
```

### 6.3 Critical Invariants
1. **Never commit without running `npm run build:pages`**: Any change to pilots or upgrades in `data/` must be reflected in `docs/data.json` and `docs/data.js`.
2. **Dual-Format Invariant**: Both `docs/data.json` and `docs/data.js` must be generated in tandem to preserve offline `file://` compatibility.
3. **Commit Linking Invariant**: Commit links must use full 40-character SHAs (`https://github.com/SogeMoge/xwing-data2-legacy/commit/<fullSha>`).
4. **Historical Column Order**: In `scripts/generate-data.js`, new points cycles must be prepended to `standardCycleOrder` (newest first).
5. **No Framework Dependencies in `docs/`**: The frontend is intentionally zero-dependency Vanilla JS/CSS to ensure instant loading and zero build complexity.

---

## 7. Priorities for replacing the public spreadsheet

1. **Keep one release calendar.** Store each cycle label, source tag and previous balance tag together. Generate the history columns and comparison windows from this list. The baseline script and generator currently carry separate calendars and a special case for 3.12.0. Distinguish an unknown value from an unchanged price.
2. **Trace changes to individual cards.** Compare typed XWS keys at consecutive commits for changed files, including deleted cards. Link each changed field to its own commit. In CI, report missing prices, unresolved references and gaps in the history before publishing.
3. **Ship a smaller first page.** Keep the static application and lazy history. Move artwork URLs, full dials and other drawer data to a second payload, and measure first load on a slow mobile connection. Preserve local opening via the script bundles. Generate the two HTML entry points from one template.
4. **URL Deep-Linking**:
   * Implement URL hash routing (e.g. `/#galacticempire/pilot:soontirfel`) to allow direct linking and sharing of specific cards and chassis drawers.
5. **Release Archive Diff Inspector**:
   * Add a dropdown allowing users to select and compare any two arbitrary historical releases (e.g., `3.9.0` vs `3.10.0`), computed from cached tag diff manifests.
