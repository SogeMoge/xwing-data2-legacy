# X-Wing 2.0 Legacy data

[Open the points reference](https://sogemoge.github.io/xwing-data2-legacy/) · [Browse releases](https://github.com/SogeMoge/xwing-data2-legacy/releases) · [Agent guide](.agents/github-pages.md)

This repository maintains the community **X-Wing 2.0 Legacy** catalog for squad builders and other tools. It continues the [X-Wing Second Edition dataset](https://github.com/xwingtmg/xwing-data2) for [X-Wing: The Miniatures Game](https://www.atomicmassgames.com/xwing-documents). For First Edition, see [xwing-data](https://github.com/guidokessels/xwing-data).

## Using the points reference

The [GitHub Pages site](https://sogemoge.github.io/xwing-data2-legacy/) is the read-only reference for points and update history. Check the release badge to see which version you are viewing. The site builds from the repository and Git history. Publishing it requires no Google Sheets update.

### Find a card

1. Choose a faction for its pilots and faction-restricted upgrades. **Generic Upgrades** lists upgrades without faction restrictions. Search by card name, caption, chassis, slot, keyword or ability text.
2. Open **Filters** to narrow the results by format, change or chassis. Selecting several chassis or upgrade types matches any of them. **Clear filters** also clears the search and keeps the selected section and view.
3. Select a row to see the card, abilities, restrictions and price history. Pilot details include the ship's maneuver dial. **Show Headers** groups the table by chassis or slot.

**All Legacy formats** includes cards with at least one of the Standard, Wild Space or Epic flags. **No Legacy format** shows cards with all three flags off. SL and LSL identify pilot variants. Use the format filter to determine eligibility.

The table includes independently priced upgrades, even at zero points. Upgrades included only in a Standard Loadout stay with their pilot. For example, searching **Generic Upgrades** for `Roiling Anger` returns the separately priced version once.

### Read changes and compare releases

| Question | Where to look |
| --- | --- |
| What changed in this minor release series? | **Recent Changes** compares the current catalog with the last patch of the previous minor series. For example, 3.13.1 compares with 3.12.0 and 3.10.0 compares with 3.9.1. Open a row for the commit behind each field. |
| When did a card change formats? | Open a card with a recorded move, such as [Nera Dantels](https://sogemoge.github.io/xwing-data2-legacy/#tab=rebelalliance&card=pilot%3Aneradantels-wat1). **Format history** shows all current formats, each addition (+) or removal (−) by release, and the formats before the first change. |
| Which cards have ever changed formats? | In **Compare releases**, switch **All changes** to **Moved**. Search across all releases and expand a card to see its timeline. Choose any other filter to return to the selected release pair. |
| When did this price change? | **Show History** labels **Points** with the latest balance month and adds earlier months to the right. Open the card for the full timeline. A signed difference compares adjacent cycles with numeric prices. An empty cell means the price is unknown. |
| How do two releases differ? | **Compare releases** opens with the last patch of the previous minor series in **From** and the latest release in **To**. Choose any earlier tag in **From** to compare a different pair. Search by name or XWS ID and filter by change type across all formats. |

The timeline identifies the source of each price. A version is a release tag. A month such as **Mar 2024 update** identifies a price without a matching tagged value. The **Dec 22** column uses **2.5.3 baseline** where available. Only tagged versions appear in the release selectors.

For example, [compare Alpha-3B “Besh” from 3.10.0 to 3.12.0](https://sogemoge.github.io/xwing-data2-legacy/#tab=changes&from=3.10.0&to=3.12.0&find=alpha3bbesh). Expand the row to see the price rise from 0 to 1 and the separate restriction change.

### Share or export

- **Copy link** saves the current table, card, ship or comparison. A [filtered table](https://sogemoge.github.io/xwing-data2-legacy/#tab=galacticempire&q=vynder&format=standard&history=1) follows the published catalog. A comparison link keeps its two versions.
- **Export CSV** downloads the filtered rows in their current sort order. `CurrentPoints` holds the latest price. Enable **Show History** to include earlier months as `YYYY-MM` columns.
- On a phone, use **View** for display, sharing and export controls. Tap a ship or slot icon to see its name. Swipe the table horizontally to reach the remaining columns.

## Local preview and tests

Use Node.js 22, npm and a full Git checkout with tags. Run these commands from the repository root.

```sh
git fetch origin --tags
npm ci
npm run validate:json
npm run build:pages
npm run validate:tests -- --ci --runInBand
npm run serve:pages
```

Open the URL printed by the server, or open [docs/index.html](docs/index.html) directly after building. The file preview uses local script bundles. Its **Copy link** button points to the public site, so unpublished changes remain local.

See the [agent guide](.agents/github-pages.md) for update steps, [architecture](docs/ARCHITECTURE.md) for historical coverage and the [design system](docs/DESIGN_SYSTEM.md) for UI conventions.

## Working with the data

Start with [data/manifest.json](data/manifest.json). It lists the files for each faction and upgrade type. A [ship file](data/pilots/rebel-alliance/t-65-x-wing.json) contains its pilot array. An [upgrade file](data/upgrades/talent.json) contains an array of upgrades. Register new files in the manifest.

### XWS IDs

The [X-Wing Squadron Specification](https://github.com/elistevens/xws-spec/) uses the `xws` field. IDs must be unique within each entity type. For example, `pilot:hansolo` and `upgrade:hansolo` are different records. Keep existing IDs stable.

For a new ID, start with the printed English name. Lowercase it, transliterate accented characters to ASCII and remove non-alphanumeric characters. Resolve collisions with the following suffixes as needed.

| Entity | Suffix order |
| --- | --- |
| Pilot | `pilotname-shipname-factionname-productsku` |
| Upgrade | `upgradename-slotname-productsku` |
| Condition | `conditionname-productsku` |

### Other scripts

| Command | Purpose |
| --- | --- |
| `npm run format` | Format JSON under `data/` with Prettier. Review the resulting diff. |
| `npm test` | Run the Jest suite against the current files. Rebuild Pages first after data changes. |
| `npm run validate:tests:watch` | Rerun tests while editing. |
| `npm run changelog -- 3.10.0...3.11.0` | List commits between two versions. Replace the example tags with your range. |

The equivalent `yarn run` commands are also available.

## Contributing and releasing

1. Work on a separate branch. Edit the source JSON or site code, rebuild the reference and run the checks above. Pages [detects balance months automatically](.agents/github-pages.md#new-balance-cycle). A minor release with new cards or changes to prices or parameters uses its commit month unless a new [report](changelog/) named `YYYY-MM-points-update.md` specifies the effective month. A patch corrects prices in the latest month.
2. Open a pull request against `master`. Describe the affected cards, formats and site behavior. Include the checks you ran and resolve any conflicts before merging through the PR.
3. For a release, include the same version in [package.json](package.json) and [data/manifest.json](data/manifest.json) in the reviewed changes. After merge, [publish a GitHub Release](https://github.com/SogeMoge/xwing-data2-legacy/releases/new) for the intended `master` commit. Use a numeric tag such as `3.12.0` without a `v` prefix. Include the PR and applicable change report in the release notes.
4. Check the [Pages deployment](https://github.com/SogeMoge/xwing-data2-legacy/actions/workflows/deploy-pages.yml) and the version badge on the live site.

**Every merge into `master` updates GitHub Pages** after the site builds and passes its tests. Site-only changes need no dataset version bump or release. Publishing a stable GitHub Release queues a fresh build of `master` that checks for the new tag in Compare releases. You can also run **Deploy GitHub Pages** manually on `master`. Pull requests, pushes to other branches, tag pushes alone, drafts and prereleases do not deploy.

### Versioning

Follow [SemVer](https://semver.org/). Increment **major** for breaking changes, **minor** for balance updates or backward-compatible additions and **patch** for corrections to existing content.

## License

[MIT](LICENSE)

---

Star Wars, X-Wing: The Miniatures Game and all related properties, images and text are owned by Fantasy Flight Games, Lucasfilm Ltd., and/or Disney.
