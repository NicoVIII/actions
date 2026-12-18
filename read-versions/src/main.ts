import { readFile } from "node:fs/promises";
import { parseDevcontainer, parseRequests, readVersions, type Result } from "./read-versions.ts";
import { getInput, setFailed, setOutput } from "./runner.ts";

const readText = async (path: string): Promise<Result<string, readonly string[]>> => {
  try {
    return { ok: true, value: await readFile(path, "utf8") };
  } catch (error) {
    return {
      ok: false,
      error: [`${path}: ${error instanceof Error ? error.message : String(error)}`],
    };
  }
};

const run = async (): Promise<Result<ReadonlyMap<string, string>, readonly string[]>> => {
  const path = getInput("path");
  const requests = parseRequests(getInput("read"));
  if (!requests.ok) return requests;
  const text = await readText(path);
  if (!text.ok) return text;
  const devcontainer = parseDevcontainer(text.value);
  if (!devcontainer.ok) return { ok: false, error: devcontainer.error.map((e) => `${path}, ${e}`) };
  return readVersions(devcontainer.value, requests.value);
};

const result = await run();
if (result.ok) {
  for (const [output, value] of result.value) {
    console.log(`${output}: ${value}`);
    setOutput(output, value);
  }
} else {
  setFailed(result.error.join("\n"));
}
