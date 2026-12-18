# read-versions

Reads tool versions from a `devcontainer.json` into step outputs, so that CI installs the versions
the devcontainer pins without stating them a second time.

```yaml
- uses: NicoVIII/actions/read-versions@<commit-sha> # read-versions/v0.1.0
  id: versions
  with:
    path: .devcontainer/devcontainer.json # the default
    read: |
      otp: image
      gleam: gleam
      just: just
      pnpm: node.pnpmVersion
- uses: erlef/setup-beam@<commit-sha> # v1
  with:
    otp-version: ${{ steps.versions.outputs.otp }}
    gleam-version: ${{ steps.versions.outputs.gleam }}
```

`read` takes one `<output>: <selector>` per line, and each line sets the output it names:

| Selector             | Reads                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------- |
| `image`              | the tag of `image`, e.g. `29.1.3` from `erlang:29.1.3`                                 |
| `<feature>`          | the `version` option of the feature, or its value where that is a plain version string |
| `<feature>.<option>` | another option of the feature                                                          |

A feature is named by the last part of its ID, without tag or digest:
`ghcr.io/devcontainers/features/node:1` is `node`. So a feature called `image` can't be selected.

The file may use what `devcontainer.json` allows beyond JSON: comments and trailing commas.

## Failures

The step fails, sets no output, and lists every problem it found when:

- a selector names a feature the file doesn't have, or one that several features share
- the feature doesn't set the option
- `image` is selected and the devcontainer has no `image`, because it builds a Dockerfile, or the image has no tag
- the file is missing or isn't valid JSONC

The step never falls back to an empty value: a setup action given an empty version may install
whatever it considers latest instead of failing.

Changes: [CHANGELOG.md](CHANGELOG.md).
