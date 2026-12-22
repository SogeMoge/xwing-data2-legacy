# Maintaining the Legacy points reference

Use this guide for changes to the points catalog, historical prices, comparison view or GitHub Pages deployment. Start with the [repository conventions](../AGENTS.md). The [README](../README.md#using-the-points-reference) describes the controls players use.

## 1. Identify the change

| Task | Edit | Check |
| --- | --- | --- |
| Correct a card or add content | [Pilots](../data/pilots/), [upgrades](../data/upgrades/) and [manifest](../data/manifest.json) for new files | Typed XWS ID, cost, format flags, slots and restrictions |
| Start a balance cycle | Card data, version files and [change report](../changelog/) | Automatically detected month, previous balance tag and expected deltas |
| Restore a historical price without a matching tag | [Retrospective](../data/retrospective/points_history.json) and the calendar if the month is missing | Correct card type, source month and evidence for the value |
| Change table behavior | [Catalog and filters](../docs/catalog.js), [app](../docs/app.js), [routes](../docs/routes.js) or [bundle loader](../docs/bundles.js) | Search, counts, links and CSV agree |
| Change release comparisons | [Snapshot reader](../scripts/release-snapshots.js), [commit tracing](../scripts/analyze-release.js), [comparison logic](../docs/releases.js) or [dialog](../docs/comparison.js) | Additions, removals, chronological order and per-field commits |
| Change the UI | [HTML](../docs/index.html), [base CSS](../docs/style.css), [HUD CSS](../docs/terminal.css) and [design system](../docs/DESIGN_SYSTEM.md) | Both themes at phone and desktop widths |

Work on the requested feature branch. Preserve existing edits and submit changes to `master` through a pull request. Run commands from the repository root.

```sh
git status --short --branch
git fetch origin --tags
git rev-parse --is-shallow-repository
npm ci
```

If the checkout is shallow, run `git fetch --unshallow origin --tags`. The build needs the commit graph. The snapshot reader resolves the seven upstream 2.x tags from pinned commits already in the fork. A second remote is unnecessary.

## 2. Update the catalog and history

### Card identity and visibility

- Resolve a card by entity type and XWS ID. For example, `pilot:hansolo` and `upgrade:hansolo` have independent prices and histories. Retain the original XWS IDs in the source files.
- Keep the pilot's `standardLoadout` references intact. The generator excludes an upgrade from the table when `standardLoadoutOnly` is true and `cost` is absent or null. A separately priced version uses its own ID. Zero is a valid cost.
- The default format filter includes any card with `standard`, `wildspace` or `epic` set. With all three false, look under **No Legacy format**. The SL and LSL labels describe variants.
- A faction-restricted upgrade appears in each matching faction. An upgrade without faction restrictions appears under **Generic Upgrades**.

### New balance cycle

1. Apply the approved changes to the source records. Preserve the distinction between fixed costs and costs that vary by size, agility or initiative.
2. For a points release, increment the minor version in [package.json](../package.json) and [data/manifest.json](../data/manifest.json) together. Use the same numeric version for the release tag, without a `v` prefix.
3. Record the update in `changelog/YYYY-MM-points-update.md`. When given a [points change manifest](skills/update-xwing-data2-legacy/scripts/september_2026_points_manifest.json), run the [points validator](skills/update-xwing-data2-legacy/scripts/validate_points_update.js) with the actual manifest path and effective month. The script writes the report even if a check fails. Verify the exit status and review the [report](../changelog/2026-09-points-update.md) before committing.

```sh
node .agents/skills/update-xwing-data2-legacy/scripts/validate_points_update.js path/to/points-manifest.json changelog/YYYY-MM-points-update.md
```

4. After committing, rebuild and check **Latest balance** in the output. The [calendar](../scripts/points-calendar.js) updates automatically. A new `X.Y.0` release uses the effective month of its newly added report for all changes, including new cards. Without a report, new content and changes to prices, card parameters or ship characteristics use the release commit month. The latest qualifying release in a month supplies its column. Committed previews use `HEAD` until the numeric tag becomes available.

For a patch, check that the latest month stays in place. Each corrected price should appear in that month, with the patch tag in the card timeline and table tooltip after publication. Unchanged cards keep their original price sources. A patch that only edits parameters leaves price history untouched.

**Recent Changes** and **Compare releases** default to the latest tag of the previous minor series. Both `3.13.0` and `3.13.1` compare against `3.12.0`. For `3.10.0` the baseline is `3.9.1`. The dialog only offers published tags. The balance calendar controls the history columns.

### Historical corrections

Use the tag's price when present. For a documented month without a tag, add a dated entry such as `cycle('2023-03')` in chronological position and put the verified price under `pointsHistory["Mar 23"]` for the typed card key. If the month already has a tag but that tag lacks the card's price, the same dated fallback applies. Record the evidence in the change report or PR.

The build labels these prices by month and year. The December 2022 column uses the explicit `2.5.3` baseline where available. Leave unknown prices empty. Never copy a neighboring value, assume zero or borrow a standalone upgrade's price. The timeline computes a delta only between consecutive numeric entries.

A normal build reads the retrospective. Only run `node scripts/build-retrospective-baseline.js` for an intentional baseline refresh. It rewrites the tracked file from the active catalog, Git snapshots and existing historical values. Review the diff for lost keys and months before accepting it. The Pages workflow has no dependency on Google Sheets.

## 3. Build and verify

```sh
npm run validate:json
npm run build:pages
npm run validate:tests -- --ci --runInBand
git diff --check
git status --short
```

**Check the comparison endpoint.** The current table reads the working files. The archive reads Git commits. If the manifest version has a reachable tag, that tag is the endpoint. Otherwise the generator uses committed `HEAD`. Uncommitted card edits can appear in the table before the diff. After committing source changes for an untagged release, rebuild to verify the changes and their links. Avoid creating a temporary release tag for a preview.

The [generator](../scripts/generate-pages.js) writes paired JSON and JavaScript files under `docs/` for `data`, `details`, `history` and `releases-archive`. It copies fonts and colors from `data/` and refreshes the legacy `poc-terminal.html` entry point from `index.html`. Edit the sources and regenerate the outputs. Review changed outputs together and distinguish substantive changes from timestamps and build commit metadata.

Review the build summary for missing prices, gaps in history, unresolved loadout IDs and untraced fields. Compare with the base branch. A newly introduced card may have no earlier prices. Investigate missing references against the full upgrade catalog, including hidden loadout upgrades.

To investigate a reported change, run `node scripts/analyze-release.js 3.10.0 3.12.0` with the relevant pair in chronological order. Find the typed key and check each field's commit separately. For example, `upgrade:alpha3bbesh` has a cost edit in `13438c0` and a restriction edit in `7d7f2b7`. The last commit touching the file may only have changed formatting.

### Browser checks

Run `npm run serve:pages` or open `docs/index.html` directly. Exercise both paths after changing the loader. Append the following fragments to the preview URL.

| Check | Expected result |
| --- | --- |
| `#tab=upgrades&q=roiling+anger` | One standalone card. Export CSV and confirm the same row. |
| `#tab=galacticempire&card=pilot%3Amajorvynder` | The pilot drawer opens. Copy the link, reload and verify the same card. |
| `#tab=rebelalliance&card=pilot%3Aadonfox-battleoverendor` | The March 2024 price is attributed to the dated update. |
| `#tab=changes&from=3.12.0&to=3.10.0&find=alpha3bbesh` | The URL and selectors show 3.10.0 to 3.12.0. Expanding the card shows the price rise from 0 to 1 and separate price and restriction commits. |

Check the active section, multi-select filters, **Clear filters** and **Show History** in both themes. The latest month belongs under **Points**. Check its price source in the tooltip and the full timeline in the drawer. The table and filtered CSV should start their dated columns with the preceding month. The CSV keeps the latest value in `CurrentPoints`. The direct file preview's **Copy link** uses the public host. Keep the local address when testing unpublished changes.

## 4. Publish and verify a release

1. Check the [test workflow](../.github/workflows/test.yml) on the PR. Each push to `master` after a merge triggers a Pages deployment. For site-only changes, keep the dataset version and skip step 2.
2. For an authorized release, verify that the PR has merged and that the intended commit on `master` contains the workflow, catalog and matching version files. Check that the release tag points to that commit, or target it when creating the tag. Publish a stable [GitHub Release](https://github.com/SogeMoge/xwing-data2-legacy/releases/new) with the reviewed notes.
3. Follow [Deploy GitHub Pages](https://github.com/SogeMoge/xwing-data2-legacy/actions/workflows/deploy-pages.yml). A stable release queues a separate **workflow_dispatch** run on `master` with the published tag. Follow that run through build, deploy and public file verification. The release event itself only queues the work.
4. Verify the [live site](https://sogemoge.github.io/xwing-data2-legacy/), the deployed commit and the changed behavior. For releases, also check the version badge and release comparison. Report the commit, workflow result, any release tag and unresolved data gaps.

If deployment is missing, check the push to `master` or the stable release publication and verify that the workflow exists on the triggering commit. For a blocked deploy, check **Settings → Pages → Source** for **GitHub Actions** and confirm that the `github-pages` environment allows `master`. To refresh the site, choose **Run workflow** on `master` and optionally enter the published version as `release_tag` to check its presence. A public file mismatch means Pages did not serve both expected bundles within the retry window. Check the latest deployment before retrying. Submit source fixes through a PR.
