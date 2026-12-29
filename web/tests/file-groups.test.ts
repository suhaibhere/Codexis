import { expect, it } from "vitest";
import { groupFiles } from "../lib/file-groups";

it("groups files into nested folders and keeps root files", () => {
  const root = groupFiles(["main.ts", "src/app/page.ts", "src/index.ts"]);
  expect(root.files).toEqual(["main.ts"]);
  expect(root.folders[0].path).toBe("src");
  expect(root.folders[0].files).toEqual(["src/index.ts"]);
  expect(root.folders[0].folders[0].files).toEqual(["src/app/page.ts"]);
});
