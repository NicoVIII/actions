// Checks a release tag against what its action declares and prints the notes for its release.
// Usage: node scripts/release-notes.ts <action>/v<version>
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Release = { readonly action: string; readonly version: string };

type Result<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: string };

const TAG = /^(?<action>[a-z0-9][a-z0-9-]*)\/v(?<version>\d+\.\d+\.\d+)$/;

export const parseTag = (tag: string): Result<Release> => {
  const groups = TAG.exec(tag)?.groups;
  const action = groups?.["action"];
  const version = groups?.["version"];
  if (action === undefined || version === undefined) {
    return {
      ok: false,
      error: `"${tag}" is no release tag: expected <action>/v<major>.<minor>.<patch>`,
    };
  }
  return { ok: true, value: { action, version } };
};

const escapeRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The body of the changelog section of a version, without its heading. */
export const changelogSection = (changelog: string, version: string): Result<string> => {
  const heading = new RegExp(`^## \\[${escapeRegExp(version)}\\]`);
  const lines = changelog.split("\n");
  const start = lines.findIndex((line) => heading.test(line));
  if (start === -1) return { ok: false, error: `the changelog has no section for ${version}` };
  const end = lines.findIndex((line, index) => index > start && line.startsWith("## "));
  const body = lines
    .slice(start + 1, end === -1 ? undefined : end)
    .join("\n")
    .trim();
  return body === ""
    ? { ok: false, error: `the changelog section for ${version} is empty` }
    : { ok: true, value: body };
};

const declaredVersion = (packageJson: string): string | undefined => {
  const parsed: unknown = JSON.parse(packageJson);
  if (typeof parsed !== "object" || parsed === null || !("version" in parsed)) return undefined;
  return typeof parsed.version === "string" ? parsed.version : undefined;
};

const releaseNotes = (tag: string): Result<string> => {
  const release = parseTag(tag);
  if (!release.ok) return release;
  const { action, version } = release.value;
  const declared = declaredVersion(readFileSync(join(action, "package.json"), "utf8"));
  if (declared !== version) {
    return {
      ok: false,
      error: `${action}/package.json declares ${declared ?? "no version"}, the tag ${version}`,
    };
  }
  return changelogSection(readFileSync(join(action, "CHANGELOG.md"), "utf8"), version);
};

if (import.meta.main) {
  const result = releaseNotes(process.argv[2] ?? "");
  if (result.ok) {
    process.stdout.write(`${result.value}\n`);
  } else {
    process.stderr.write(`${result.error}\n`);
    process.exitCode = 1;
  }
}
