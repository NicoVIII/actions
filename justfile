# List the recipes
default:
    @just --list

# Install the dependencies the lockfile names
install:
    pnpm install --frozen-lockfile

# Run every check
check: format-check type-check lint test dist-check

format:
    pnpm exec oxfmt

format-check:
    pnpm exec oxfmt --check

type-check:
    pnpm exec tsc

lint:
    pnpm exec eslint --max-warnings 0

# Bundle each action into the dist/ the runner executes. CommonJS dependencies inside the ESM
# bundle require Node's built-ins, which only a real require can load. jsonc-parser's main entry is
# UMD that loads its parts by dynamic require, so its ESM build ("module") is preferred
build:
    #!/usr/bin/env bash
    set -euo pipefail
    for action in */action.yml; do
        dir="$(dirname "$action")"
        pnpm exec esbuild "$dir/src/main.ts" --bundle --platform=node --target=node24 --format=esm --main-fields=module,main \
            --outfile="$dir/dist/index.js" --log-level=warning \
            --banner:js="import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);"
    done

# The bundle tests run against dist/, so it is built first
test: build
    node --test '*/src/**/*.test.ts' '*/test/**/*.test.ts' 'scripts/**/*.test.ts'

# Fails where a dist/ differs from what its sources build. It compares with the index, so the hook
# checks what is being committed, and CI, on a clean checkout, what was committed
dist-check: build
    #!/usr/bin/env bash
    set -euo pipefail
    dist=':(glob)*/dist/**'
    if ! git diff --quiet -- "$dist" || [ -n "$(git ls-files --others --exclude-standard -- "$dist")" ]; then
        git status --short --untracked-files=all -- "$dist"
        echo "dist/ is stale: run just build and add it" >&2
        exit 1
    fi

# Print the release notes of a tag such as read-versions/v1.0.0, failing where the action declares another version
release-notes tag:
    @node scripts/release-notes.ts {{ tag }}
