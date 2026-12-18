# Agent instructions

- **A change to one action never touches another's version or changelog.** Every action is
  released on its own ([decision](docs/decisions/0001-tags-per-action.md)).

## Standards

The standards this repository follows are pinned in `docs/standards/`; an empty folder is filled by
`git submodule update --init`. A task usually falls under several of them: before starting, read
every one whose work the task includes.

- `code-style.md`: writing or reviewing any code.
- `architecture.md`: designing, changing or reviewing module structure, domain types, boundaries or
  error handling.
- `testing.md`: writing, placing or reviewing tests, or verifying by hand that a change works.
- `repo-setup.md`: changing tooling: task runner, hooks, CI, devcontainer, dependency updates,
  releases, repository settings.
- `library.md`: changing an action's runtime or dependency versions, or cutting a release.
- `documentation.md`: writing or reviewing a README, `AGENTS.md` or other docs.
- `github.md`: filing, labelling or closing an issue.
- `commit-messages.md`: writing a commit message.

The pin moves only with an audit against the new version, so a Dependabot pull request for it is
not merged: it signals that an audit is due.
