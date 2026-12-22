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

The [points reference on GitHub Pages](https://sogemoge.github.io/xwing-data2-legacy/) is a static single-page application built from the canonical data and Git history on pushes to `master` and publication of stable releases.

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
        Calendar["scripts/points-calendar.js"]
        Reader["scripts/release-snapshots.js"]
        Analyzer["scripts/analyze-release.js + docs/releases.js"]
        DataGen["scripts/generate-data.js"]
        PagesGen["scripts/generate-pages.js"]
    end

    subgraph StaticArtifacts ["Static Distribution (docs/)"]
        DataJson["docs/data.json & docs/data.js (Active Data)"]
        HistoryJson["docs/history.json & docs/history.js (Partitioned History)"]
        Details["details.json and details.js"]
        Archive["releases-archive.json and releases-archive.js"]
        SPA["index.html and static client"]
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
    GitLog --> Reader
    Reader --> Analyzer
    Calendar --> DataGen
    Analyzer --> DataGen
    Fonts --> PagesGen
    DataGen --> PagesGen

    PagesGen --> Details
    PagesGen --> Archive
    PagesGen --> DataJson
    PagesGen --> HistoryJson
    PagesGen --> SPA
    PagesGen --> FontAssets

    StaticArtifacts --> GHA
    GHA --> PagesHost
```

---

## 3. Subsystem Breakdown

### 3.1 Balance calendar and prices

[points-calendar.js](../scripts/points-calendar.js) preserves the historical calendar through December 2025 (3.9.0). For each subsequent reachable `X.Y.0` release through the manifest version, it compares the release with the immediately preceding numeric tag, including patches. A pending `X.Y.0` uses committed HEAD. Patch releases never create columns.

* One newly added `changelog/YYYY-MM-points-update.md` defines the effective month, even for an update limited to parameters. For example, 3.10.0 shipped in September with a March 2026 report. Editing an existing report has no effect. Multiple new reports in one release fail the build because the snapshot cannot distinguish their prices.
* Without a report, new pilots, upgrades or ships and changes to normalized card parameters or prices use the release commit month. Calendar snapshots also include ship size, stats, dial and actions. Image replacements, file formatting, removals alone and site-only changes leave the calendar unchanged.
* The calendar sorts months newest first. If two balance releases share a month, the later version supplies that column. For example, 3.12.0 changed restrictions in September 2026 after 3.11.0. The comparison dialog keeps both tags. New cards in 3.13.0 started the December 2026 column.
* A patch compares prices with the preceding numeric tag. For cards already priced in the latest balance, `cycle.corrections` records the latest patch tag per typed XWS key. The price reader uses that snapshot only for those cards, including zero and variable prices. The balance tag, other sources and earlier months stay intact. Committed patch previews use HEAD.

Recent Changes, card deltas and CSV exports use the newest reachable tag before the manifest's major.minor series. For example, 3.13.1 compares with 3.12.0 and 3.10.0 compares with 3.9.1. If no earlier series exists, the build falls back to the preceding tag when available. Untagged previews use committed HEAD as the newer endpoint.

The comparison dialog lists reachable numerical tags through the manifest version, newest first. It defaults to the latest published tag in To and uses the same previous minor series rule as Recent Changes for From. Explicit links preserve the selected pair. Each selector disables choices that would make From equal to or newer than To.

Both [generate-data.js](../scripts/generate-data.js) and [build-retrospective-baseline.js](../scripts/build-retrospective-baseline.js) read the same calendar. The latter rewrites the repository baseline explicitly. The normal Pages build reads it without modifying it.

| Source in the drawer | Meaning |
| --- | --- |
| Release tag | The price comes from the card's latest correction in this cycle or the original balance tag. |
| Baseline | The historical column uses a proxy. The Dec 22 column uses 2.5.3, which predates that month. |
| Month and year, e.g. Mar 2024 update | The checked-in retrospective supplies the value for a cycle without a tag or for an ID missing from that cycle's tag. An unpublished cycle is also identified by month. |
| Empty | No price is available. The generator never carries a price across dates or between a pilot and an upgrade. |

Each calendar entry has a month in YYYY-MM format. The build records fallback months by typed key in `history.json` when a tag or baseline lacks a price. The timeline attributes a price change to the newer month only when the two consecutive cycles both have numeric prices. A dash in the retrospective means missing data. CSV headers use the same months.

The generator keeps every upgrade XWS ID for validating pilot references. It excludes unpriced `standardLoadoutOnly` records from the public catalog, its summary, details and CSV. Independently priced cards, including free ones, keep their own IDs. The archive retains raw changes for auditing. The release browser hides upgrades that are only available inside loadouts at both endpoints where they exist.

### 3.2 Release comparisons and commit links

[release-snapshots.js](../scripts/release-snapshots.js) reads each manifest and batches Git objects by blob ID. The generator requires full history and tags. The Legacy repository inherited the commits for 2.4.0 through 2.5.3 from [upstream](https://github.com/xwingtmg/xwing-data2) without their tag refs. The reader pins those seven upstream tags to their original commits and checks ancestry. A full Legacy clone suffices for local builds and CI.

Tagged snapshots must parse strictly. For intermediate revisions only, the reader accepts trailing commas outside strings. A malformed upgrade array with intact XWS properties can establish membership, but supplies no field values.

[analyze-release.js](../scripts/analyze-release.js) compares normalized records by typed XWS key. Slot multiplicity matters. Key order, slot order, artwork URLs and image replacements do not count as gameplay changes. The comparison covers points, format flags, abilities, slots, restrictions, keywords, loadouts and other card attributes. It does not compare the underlying chassis dial or the artwork.

For each changed field the generator follows parents with the same value through formatting commits and merges. It records the commit that introduced the value. If multiple parents have the same value, Git parent order breaks the tie. When evidence is incomplete the UI says the source is unavailable. An XWS rename appears as removal and addition.

The archive stores an initial record and chronological patches for each card that changed. [releases.js](releases.js) reconstructs the two selected endpoints in chronological order and removes net-zero changes. Links with reversed versions open with the older release first. Commit links point to the historical edits. The live catalog only contains cards still present. The comparison includes removed cards and all formats.

The card drawer uses the same format changes as **Moved**. During the coverage check, `collectReleaseHistory` compares consecutive releases, including patches, so a later reversal preserves both moves. The 2.x records lack Legacy flags. Version 3.0.0 establishes the first baseline. New cards, removals and transitions involving bundled-only upgrades do not count as moves. The history bundle stores changes newest first by typed key with the preceding formats and the source commit for each changed flag.

### 3.3 Static files and loading

The generator writes matching JSON and script versions. The script fallback keeps local previews working over `file://`. [bundles.js](bundles.js) shares in-flight requests and retries on a later open after failure. The app ignores a stale drawer response if the user closed it or selected another card.

| Files | Loaded when | Contents |
| --- | --- | --- |
| `data.*` | Initial page | Searchable catalog, stat summaries, release tags, latest changes and calendar |
| `details.*` | First card or ship drawer | Images, ship abilities, actions and maneuver dials |
| `history.*` | Show History, a separately priced card or the Moved filter | Prices, stored-value provenance and format moves |
| `releases-archive.*` | First two-release comparison | Release patches and source commits |

Edit `index.html`. The build refreshes the legacy `poc-terminal.html` entry point from it. Neither the comparison nor the history requires a runtime API token.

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
  * Points and Diff precede the historical columns.
    `Name` (sticky) | `Chassis/Slot` (icon) | `Upgrade Bar` | `Format` | `Restrictions` | `Keywords` | `Commit` | `Points` | `Diff` | *(History Cycles...)*
  * **Variant 2 Sticky 4-Col Table**: On mobile, the `Name` column (`col-sticky-name`) stays anchored at `left: 0` during horizontal swipes. Chassis and slot type cells render as icon-only glyphs with tap/hover popover tooltips.
  * Compact headings and wrapped card names keep the pinned column readable. Only the table scrolls sideways.
* **History and CSV**
  * Show History labels the Points column with the newest cycle and appends only earlier cycles in every section, including Recent Changes. The price tooltip retains the per-card source tag. The drawer and trend graph use the full calendar.
  * The filtered CSV uses CurrentPoints for the latest price and appends the same earlier months as the table when history is visible.
* **Chassis Headers & Density**:
  * Pilots grouped by ship chassis with visual header bars showing ship stats and dials.
  * Header toggle button (`showHeaders`) stored in `localStorage` to maximize table density.
* **Card Details Slide-out Drawer**:
  * Full card image/artwork preview.
  * Ship statistics bar and action bar.
  * Maneuver dial matrix (speeds 0–5 color-coded: blue, white, red, purple).
  * Ability text with dynamic game symbols.
  * Each changed field links to the commit that introduced its value.
  * **Retrospective Points Timeline & SVG Trend Graph (`renderPointsTrendGraph`)**:
    * Responsive vector sparkline displaying historical points progression from the earliest cycle (`Sep 21`) to the latest balance month.
    * Net points delta badges (Buff: `-X pts`, Nerf: `+X pts`, Stable: `0 pts`, Initial release).
    * Avionics HUD styling: glowing curve, gradient fill beneath, min/mid/max gridlines, data dot tooltips, and abbreviated X-axis cycle labels.
    * Asynchronous re-rendering when retrospective history loads on demand, with robust fallback for variable-cost and single-cycle cards.
* **Design Specification Reference**: For exhaustive token tables, color mappings, font glyph charts, and interaction states, see [`docs/DESIGN_SYSTEM.md`](DESIGN_SYSTEM.md).

### 3.5 CI/CD & Automated Quality Gates (`.github/workflows/deploy-pages.yml`, `tests/pages.test.js`)
* Pushes and manual runs on `master` share one Pages concurrency group. A stable `release.published` event queues a `workflow_dispatch` run on `master` with the published tag. This avoids [stale Pages content after a release on the same SHA](https://github.com/actions/deploy-pages/issues/383) and preserves site changes made since the tagged commit. Only the dispatch job has Actions write access.
* The build checks out the selected `master` SHA with full history, rebuilds the site, tests it and verifies that the requested tag appears in the catalog and archive. Only the deployment job has Pages write and OIDC permissions. It compares the public `data.js` and `releases-archive.json` with the uploaded build before reporting success.
* Keep the Pages publishing source set to **GitHub Actions**. The `github-pages` environment allows the `master` branch and release tags. Pull requests and pushes to other branches run the test workflow only.
* **Jest Test Suite**:
  * Asserts all static files (`data.json`, `data.js`, `style.css`, font TTFs) exist and are non-empty.
  * Checks the rebuilt catalog version, typed change keys, format filtering, silhouette mappings and history cycles.
  * [Release tests](../tests/releases.test.js) check the archive against the card sets in every supported tag pair, including real formatting and restriction edits. They also cover missing prices, zero costs, deletions, URL validation and the initial payload size.
  * Each build reports missing current prices, cards with no history, stored fallbacks, unresolved standard loadout upgrade IDs and untraced fields. Missing historical evidence remains visible without inventing a value.

### 3.6 Shared URLs

[routes.js](routes.js) encodes view state in the fragment. Search and filters replace the current URL. Opening a section, a drawer or a comparison pushes a browser history entry. The client validates typed keys and release tags and ignores unknown options. Device mode and theme stay local. A shared table follows the published catalog. A comparison pins both endpoints.

- `#tab=galacticempire&card=pilot%3Amajorvynder` opens a specific pilot.
- `#tab=galacticempire&type=Crew&type=Gunner&format=standard` selects two upgrade types.
- `#tab=changes&from=3.9.1&to=3.10.0&filter=cost` shows March points changes.
- `#tab=changes&from=3.12.0&to=3.13.1&filter=moved` lists each current card with a recorded format change once across all releases. The URL retains the two versions for switching back to a pairwise comparison.

---

## 4. Evaluation vs. Legacy Google Spreadsheet

| Criteria | Google Spreadsheet Workflow | Current Web Reference (`docs/`) |
| :--- | :--- | :--- |
| **Data Integrity** | Prone to desync with repository JSON; manual data entry. | Build reads the repository catalog. Earlier cycles depend on the retrospective baseline. |
| **Commit Traceability** | None; changes exist without Git context. | Field-level commit links from the Git history. |
| **Game Ergonomics** | Plain text abbreviations (`E`, `1TR`, `Focus`). | **Official X-Wing font icons**, colored maneuver dials, card artwork. |
| **Errata Highlighting** | Hidden in cell comments or inconsistent notes. | **Explicit badges** for format moves, slot changes, keyword edits. |
| **Mobile Friendliness** | Extremely difficult to pan/zoom multi-column sheets. | **Responsive layout** with slide-out drawer, chassis grouping, search. |
| **Editing Capability** | Collaborative multi-user editing directly in cells. | **Read-only**. Changes must be made via Git PR. |

---

## 5. Comparative Architectural Solutions Matrix

| Architecture | Strategy | Data Size & Bandwidth | Query Power | Maintenance & Hosting | Authoring Workflow |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1. Current implementation** | Static catalog and on-demand bundles in `docs/` | 3.12.0 initial catalog is about 838 KiB before compression | In-memory filtering and tag comparisons | GitHub Pages | Read-only. Edit JSON through pull requests. |
| **2. Multi-Page Static Site (SSG)**<br>*(Astro / 11ty / Starlight)* | Pre-rendered static HTML routes per chassis, faction, and release | ~30–80 KB per page; assets cached | Static routes + client search index (Pagefind / Stork) | **Zero cost**; GitHub Pages / Cloudflare Pages | Read-only; excellent SEO and deep-linking per card. |
| **3. Client-Side Analytical DB (WASM)**<br>*(DuckDB-WASM / SQLite-WASM)* | Parquet or SQLite binary file loaded into browser WASM engine | ~400 KB DB file + ~1.5 MB WASM engine | **Extremely high**; arbitrary SQL queries, aggregations, trend analysis | **Zero cost**; static hosting of binary assets | Read-only; enables community data scientists to run SQL on balance trends. |
| **4. Edge / Serverless API**<br>*(Cloudflare Workers + D1 / Next.js)* | Headless JSON REST/GraphQL endpoints with edge caching | Dynamic payloads (few KB per query); high initial efficiency | High; server-side pagination, arbitrary git ref diffing | Low to Moderate; requires Cloudflare/Vercel account & edge compute limits | Read-only with potential for authenticated draft preview endpoints. |
| **5. Collaborative Hybrid CMS**<br>*(Directus / Baserow / Sheet-to-Git Sync)* | Web-based relational GUI for committee with two-way Git sync | Synced via Webhooks / GitHub Actions | Medium; standard relational views | Moderate; requires hosting CMS or managing Google Cloud Service Accounts | **Full Replacement**: Committee edits in UI/Sheet, action commits to repo. |
| **6. Partitioned Delta-Patch Architecture**<br>*(Chunked Static JSON)* | `meta.json` + `factions/<id>.json` + lazy-loaded `history.json` | ~60 KB initial load; history loaded on-demand | In-memory JS within active partition | **Zero cost**; static GitHub Pages | Read-only; highly optimized for mobile devices. |

---

## 6. Verification

Use a full checkout with tags and installed dependencies. Rebuild before testing.

```sh
node scripts/validate-json.js
node scripts/generate-pages.js
node node_modules/jest/bin/jest.js tests --ci --runInBand
```

Open the HTML directly and over HTTP. Check that the first load skips the three optional bundles. Test a shared multi-select filter, open and close a card while loading, and verify that reversed comparison links open in chronological order. On mobile, check both themes and the browser Back button.
