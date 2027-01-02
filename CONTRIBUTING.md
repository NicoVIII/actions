# Contributing

## Setup

Open the repository in its devcontainer. It brings Node, pnpm, `just` and lefthook at the versions
CI uses, installs the dependencies and the pre-commit hook. Without it, install those tools at the
versions [`.devcontainer/devcontainer.json`](.devcontainer/devcontainer.json) names, then run
`just install` and `lefthook install`.

## Checks

```sh
just check   # format, types, lint, tests, and whether each dist/ matches its sources
just format  # fix the formatting
just build   # bundle every action into its dist/
```

The pre-commit hook runs `just check` when a commit touches code. CI runs it on every push and pull
request, and runs it inside the devcontainer when `.devcontainer/` changes and once a week.

## Layout

Each action is a folder at the root with its own version:

- `action.yml` with `runs.using: node24` and `main: dist/index.js`
- `package.json`, where its version is declared and nowhere else, and its dependencies
- `src/main.ts` as the entry point, with the rest of `src/` and its unit tests beside it
- `test/` for tests that run the built `dist/index.js` the way the runner does
- `dist/index.js`, the bundle the runner executes. It is committed, since callers run it straight from
  the repository: change `src/` and run `just build`
- `README.md` and `CHANGELOG.md`

A new action needs no change to the tooling: `just build` and the tests pick up every folder with an
`action.yml`.

## Dependency updates

Dependabot edits `package.json` and the lockfile but doesn't build. A bump that changes what is
bundled, such as an action's dependency or esbuild, therefore fails `dist-check` until someone checks
out its branch, runs `just build` and commits the new `dist/`. Nothing rebuilds it automatically:
that would take a job with write access triggered by pull requests.

## Landing a change

The maintainer merges to `main`; anyone else opens a pull request. A change users notice adds its
line under `Unreleased` in the action's `CHANGELOG.md`.

Pull requests are accepted at the AI levels 0, R and W, but not X. The [AI
policy](https://github.com/NicoVIII/.github/blob/main/AI_POLICY.md) says what that means and how the
maintainer works with AI.

## Releasing

Only the maintainer releases. To release an action, set the new version in its `package.json`, turn
`Unreleased` in its changelog into a dated section for that version, and push the tag
`<action>/v<version>`. The release workflow runs `just check`, checks the tag against both, and
publishes the release with that section as its notes. A ruleset keeps release tags from being moved
or deleted, so a wrong release is fixed by a new one. Why every action has tags of its own:
[decision 0001](docs/decisions/0001-tags-per-action.md).

After the next release of `read-versions`, check the pull request Dependabot opens for it in
[NicoVIII/advent-of-code](https://github.com/NicoVIII/advent-of-code). Nobody has seen Dependabot
handle per-action tags yet. The pull request should move both the SHA and the trailing comment to
the new tag. If it does, file an issue in [NicoVIII/standards](https://github.com/NicoVIII/standards)
to name `read-versions` in `repo-setup.md` § Toolchain as the step native CI reads its versions with.
If it doesn't, follow the fallback in decision 0001. Either way, remove this paragraph afterwards.
