const path = require("path");
const { checkKeywordsInString } = require("./helpers/keywords");
const {
  validateConditionXWSId,
  validateUpgradeXWSIdForSlot
} = require("./helpers/data");
const { matchers } = require("jest-json-schema");
expect.extend(matchers);

const { upgrades: upgradeFiles } = require("../data/manifest.json");

const upgradeSchema = require("./schemas/upgrade.schema.json");

describe("Upgrades", () => {
  upgradeFiles.forEach(file => {
    const upgrades = require(`../${file}`);
    const filename = path.basename(file, path.extname(file));
    describe(`${filename}`, () => {
      upgrades.forEach(u => {
        const testName = u.name
          ? `${u.name} (${u.xws || `unknown xws`})`
          : `(unknown upgrade)`;
        test(testName, () => {
          expect(u).toMatchSchema(upgradeSchema);
          u.sides.forEach(side => {
            if (side.ability) {
              checkKeywordsInString(side.ability);
            }
            for (const grant of side.grants || []) {
              if (grant.type !== "slot") continue;
              for (const restriction of grant.restrictions || []) {
                for (const id of restriction.upgrades) {
                  validateUpgradeXWSIdForSlot(id, grant.value);
                }
              }
            }
            if (side.conditions) {
              side.conditions.forEach(c => validateConditionXWSId(c));
            }
          });
        });
      });
    });
  });
});

describe("Grant restrictions", () => {
  const title = require("../data/upgrades/title.json").find(
    upgrade => upgrade.xws === "pelismasterpiece"
  );
  const side = title.sides[0];
  const slot = { type: "slot", value: "Crew", amount: 1 };
  const withGrants = grants => ({ ...title, sides: [{ ...side, grants }] });

  test("Peli's Masterpiece grants a Crew slot only for The Child", () => {
    expect(side.grants).toEqual([
      { ...slot, restrictions: [{ upgrades: ["thechild"] }] }
    ]);
  });

  test("accepts unrestricted grants and multiple allowed upgrade IDs", () => {
    expect(
      withGrants([
        slot,
        { ...slot, restrictions: [{ upgrades: ["thechild", "thearmorer"] }] }
      ])
    ).toMatchSchema(upgradeSchema);
  });

  test.each([
    ["a single object", { upgrades: ["thechild"] }],
    ["an empty restriction list", []],
    ["a missing upgrades field", [{}]],
    ["an unknown field", [{ upgrades: ["thechild"], typo: true }]],
    ["a single ID", [{ upgrades: "thechild" }]],
    ["an empty allowlist", [{ upgrades: [] }]],
    ["a duplicate ID", [{ upgrades: ["thechild", "thechild"] }]],
    ["a non-string ID", [{ upgrades: [42] }]],
    ["an empty ID", [{ upgrades: [""] }]],
    ["a display name", [{ upgrades: ["The Child"] }]]
  ])("rejects %s", (_, restrictions) => {
    expect(withGrants([{ ...slot, restrictions }])).not.toMatchSchema(
      upgradeSchema
    );
  });
});
