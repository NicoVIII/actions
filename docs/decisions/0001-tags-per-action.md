---
status: accepted
date: 2026-12-18
---

# Every action has tags of its own

## Context and Problem Statement

This repository holds several GitHub Actions. Callers reference one by folder and commit SHA, with a
release tag in a trailing comment, and Dependabot moves the SHA to newer tags. Tags belong to the
whole repository, so how they are named decides whether each action can have versions of its own.

How are releases tagged?

## Considered Options

- Tags per action, scoped with a slash: `read-versions/v1.2.0`
- Tags per action, scoped with a dash: `read-versions-v1.2.0`, as in `NicoVIII/devcontainer-features`
- One version line for the whole repository: `v1.2.0`, as in `github/codeql-action`
- One repository per action

## Decision Outcome

Chosen option: tags per action, scoped with a slash. A release of an action is tagged
`<action>/v<major>.<minor>.<patch>`, its version is declared in the action's `package.json`, and its
notes come from the action's `CHANGELOG.md`.

Dependabot's `github-actions` updater supports slash-scoped tags in monorepos since
[dependabot-core#11286](https://github.com/dependabot/dependabot-core/pull/11286) (January 2025),
and GitHub's own troubleshooting guide recommends that form.

Dash-scoped tags lost because Dependabot still mishandles them in monorepos: the fix,
[dependabot-core#15674](https://github.com/dependabot/dependabot-core/pull/15674), was open when this
was decided, and callers were reported to be offered downgrades.

One version line lost on what a version says: a fix to one action would show up as a release of
every other, and a breaking change to one would make a major for all.

One repository per action lost on overhead: each would need its own tooling, CI, Dependabot setup
and settings, for actions of a few dozen lines.

### Consequences

- Good, because a version says something about the one action it belongs to.
- Good, because the tooling, CI and settings are shared, and a new action is a folder.
- Bad, because Dependabot's handling of slash-scoped tags was not yet observed on a caller when this
  was decided. If its pull requests turn out wrong, the fallback is a repository of its own for each
  action, not one shared version line.
- Bad, because a release workflow has to parse which action a tag belongs to.
