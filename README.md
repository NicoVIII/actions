# actions

Small, focused GitHub Actions, each versioned and released on its own.

| Action                            | What it does                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------- |
| [`read-versions`](read-versions/) | Reads tool versions from a `devcontainer.json`, so CI installs what it pins. |

They grew out of what NicoVIII's repositories needed, and are written to be used by any repository
with the same need.

## Using an action

Reference an action by its folder and the full commit SHA of a release, with that release's tag in a
trailing comment:

```yaml
- uses: NicoVIII/actions/read-versions@<commit-sha> # read-versions/v0.1.0
```

A SHA can't be moved to other code the way a tag can. Dependabot's `github-actions` ecosystem
reads the comment, follows the action's tags and moves the SHA with them.

## What you can rely on

- **Each action follows [Semantic Versioning](https://semver.org/) on its own.** Its releases are
  tagged `<action>/v<major>.<minor>.<patch>`, so a release of one action never shows up as an update
  of another.
- **A breaking change comes only with a new major version,** and its changelog section says what to
  change, step by step. Before 1.0, a minor version may break; its changelog section says so.
- **Every release has notes:** the action's `CHANGELOG.md` and its
  [GitHub release](https://github.com/NicoVIII/actions/releases) list what changed for you.
- **Release tags are never moved or deleted;** a ruleset blocks it. There are no floating `v1` tags:
  pin a SHA.
- **A release is deliberate.** No automation tags one, and the release workflow runs every check
  before it publishes.

One person maintains these actions. Issues and pull requests are welcome, and answered as time
allows. Report a vulnerability privately, as the
[security policy](https://github.com/NicoVIII/.github/blob/main/SECURITY.md) describes.

Working on the actions: see [CONTRIBUTING.md](CONTRIBUTING.md). Licence: [MIT](LICENSE).
