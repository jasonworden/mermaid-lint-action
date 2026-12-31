# mermaid-lint-action

[![GitHub Marketplace](https://img.shields.io/badge/Marketplace-mermaid--lint-blue?logo=github)](https://github.com/marketplace/actions/mermaid-lint)
[![mermaid-lint](https://img.shields.io/github/actions/workflow/status/jasonworden/mermaid-lint-action/mermaid.yml?branch=main&label=mermaid-lint&labelColor=24292f&logo=data%3Aimage%2Fsvg%2Bxml%3Bbase64%2CPHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCA2NCA2NCI%2BPGRlZnM%2BPHBhdGggaWQ9ImhlYWQiIGQ9Ik0yNiAzNFYyM0MyNiAxMyA0MCA3IDYyIDRDNTQgMTAgNDYgMTggNDYgMjdWMzRaIiBzdHJva2UtbGluZWpvaW49InJvdW5kIi8%2BPGcgaWQ9ImJydXNoIj48dXNlIGhyZWY9IiNoZWFkIiBmaWxsPSIjZTIzZDc4IiBzdHJva2U9IiNlMjNkNzgiIHN0cm9rZS13aWR0aD0iMiIvPjxwYXRoIGQ9Ik0zMi41IDMwVjI1QzMyLjUgMTkgMzggMTQgNDUgMTFNMzkuNSAzMFYyN0MzOS41IDIzIDQyIDE5IDQ1LjUgMTciIGZpbGw9Im5vbmUiIHN0cm9rZT0iI2E4MWY1NSIgc3Ryb2tlLXdpZHRoPSIzIiBzdHJva2UtbGluZWNhcD0icm91bmQiLz48L2c%2BPG1hc2sgaWQ9ImdhcCI%2BPHJlY3Qgd2lkdGg9IjY0IiBoZWlnaHQ9IjY0IiBmaWxsPSIjZmZmIi8%2BPHVzZSBocmVmPSIjaGVhZCIgZmlsbD0iIzAwMCIgc3Ryb2tlPSIjMDAwIiBzdHJva2Utd2lkdGg9IjYuNSIvPjwvbWFzaz48L2RlZnM%2BPHBhdGggZD0iTTMyIDUxVjU5IiBzdHJva2U9IiMwZTlmOGUiIHN0cm9rZS13aWR0aD0iOSIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8%2BPHBhdGggZD0iTTE4IDM4SDQ2VjQwQTkgOSAwIDAgMSAzNyA0OUgyN0E5IDkgMCAwIDEgMTggNDBaIiBmaWxsPSIjZjA4YzAwIiBzdHJva2U9IiNmMDhjMDAiIHN0cm9rZS13aWR0aD0iMiIgc3Ryb2tlLWxpbmVqb2luPSJyb3VuZCIvPjxnIG1hc2s9InVybCgjZ2FwKSI%2BPHVzZSBocmVmPSIjYnJ1c2giIHRyYW5zZm9ybT0ibWF0cml4KC0xIDAgMCAxIDY0IDApIi8%2BPC9nPjx1c2UgaHJlZj0iI2JydXNoIi8%2BPC9zdmc%2B)](https://github.com/jasonworden/mermaid-lint-action/actions/workflows/mermaid.yml)

Validate Mermaid diagrams in your CI pipeline with **inline PR annotations** — errors appear directly on the diff lines where they occur.

**[mermaid-lint →](https://github.com/jasonworden/mermaid-lint)** · [GitHub Marketplace listing](https://github.com/marketplace/actions/mermaid-lint)

## Usage

```yaml
- uses: jasonworden/mermaid-lint-action@v1
```

### Full example

```yaml
name: Lint
on: [push, pull_request]

jobs:
  mermaid:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: jasonworden/mermaid-lint-action@v1
        with:
          files: 'docs/**/*.md **/*.mmd'
          strict: true
```

## How it works

```mermaid
flowchart TD
    A[Workflow step] --> B[action.yml]
    B --> C[dist/index.mjs]
    C --> V{version input}
    V -->|the bundled one, by default| D[dist/linter]
    V -->|any other| N[npx @mermaid-lint/cli]
    D --> E{JSON report?}
    N --> E
    E -->|no| F[Report unexpected output]
    E -->|yes| G[buildAnnotations]
    G --> H[core.error / core.warning]
    G --> I[Set diagrams, errors, warnings outputs]
    H --> J{CLI exit code}
    I --> J
    J -->|zero| K[Step passes]
    J -->|non-zero| L[Step fails]
```

The linter, `@mermaid-lint/cli`, ships inside the action, so by default a run
downloads nothing from npm. The action starts it, reads its JSON report, and
converts each finding into a GitHub annotation anchored to the right source
line. The CLI's exit code — not the annotation count — decides pass or fail.

### Node.js

The action and its bundled linter run on GitHub's own Node 24 runtime, so your
job needs no Node, and one it sets up for itself is not used.

Only when `version` names another release does the action use `npx`, which
takes `npx` and `node` from the runner's `PATH`; recent CLI releases need
**Node 22.12 or newer**.

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `files` | No | *(git-tracked *.md / *.mmd / *.mdx)* | Space-separated glob patterns to validate |
| `strict` | No | `false` | Pass `--strict`, promoting advisory warnings to failures |
| `version` | No | `0.90.0` | Version of `@mermaid-lint/cli` to run. The default is bundled; any other version or npm range is downloaded |
| `working-directory` | No | `.` | Directory to run mermaid-lint from |

### About `version`

The default is the release bundled in the action, in `dist/linter/`: the CLI,
mermaid and every other dependency, at the versions in `package-lock.json`.
An action pinned to a commit SHA therefore pins the whole linter, and:

- nothing is fetched from npm when your job runs, so the step works offline and
  no package can change under it;
- npm settings in your repository, such as `min-release-age` or a private
  registry in `.npmrc`, do not affect it.

CI rebuilds the bundle from the lockfile on every pull request and fails if the
committed files differ. Each action release moves to the current CLI, so `@v1`
follows along, one action release at a time.

Any other `version` is downloaded with `npx` when the job runs. npm then
resolves the CLI's own dependencies too, so prefer the default, or an older
release of this action, where you can.

To take CLI patch releases as they are published, pass a range:

```yaml
- uses: jasonworden/mermaid-lint-action@v1
  with:
    version: '^0.90.0'
```

To track the latest CLI instead, pass an empty string:

```yaml
- uses: jasonworden/mermaid-lint-action@v1
  with:
    version: ''
```

### About `strict`

`strict` maps to the CLI's `--strict` flag. It is not the only thing that can
fail a run: rules whose own severity is `error` — `duplicate-ids`, for
instance — already exit non-zero without it. Warnings are annotated either
way, so a failing run always has something pointing at its cause.

## Outputs

| Output | Description |
|---|---|
| `diagrams` | Total diagrams checked |
| `errors` | Number of diagrams with errors |
| `warnings` | Number of semantic warnings |

### Use outputs

```yaml
- uses: jasonworden/mermaid-lint-action@v1
  id: lint
- run: echo "Found ${{ steps.lint.outputs.errors }} errors"
```

## Annotations

Errors appear as inline annotations on the PR diff:

```
docs/api.md:42: error: Expecting 'SPACE', got: '->'
```

## Status badge

GitHub gives every workflow file a badge showing its latest result on your
default branch. A badge covers a whole workflow file, not one job or step, so
give this action a workflow of its own, such as `.github/workflows/mermaid.yml`:

```yaml
name: mermaid-lint
on:
  push:
    branches: [main]
  pull_request:

jobs:
  mermaid:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: jasonworden/mermaid-lint-action@v1
```

Then add the badge to your README, with `OWNER/REPO` replaced:

```markdown
[![mermaid-lint](https://img.shields.io/github/actions/workflow/status/OWNER/REPO/mermaid.yml?branch=main&label=mermaid-lint&logo=mermaid)](https://github.com/OWNER/REPO/actions/workflows/mermaid.yml)
```

The badge works the same without this action, and the
[mermaid-lint docs](https://github.com/jasonworden/mermaid-lint/blob/main/docs/ci-and-precommit.md#status-badge)
show GitHub's plain badge and a workflow that runs the CLI directly.

## Requirements

A runner that supports `node24` actions, as GitHub-hosted runners do.

## Development

```bash
npm ci
npm run typecheck     # check src/ and scripts/ against their JSDoc types
npm test              # unit tests: offline, no network
npm run verify-dist   # rebuild and fail if the committed bundle drifted
npm run test:integration  # runs the built bundle, linter included
```

`dist/` is committed, because GitHub runs it directly rather than installing
dependencies. `npm run build` writes both parts of it:

- `dist/index.mjs`, the action itself, bundled from `src/` with
  [ncc](https://github.com/vercel/ncc);
- `dist/linter/`, the linter, bundled from the `@mermaid-lint/cli` in
  `package-lock.json` by `scripts/build-linter.js` with
  [esbuild](https://esbuild.github.io), with the licenses of everything in it in
  `LICENSES.txt`.

Commit the build with any change to `src/` or the lockfile; CI fails if the two
drift apart. `dist/` is marked `linguist-generated` so pull request diffs
collapse it.

To move to a new CLI release:

1. `npm install --save-dev --save-exact @mermaid-lint/cli@X.Y.Z`
2. Set the same version as the `version` default in `action.yml` and in the
   inputs table above. `npm test` fails if any of these disagree.
3. `npm run build`, then bump this package's version (see [Releasing](#releasing)).

`npm test` is unit-only so it stays fast and offline. The integration tests
run the built bundle with its real linter and assert that annotations land on
the right source lines, deriving the expected line by searching the fixture
rather than hard-coding it. They also run a copy of `dist/` on its own, with
an `npx` that records any call, to prove the default downloads nothing. CI
then runs the action against its own diagrams via `uses: ./`, including a
deliberately broken fixture it expects to fail, and once with an older CLI so
that the `npx` path meets the real npm. That is not circular: the action
bundles the published `@mermaid-lint/cli` package, which has no dependency back
on this repository.

## Releasing

Releases are driven by `package.json`'s version, bumped in the PR itself:

1. Bump the version in your PR — `npm version patch|minor|major --no-git-tag-version`.
2. Merge to `main`.
3. The release workflow tags it, publishes the GitHub Release, and force-moves
   the major alias so `@v1` follows along.

No tag is pushed by hand, and no workflow commits back to `main`.

A PR that changes anything consumers actually run, without bumping the version,
fails the Version Check job — otherwise the merge would quietly produce no
release at all. Docs, CI, tests, and scripts are exempt; everything else
requires a bump, so a newly added released path fails closed rather than
silently skipping its release.

Version Check only blocks a merge if it is configured as a **required status
check** in branch protection. That setting lives in repository settings, not in
this repo, so nothing here can enforce or detect it.

Bumping the major version starts a new alias (`v2`) and leaves the previous one
pinned to its last release, so existing `@v1` consumers keep working.

## Maintainer

Created and maintained by [Jason Worden](https://github.com/jasonworden) as part
of [mermaid-lint](https://github.com/jasonworden/mermaid-lint). Contributions
and [issues](https://github.com/jasonworden/mermaid-lint-action/issues) are welcome.
If it saves you time, you can sponsor the work on [GitHub Sponsors](https://github.com/sponsors/jasonworden) or [Ko-fi](https://ko-fi.com/jasonworden).

## License

[MIT](LICENSE)
