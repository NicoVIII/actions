import { parse, printParseErrorCode, type ParseError } from "jsonc-parser";

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

export type Selector =
  | { readonly kind: "image-tag" }
  | { readonly kind: "feature"; readonly feature: string; readonly option: string };

export type Request = { readonly output: string; readonly selector: Selector };

type OptionValue = string | number | boolean;

export type Image =
  | { readonly kind: "none" }
  | { readonly kind: "untagged"; readonly reference: string }
  | { readonly kind: "tagged"; readonly tag: string };

export type Devcontainer = {
  readonly image: Image;
  readonly features: ReadonlyMap<string, Readonly<Record<string, OptionValue>>>;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isOptionValue = (value: unknown): value is OptionValue =>
  typeof value === "string" || typeof value === "number" || typeof value === "boolean";

const lastPathSegment = (reference: string): string => {
  const withoutDigest = reference.split("@")[0] ?? "";
  return withoutDigest.slice(withoutDigest.lastIndexOf("/") + 1);
};

/** The name a feature is selected by: its ID without registry, namespace, tag or digest. */
export const featureName = (id: string): string => lastPathSegment(id).split(":")[0] ?? "";

/** The tag of an image reference, or undefined where it has none. */
export const imageTag = (reference: string): string | undefined => {
  const [, tag] = lastPathSegment(reference).split(":");
  return tag === undefined || tag === "" ? undefined : tag;
};

const OUTPUT_NAME = /^[A-Za-z_][A-Za-z0-9_-]*$/;
const SELECTOR = /^(?<feature>[^.\s]+)(?:\.(?<option>[^.\s]+))?$/;

const parseSelector = (text: string): Selector | undefined => {
  if (text === "image") return { kind: "image-tag" };
  const groups = SELECTOR.exec(text)?.groups;
  const feature = groups?.["feature"];
  if (feature === undefined) return undefined;
  return { kind: "feature", feature, option: groups?.["option"] ?? "version" };
};

const parseRequestLine = (line: string, lineNumber: number): Result<Request, string> => {
  const separator = line.indexOf(":");
  const output = line.slice(0, separator).trim();
  const selectorText = line.slice(separator + 1).trim();
  if (separator === -1 || !OUTPUT_NAME.test(output)) {
    return err(
      `read, line ${String(lineNumber)}: expected "<output>: <selector>", got "${line.trim()}"`,
    );
  }
  const selector = parseSelector(selectorText);
  if (selector === undefined) {
    return err(
      `read, line ${String(lineNumber)}: "${selectorText}" is no selector; use image, <feature> or <feature>.<option>`,
    );
  }
  return ok({ output, selector });
};

const duplicateOutputs = (requests: readonly Request[]): string[] => {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const { output } of requests) {
    if (seen.has(output)) duplicates.add(output);
    seen.add(output);
  }
  return [...duplicates].map((output) => `read: output "${output}" is named more than once`);
};

/** Parses the `read` input: one `<output>: <selector>` per line, blank lines ignored. */
export const parseRequests = (text: string): Result<readonly Request[], readonly string[]> => {
  const parsed = text
    .split("\n")
    .map((line, index) => ({ line, lineNumber: index + 1 }))
    .filter(({ line }) => line.trim() !== "")
    .map(({ line, lineNumber }) => parseRequestLine(line, lineNumber));
  const requests = parsed.flatMap((result) => (result.ok ? [result.value] : []));
  const errors = [
    ...parsed.flatMap((result) => (result.ok ? [] : [result.error])),
    ...duplicateOutputs(requests),
  ];
  if (errors.length > 0) return err(errors);
  if (requests.length === 0) return err(["read: names no output"]);
  return ok(requests);
};

const lineOf = (text: string, offset: number): number => text.slice(0, offset).split("\n").length;

