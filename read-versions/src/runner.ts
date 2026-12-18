// The runner's side of a JavaScript action, as GitHub documents it under "Workflow commands".
// @actions/core does the same, but bundling it pulls in undici for its OIDC helper: some 800 KB
// of dist/ that would never run.
import { appendFileSync } from "node:fs";
import { randomUUID } from "node:crypto";

/** An input as the runner passes it: trimmed, empty where the workflow does not set it. */
export const getInput = (name: string): string =>
  (process.env[`INPUT_${name.replaceAll(" ", "_").toUpperCase()}`] ?? "").trim();

/** Appends an output in the heredoc form, so a value may hold any character. */
export const setOutput = (name: string, value: string): void => {
  const file = process.env["GITHUB_OUTPUT"];
  if (file === undefined || file === "")
    throw new Error("GITHUB_OUTPUT is not set: not running as an action");
  const delimiter = `ghadelimiter_${randomUUID()}`;
  appendFileSync(file, `${name}<<${delimiter}\n${value}\n${delimiter}\n`);
};

const escapeData = (text: string): string =>
  text.replaceAll("%", "%25").replaceAll("\r", "%0D").replaceAll("\n", "%0A");

/** Reports the error as an annotation and makes the step fail. */
export const setFailed = (message: string): void => {
  process.stdout.write(`::error::${escapeData(message)}\n`);
  process.exitCode = 1;
};
