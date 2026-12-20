# X-Wing Data 2

An easy-to-use collection of all data from [X-Wing: The Miniatures Game (Second Edition)](https://www.atomicmassgames.com/xwing-documents) by [Atomic Mass Games](https://www.atomicmassgames.com/).

If you're looking for data and images of X-Wing First Edition, you can find that here: [xwing-data](https://github.com/guidokessels/xwing-data).

## XWS ids

Every ship, pilot, upgrade, etc. has a `xws` field that contains an unique id. These ids are used in the [X-Wing Squadron Specification (or `XWS`)](https://github.com/elistevens/xws-spec/).

New XWS ids are generated using the following steps:

1. Take the English-language name as printed on the card
2. Lowercase the name
3. Convert non-ASCII characters to closest ASCII equivalent (to remove umlauts, etc.)
4. Remove non-alphanumeric characters
5. Check for collisions, and add expansion suffixes until there is no more collision

Expansion suffixes per type:
Pilots: `pilotname-shipname-factionname-productsku`
Upgrades: `upgradename-slotname-productsku`
Conditions: `conditionname-productsku`

XWS ids have to be unique per type (pilot/upgrade/condition/etc) and do not collide with ids of other types. So there can be a `hansolo` _pilot_ and a `hansolo` _upgrade_, but there cannot be two upgrades with the `hansolo` xws id (regardless of the slot of those upgrades). One of those cards would get the `-slotname` suffix (for example: `hansolo-gunner`).

## Scripts

There are a few scripts that make it easier to work on the data.

You can run these scripts using `npm` or `yarn`. For example:

- `npm run format`
- `yarn run format`

### Scripts to work with the repository

| Script                                             | Description                                                                                                                                                 |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run format` / `yarn run format`               | Format all `.json` files in the `data` folder using [Prettier](https://prettier.io/)                                                                        |
| `npm run validate:json` / `yarn run validate:json` | Validate that all `.json` files contain valid JSON                                                                                                          |
| `npm test` / `npm run validate:tests`              | Run all unit tests                                                                                                                                          |
| `npm run validate:tests:watch`                     | Run all unit tests in watch mode                                                                                                                            |
| `npm run build:pages`                              | Build the interactive GitHub Pages website and dataset in `docs/`                                                                                           |
| `npm run serve:pages`                              | Preview the GitHub Pages website locally                                                                                                                    |
| `npm run changelog A...B`                          | Generate a changelog between commits `A` and `B`, to be used in the release description on GitHub.<br />Example usage: `npm run changelog 1.24.0...1.25.0` |

## Interactive Web Reference (GitHub Pages)

The [points reference](https://sogemoge.github.io/xwing-data2-legacy/) is a read-only view of the repository. Edit the source cards through pull requests. The Pages workflow builds on pushes to `master`, published releases and manual runs. The Google Sheet remains a reference link. The build reads the catalog, Git history and the checked-in points history.

- **Recent Changes** shows points and rules changes with links to the commits that touched the source files. Open a card for details or use **Show History** to compare earlier points cycles.
- **All Legacy formats** includes cards marked Standard, Wild Space or Epic. Choose **No Legacy format** to inspect variants with all three flags off. SL and LSL distinguish loadouts and do not determine legality.
- Select several chassis or upgrade types to include any of them. Search and the other filters narrow that selection. **Clear filters** resets the search and all filters while keeping the section and view settings. **Export CSV** uses the filtered cards.
- On mobile, the heading above the table identifies the active section. Tap a ship or slot icon for its name. Swipe horizontally to see more columns.

For a local preview, use a checkout with the full Git history and tags, run `npm run build:pages`, then open [docs/index.html](docs/index.html) or run `npm run serve:pages`. See [architecture and limitations](docs/ARCHITECTURE.md) for release comparisons and history coverage.

## Creating a pull request

Before opening a pull request, see the following checklist:

1. Use sensible commit messages. Good: `add rebel fangs`. Bad: `create fang-fighter.json`
1. Ensure there are no merge conflicts with `master` (rebase on top of `master` or merge it into your branch)
1. Ensure tests pass: `npm test` (or `npm run validate:tests` / `yarn run validate:tests`)
1. Use a sensible PR message, eg `add pride of mandalore rebel content`. PR messages can be the same as commit messages for single-commit PRs.

## Creating a release

Go through these steps to create a new release:

1. Bump the version number in `package.json` and `data/manifest.json` according to the [Versioning](#Versioning) rules listed below
1. Push the `package.json` and `data/manifest.json` changes to GitHub and/or merge them to the `master` branch
1. [Create a new release](https://github.com/guidokessels/xwing-data2/releases/new) on GitHub and use the following:
   - `Tag version`: The tag you just created
   - `Target`: `master` branch
   - `Release title`: The version number
   - `Describe this release`: The output of the `yarn run changelog PREVIOUS_VERSION...HEAD` command (replace `PREVIOUS_VERSION` with the [latest available tag](https://github.com/guidokessels/xwing-data2/tags))
1. All done! :tada:

## Versioning

This project uses [SemVer](http://semver.org/). Given a `MAJOR.MINOR.PATCH` version number, we will increment the:

- `MAJOR` version when existing content is changed in such a way that it can break consumers of the data
- `MINOR` version when new content is added in a backwards-compatible manner, or existing content is changed in a backwards-compatible manner
- `PATCH` version when fixing mistakes in existing content

## History

See the [Releases tab](https://github.com/guidokessels/xwing-data2/releases) in Github.

## License

[MIT](http://guidokessels.mit-license.org/)

---

Star Wars, X-Wing: The Miniatures Game and all related properties, images and text are owned by Fantasy Flight Games, Lucasfilm Ltd., and/or Disney.
