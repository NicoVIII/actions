import assert from "node:assert/strict";
import { describe, test } from "node:test";
import * as fc from "fast-check";
import {
  featureName,
  imageTag,
  parseDevcontainer,
  parseRequests,
  readVersions,
  type Result,
} from "./read-versions.ts";

const read = (devcontainer: string, requests: string) => {
  const parsedDevcontainer = parseDevcontainer(devcontainer);
  const parsedRequests = parseRequests(requests);
  assert.ok(parsedDevcontainer.ok, "devcontainer parses");
  assert.ok(parsedRequests.ok, "requests parse");
  return readVersions(parsedDevcontainer.value, parsedRequests.value);
};

const errorsOf = (result: Result<unknown, readonly string[]>) => {
  assert.ok(!result.ok, "fails");
  return result.error;
};

const segment = fc.stringMatching(/^[a-z0-9][a-z0-9_-]*$/);
const tag = fc.stringMatching(/^[A-Za-z0-9_][A-Za-z0-9_.-]*$/);
const registry = fc.oneof(fc.constant(""), fc.constant("ghcr.io/"), fc.constant("localhost:5000/"));
const digest = fc.oneof(fc.constant(""), fc.constant("@sha256:0123abcd"));

describe("featureName", () => {
  test("drops registry, namespace, tag and digest", () => {
    fc.assert(
      fc.property(
        registry,
        fc.array(segment, { maxLength: 3 }),
        segment,
        fc.option(tag),
        digest,
        (r, path, name, t, d) => {
          const id = `${r}${[...path, name].join("/")}${t === null ? "" : `:${t}`}${d}`;
          assert.equal(featureName(id), name);
        },
      ),
    );
  });

  test("takes a local feature's folder name", () => {
    assert.equal(featureName("./local-feature"), "local-feature");
  });
});

describe("imageTag", () => {
  test("finds the tag behind a registry with a port", () => {
    fc.assert(
      fc.property(registry, segment, tag, digest, (r, name, t, d) => {
        assert.equal(imageTag(`${r}${name}:${t}${d}`), t);
      }),
    );
  });

  test("is undefined for an untagged image, even with a registry port", () => {
    assert.equal(imageTag("localhost:5000/erlang"), undefined);
    assert.equal(imageTag("erlang@sha256:0123abcd"), undefined);
  });
});

describe("readVersions", () => {
  const devcontainer = `{
    "image": "erlang:29.1.3",
    "features": {
      // a comment, as devcontainer.json allows
      "ghcr.io/devcontainers/features/node:1": { "version": "24.24.0", "pnpmVersion": "12.30.1", "lts": false },
      "ghcr.io/nicoviii/devcontainer-features/just:0.1": "1.59.0", /* the version shorthand */
    },
  }`;

  test("reads the image tag, a feature's version and another option", () => {
    // Arrange
    const requests = "otp: image\nnode: node\n\npnpm: node.pnpmVersion\njust: just\n";
    // Act
    const result = read(devcontainer, requests);
    // Assert
    assert.deepEqual(result, {
      ok: true,
      value: new Map([
        ["otp", "29.1.3"],
        ["node", "24.24.0"],
        ["pnpm", "12.30.1"],
        ["just", "1.59.0"],
      ]),
    });
  });

  test("reports every selector that does not resolve", () => {
    const errors = errorsOf(read(devcontainer, "go: go\nnode: node.missing\njust: just"));
    assert.deepEqual(errors, [
      "go: the devcontainer has no such feature",
      'node.missing: feature "ghcr.io/devcontainers/features/node:1" sets no such option',
    ]);
  });

  test("refuses a name several features share", () => {
    const shared = `{ "features": { "a/just:0": {}, "b/just:1": {} } }`;
    assert.deepEqual(errorsOf(read(shared, "just: just")), [
      "just: several features have this name: a/just:0, b/just:1",
    ]);
  });

  test("refuses the image of a devcontainer without one or with an untagged one", () => {
    assert.deepEqual(errorsOf(read("{}", "otp: image")), [
      "image: the devcontainer names no image",
    ]);
    assert.deepEqual(errorsOf(read(`{ "image": "erlang" }`, "otp: image")), [
      'image: "erlang" has no tag',
    ]);
  });
});

describe("parseDevcontainer", () => {
  test("reports syntax errors with their line", () => {
    const result = parseDevcontainer('{\n  "image": "erlang:29"\n  "features": {}\n}');
    assert.deepEqual(errorsOf(result), ["line 3: CommaExpected"]);
  });

  test("refuses options that are no object or string", () => {
    const result = parseDevcontainer(
      `{ "image": 1, "features": { "a/go:1": ["1.27.4"], "a/just:0": { "x": {} } } }`,
    );
    assert.deepEqual(errorsOf(result), [
      "image is no string",
      'feature "a/go:1": options are neither an object nor a version string',
      'feature "a/just:0": option "x" is no string, number or boolean',
    ]);
  });
});

describe("parseRequests", () => {
  test("refuses malformed lines, duplicate outputs and an empty list", () => {
    assert.deepEqual(errorsOf(parseRequests("node\n1x: node\njust: a.b.c\ngo: go\ngo: go")), [
      'read, line 1: expected "<output>: <selector>", got "node"',
      'read, line 2: expected "<output>: <selector>", got "1x: node"',
      'read, line 3: "a.b.c" is no selector; use image, <feature> or <feature>.<option>',
      'read: output "go" is named more than once',
    ]);
    assert.deepEqual(errorsOf(parseRequests("\n  \n")), ["read: names no output"]);
  });
});
