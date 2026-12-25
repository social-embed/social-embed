import { describe, expect, it } from "vitest";
import {
  EXAMPLE_CATALOG,
  githubSourceUrl,
  readExampleSource,
} from "./exampleCatalog";

const REPO_MASTER_URL =
  /^https:\/\/github\.com\/social-embed\/social-embed\/(tree|blob)\/master\/examples(\/.+)?$/;

describe("githubSourceUrl", () => {
  it("links directories ending in / to GitHub tree URLs on master", () => {
    expect(githubSourceUrl("examples/astro/")).toBe(
      "https://github.com/social-embed/social-embed/tree/master/examples/astro",
    );
    expect(githubSourceUrl("examples/")).toBe(
      "https://github.com/social-embed/social-embed/tree/master/examples",
    );
  });

  it("links file paths to GitHub blob URLs on master", () => {
    expect(githubSourceUrl("examples/astro/test-e2e.mjs")).toBe(
      "https://github.com/social-embed/social-embed/blob/master/examples/astro/test-e2e.mjs",
    );
  });
});

describe("EXAMPLE_CATALOG source links", () => {
  it("maps every sourceDirs entry to a valid master GitHub URL", () => {
    for (const entry of EXAMPLE_CATALOG) {
      for (const dir of entry.sourceDirs) {
        const url = githubSourceUrl(dir);
        expect(url).toMatch(REPO_MASTER_URL);
        expect(url).toContain(
          dir.endsWith("/") ? "/tree/master/" : "/blob/master/",
        );
      }
    }
  });

  it("links every inline examples/ note segment to its GitHub master URL", () => {
    for (const entry of EXAMPLE_CATALOG) {
      for (const note of entry.notes ?? []) {
        for (const segment of note) {
          if (
            typeof segment === "object" &&
            "code" in segment &&
            segment.code.startsWith("examples/")
          ) {
            expect(segment.href, `${entry.slug}: ${segment.code}`).toBe(
              githubSourceUrl(segment.code),
            );
          }
        }
      }
    }
  });

  it("substitutes published versions for 0.0.0 placeholders and keeps testCommands single-line", () => {
    for (const entry of EXAMPLE_CATALOG) {
      for (const cmd of entry.testCommands) {
        expect(cmd).not.toContain("\n");
      }
      for (const src of entry.sources) {
        if (src.relPath.endsWith("package.json")) {
          const content = readExampleSource(src.relPath);
          expect(content, `${entry.slug}: ${src.relPath}`).not.toContain(
            '"0.0.0"',
          );
        }
      }
    }
  });
});
