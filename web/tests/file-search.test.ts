import { expect, it } from "vitest";
import { matchingFiles } from "../lib/file-search";

it("finds paths by case-insensitive substring and ignores surrounding spaces", () => {
  expect(matchingFiles(["src/App.ts", "tests/app.test.ts", "src/main.ts"], " APP ")).toEqual([
    "src/App.ts", "tests/app.test.ts",
  ]);
  expect(matchingFiles(["a.py"], "")).toEqual(["a.py"]);
});
