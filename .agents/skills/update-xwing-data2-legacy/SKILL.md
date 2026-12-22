---
name: update-xwing-data2-legacy
description: >-
  Use when adding, modifying or validating ships, pilots, upgrades, quick-builds, card text, points or parameters in xwing-data2-legacy. Covers balance periods and price corrections on Pages.
---

# Updating X-Wing Data 2 (Legacy)

Follow [AGENTS.md](../../../AGENTS.md) and the [Pages maintenance guide](../../github-pages.md). Run commands from the repository root. For new content, points or parameter changes, choose the release type in section 4 before editing. See the [calendar and price sources](../../../docs/ARCHITECTURE.md#31-balance-calendar-and-prices) for implementation details.

## Mandatory Rules for New Content

### 1. Image URLs for New Cards
> [!IMPORTANT]
> Whenever a **new card** (pilot, upgrade, condition) or ship is added to the game, **never invent, extrapolate, or guess image or artwork URLs**.
> The agent **MUST explicitly ask the user to provide every image-related URL** before finalizing the card data:
> - **Pilots**: Prompt for `image` (full card face) and `artwork` (art cut).
> - **Upgrades**: Prompt for `image` and `artwork` for each face (`sides[].image`, `sides[].artwork`).
> - **Ships**: Prompt for `icon` (ship silhouette/chassis icon) when creating a new ship chassis.
> - **Conditions**: Prompt for `image`.

### 2. Legacy-Original Releases (X2PO Team) & `<productsku>` Suffixes
> [!IMPORTANT]
> Pilot IDs must be unique across ships. **Legacy-original cards designed by the X2PO team** typically include a `-<productsku>` suffix of that specific release (e.g., `-wat1`, `-lsl`).
> Whenever a new pilot or upgrade is added, the agent **MUST ask the user**:
> 1. Is this a Legacy-original release created by the X2PO team?
> 2. If yes, what `<productsku>` suffix should be appended to the card's `xws` ID (e.g., `<name>-<productsku>`)?

## Common Workflows

### 1. Adding or Modifying Pilots
1. Locate the ship file under `data/pilots/<faction>/<ship-slug>.json`.
2. **If adding a new pilot**:
   - Ask the user if it is an X2PO Legacy-original release, and if so, what `<productsku>` suffix should be used for its `xws` ID.
   - Request the `image` and `artwork` URLs from the user if not already provided.
3. Add or edit the pilot object in the `pilots` array:
   - Ensure `name`, `initiative`, `limited`, `cost`, and `xws` (including any `<productsku>` suffix) are set.
   - Enclose game symbols and keywords in brackets (e.g., `[Focus]`, `[Front Arc]`, `[Hit]`, `[Charge]`).
   - If adding a standard loadout pilot, provide `standardLoadout: ["upgrade-xws-1", ...]` instead of `slots`.
   - Include the user-provided `image` and `artwork` URLs.
4. Verify that the `xws` identifier is unique across the entire pilot dataset.

### 2. Adding or Modifying Upgrades
1. Locate the slot file under `data/upgrades/<slot-slug>.json`.
2. **If adding a new upgrade**:
   - Ask the user if it is an X2PO Legacy-original release, and if so, what `<productsku>` suffix should be used for its `xws` ID.
   - Request the `image` and `artwork` URLs for each card side/face from the user if not already provided.
3. Add or edit the upgrade card adhering to [tests/schemas/upgrade.schema.json](../../../tests/schemas/upgrade.schema.json).
   - Use `{ "value": 3 }` for a fixed cost or a variable cost by size, agility or initiative. Preserve unpriced `standardLoadoutOnly` upgrades.
   - Include the user-provided `image` and `artwork` URLs in each element of `sides`.
4. Verify `xws` uniqueness across all upgrade files.

### 3. Adding a New Ship
1. Create the new ship file in `data/pilots/<faction>/<ship-slug>.json`.
2. Request the ship `icon` URL from the user if not provided.
3. **Crucial**: Register the file path in [data/manifest.json](../../../data/manifest.json) under `"pilots"` for the respective faction.

### 4. Choose the release and balance period

Distinguish a planned balance change from a correction to published data. Use the user's release intent and the approved changes, even when only one card changes. If intent is unclear and would change the period, clarify before selecting the version. Keep [package.json](../../../package.json) and [data/manifest.json](../../../data/manifest.json) in sync.

| Change | Version | Expected Pages history |
| --- | --- | --- |
| Planned balance with a new dated report | Minor `X.Y.0` | Use the report's effective month for the whole release, including new cards and parameter changes. |
| New pilots, upgrades or ships, or planned changes to points or parameters without a report | Minor `X.Y.0` | Use the release commit month, even if all prices stay the same. |
| Correction to a published price | Patch `X.Y.Z`, Z > 0 | Update that card in the latest balance month. Keep the column count and balance tag. |
| Correction to parameters or text only | Patch | Verify the corrected catalog and any tracked comparison fields. Leave price history unchanged. |

The [calendar generator](../../../scripts/points-calendar.js) compares each release after `3.9.0` with the immediately preceding reachable numeric tag, including patches. A change to slots, restrictions, format flags, keywords, abilities, stats, actions or dials can start a minor balance period. Artwork replacements, formatting, removals alone and site-only edits do not create a period.

Keep one column per month using the latest qualifying minor release. For example, `3.12.0` changed restrictions after `3.11.0` in September 2026, so `3.12.0` supplies the September column. Both tags remain in Compare releases. New cards in `3.13.0` opened December 2026.

A patch changes only prices present in the original balance, the preceding release and the patch. Each card keeps its latest correcting tag as the price source. Unchanged cards keep their own sources. Earlier months stay intact. For routine updates leave the calendar code and `data/retrospective/points_history.json` alone.

### 5. Apply and validate the changes

- Match cards by kind and XWS ID, such as `pilot:r5d4` and `upgrade:r5d4`. Resolve spelling differences and duplicate names against faction and chassis. Preserve zero prices and all entries in variable costs.
- For configurable loadouts, apply the approved price to the `-lsl` card. Keep the fixed `standardLoadout` variant separate. Audit both variants for keyword changes.
- Apply approved format moves to the specified flags (`standard`, `wildspace`, `epic`). Verify slots, restrictions, keywords and other parameters separately from prices.

For a scheduled balance update, add one `changelog/YYYY-MM-points-update.md` using the approved effective month. For example, `3.10.0` used March 2026 despite a September commit. Editing an existing report does not select its month. Multiple new reports in one minor release fail the build. For a parameter-only balance with an explicit month, document the affected cards and before/after parameters in the report.

When a [points manifest](scripts/september_2026_points_manifest.json) is supplied, use the actual manifest and an explicit output path. For a planned report, substitute the approved effective month in this command.

```sh
node .agents/skills/update-xwing-data2-legacy/scripts/validate_points_update.js path/to/points-manifest.json changelog/YYYY-MM-points-update.md
```

For a patch or a release without a dated report, use a temporary output file outside `changelog/`. Omitting the output path creates a report for the current UTC month. The [validator](scripts/validate_points_update.js) checks final costs against `newCost` and writes the report even on validation failure. Check the exit status, review the report and compare the actual parameter changes with the approved input. Never overwrite a historical report to validate a correction.

### 6. Verify Pages

Use Node.js 22, a full checkout with tags and `npm ci`. Format only the edited data files. Run the [repository checks](../../github-pages.md#3-build-and-verify) in this order.

```sh
npm run validate:json
npm run build:pages
npm run validate:tests -- --ci --runInBand
git diff --check
git status --short
```

The catalog reads working files, but the calendar reads committed snapshots. For an untagged version, repeat the build and tests after committing the source changes so Pages can use `HEAD`. A reachable tag matching the manifest version takes precedence. Do not create a preview tag.

- Check **Latest balance**, `docs/data.json` (`cycles`, `meta.pointsCycleTag`, `meta.balanceFrom`) and `docs/history.json` for the expected month, price and source. Review generated JSON and JavaScript together. Keep the previous-minor comparison in Recent Changes separate from the balance calendar.
- For a minor release, check the effective month appears once and new cards have no invented earlier prices. For a patch, check the corrected value in the existing month, the per-card source in `cycle.corrections` and an unchanged card. Verify the table, card timeline and CSV agree.

### 7. Pull request and release

Submit the reviewed changes through a feature branch and a pull request to `master`. Include the release type, expected month, report if applicable, affected prices and parameters, and verification results. Keep the user's checkout on its current branch.

Before creating a tag or release, verify the merge in GitHub and obtain the maintainer's confirmation of the merge and authorization to publish. Follow the [release checklist](../../github-pages.md#4-publish-and-verify-a-release). Use the intended merged commit and a numeric tag without a `v` prefix. Link only an actual report for this release. The [release helper](scripts/create_release.js) defaults to a current-month report link and targets `master`. When those defaults do not fit, use the verified commit and reviewed notes directly in GitHub.

After publication, follow the Pages deployment and verify the live release badge, comparison and affected history. For a price correction, the tooltip and card timeline should now show the patch tag for that card.