const parseFeatureOptions = (
  id: string,
  value: unknown,
): Result<Readonly<Record<string, OptionValue>>, string> => {
  if (typeof value === "string") return ok({ version: value });
  if (!isRecord(value))
    return err(`feature "${id}": options are neither an object nor a version string`);
  const invalid = Object.entries(value).find(([, option]) => !isOptionValue(option));
  if (invalid !== undefined)
    return err(`feature "${id}": option "${invalid[0]}" is no string, number or boolean`);
  return ok(value as Record<string, OptionValue>);
};

const parseFeatures = (
  value: unknown,
): Result<ReadonlyMap<string, Readonly<Record<string, OptionValue>>>, readonly string[]> => {
  if (value === undefined) return ok(new Map());
  if (!isRecord(value)) return err(["features is no object"]);
  const parsed = Object.entries(value).map(([id, options]) => ({
    id,
    options: parseFeatureOptions(id, options),
  }));
  const errors = parsed.flatMap(({ options }) => (options.ok ? [] : [options.error]));
  if (errors.length > 0) return err(errors);
  return ok(
    new Map(
      parsed.flatMap(({ id, options }) => (options.ok ? [[id, options.value] as const] : [])),
    ),
  );
};

const parseImage = (value: unknown): Result<Image, readonly string[]> => {
  if (value === undefined) return ok({ kind: "none" });
  if (typeof value !== "string") return err(["image is no string"]);
  const tag = imageTag(value);
  return ok(tag === undefined ? { kind: "untagged", reference: value } : { kind: "tagged", tag });
};

/** Parses devcontainer.json, which is JSONC: comments and trailing commas are allowed. */
export const parseDevcontainer = (text: string): Result<Devcontainer, readonly string[]> => {
  const syntaxErrors: ParseError[] = [];
  const root: unknown = parse(text, syntaxErrors, { allowTrailingComma: true });
  if (syntaxErrors.length > 0) {
    return err(
      syntaxErrors.map(
        (e) => `line ${String(lineOf(text, e.offset))}: ${printParseErrorCode(e.error)}`,
      ),
    );
  }
  if (!isRecord(root)) return err(["the top level is no object"]);
  const image = parseImage(root["image"]);
  const features = parseFeatures(root["features"]);
  if (!image.ok || !features.ok)
    return err([...(image.ok ? [] : image.error), ...(features.ok ? [] : features.error)]);
  return ok({ image: image.value, features: features.value });
};

const resolveImageTag = (image: Image): Result<string, string> => {
  switch (image.kind) {
    case "none":
      return err("image: the devcontainer names no image");
    case "untagged":
      return err(`image: "${image.reference}" has no tag`);
    case "tagged":
      return ok(image.tag);
  }
};

const resolveFeatureOption = (
  devcontainer: Devcontainer,
  feature: string,
  option: string,
): Result<string, string> => {
  const matches = [...devcontainer.features].filter(([id]) => featureName(id) === feature);
  const [match, ...others] = matches;
  if (match === undefined) return err(`${feature}: the devcontainer has no such feature`);
  if (others.length > 0) {
    return err(
      `${feature}: several features have this name: ${matches.map(([id]) => id).join(", ")}`,
    );
  }
  const value = match[1][option];
  if (value === undefined)
    return err(`${feature}.${option}: feature "${match[0]}" sets no such option`);
  return ok(String(value));
};

const resolve = (devcontainer: Devcontainer, selector: Selector): Result<string, string> =>
  selector.kind === "image-tag"
    ? resolveImageTag(devcontainer.image)
    : resolveFeatureOption(devcontainer, selector.feature, selector.option);

/** Looks up every request, and fails with all lookups that did not resolve. */
export const readVersions = (
  devcontainer: Devcontainer,
  requests: readonly Request[],
): Result<ReadonlyMap<string, string>, readonly string[]> => {
  const resolved = requests.map(({ output, selector }) => ({
    output,
    value: resolve(devcontainer, selector),
  }));
  const errors = resolved.flatMap(({ value }) => (value.ok ? [] : [value.error]));
  if (errors.length > 0) return err(errors);
  return ok(
    new Map(
      resolved.flatMap(({ output, value }) => (value.ok ? [[output, value.value] as const] : [])),
    ),
  );
};
