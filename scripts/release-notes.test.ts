import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { changelogSection, parseTag } from "./release-notes.ts";

describe("parseTag", () => {
  test("splits a tag into action and version", () => {
    assert.deepEqual(parseTag("read-versions/v1.2.3"), {
      ok: true,
      value: { action: "read-versions", version: "1.2.3" },
    });
  });

  test("refuses a tag without action or full version", () => {
    for (const tag of ["v1.2.3", "read-versions/v1", "read-versions-v1.2.3", "../x/v1.2.3"]) {
      assert.equal(parseTag(tag).ok, false, tag);
    }
  });
});

describe("changelogSection", () => {
  const changelog = [
    "# Changelog",
    "",
    "## [Unreleased]",
    "",
    "## [1.1.0] - 2026-12-20",
    "",
    "### Added",
    "",
    "- Something",
    "",
    "## [1.0.0] - 2026-12-18",
    "",
    "## [0.1.0] - 2026-12-01",
    "",
    "- First",
  ].join("\n");

  test("returns the body up to the next section", () => {
    assert.deepEqual(changelogSection(changelog, "1.1.0"), {
      ok: true,
      value: "### Added\n\n- Something",
    });
    assert.deepEqual(changelogSection(changelog, "0.1.0"), { ok: true, value: "- First" });
  });

  test("refuses a missing or empty section", () => {
    assert.equal(changelogSection(changelog, "2.0.0").ok, false);
    assert.equal(changelogSection(changelog, "1.0.0").ok, false);
  });
});
