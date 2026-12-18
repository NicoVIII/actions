// Runs the committed bundle the way the runner does: inputs as INPUT_* variables, outputs
// appended to the file GITHUB_OUTPUT names.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";

const bundle = join(import.meta.dirname, "..", "dist", "index.js");
const root = mkdtempSync(join(tmpdir(), "read-versions-"));
after(() => {
  rmSync(root, { recursive: true });
});

const runAction = (devcontainer: string, read: string) => {
  const path = join(root, "devcontainer.json");
  const outputFile = join(root, "output");
  writeFileSync(path, devcontainer);
  writeFileSync(outputFile, "");
  const { status, stdout } = spawnSync(process.execPath, [bundle], {
    env: {
      PATH: process.env["PATH"],
      INPUT_PATH: path,
      INPUT_READ: read,
      GITHUB_OUTPUT: outputFile,
    },
    encoding: "utf8",
  });
  return { status, stdout, outputs: readFileSync(outputFile, "utf8") };
};

test("sets an output per line of read", () => {
  // Arrange
  const devcontainer = `{
    "image": "erlang:29.1.3", // OTP comes with the image
    "features": { "ghcr.io/nicoviii/devcontainer-features/gleam:0.2": { "version": "1.19.2" } },
  }`;
  // Act
  const { status, outputs } = runAction(devcontainer, "otp: image\ngleam: gleam");
  // Assert
  assert.equal(status, 0);
  assert.match(outputs, /^otp<<(.+)\n29\.1\.3\n\1\n/m);
  assert.match(outputs, /^gleam<<(.+)\n1\.19\.2\n\1\n/m);
});

test("fails, setting no output, when a selector does not resolve", () => {
  const { status, stdout, outputs } = runAction(`{ "features": {} }`, "go: go");
  assert.equal(status, 1);
  assert.match(stdout, /::error::go: the devcontainer has no such feature/);
  assert.equal(outputs, "");
});
