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
    C --> D[npx @mermaid-lint/cli --format json]
    D --> E{Parsed OK?}
    E -->|no| F[Report unexpected output]
    E -->|yes| G[buildAnnotations]
    G --> H[core.error / core.warning]
    G --> I[Set diagrams, errors, warnings outputs]
    H --> J{CLI exit code}
    I --> J
    J -->|zero| K[Step passes]
    J -->|non-zero| L[Step fails]
```

The action shells out to `@mermaid-lint/cli`, reads its JSON report, and
converts each finding into a GitHub annotation anchored to the right source
line. The CLI's exit code — not the annotation count — decides pass or fail.

### Node.js

The action itself runs on GitHub's bundled Node 24 runtime. The CLI it starts
with `npx` uses whatever `node` is on the runner's `PATH`, and needs **Node 22
or newer**. GitHub-hosted runners already satisfy this; if your job runs
`actions/setup-node` before this step, pick 22 or later.

## Inputs

| Input | Required | Default | Description |
|---|---|---|---|
| `files` | No | *(git-tracked *.md / *.mmd / *.mdx)* | Space-separated glob patterns to validate |
| `strict` | No | `false` | Pass `--strict`, promoting advisory warnings to failures |
| `version` | No | `0.88.0` | Version of `@mermaid-lint/cli` to run (an exact version or an npm range) |
| `working-directory` | No | `.` | Directory to run mermaid-lint from |

### About `version`

The default is one exact CLI release, not a range. An action pinned to a commit
SHA or a release tag therefore always runs the same linter, and a new CLI
release cannot change the outcome of a build whose own inputs never moved.
Each action release moves the default to the current CLI, so `@v1` still
follows along, one action release at a time.

Why not a range: the action starts the CLI with `npx`, which resolves a range
when the job runs. Under `^0.86.1` a workflow pinned to a commit SHA of this
action would still have run whichever `0.86.x` npm served that day, so the pin
covered the wrapper and not the program that decides whether a diagram is
valid. npm has no commit pin for a package run this way, but a published
version cannot be replaced, so an exact version is the counterpart of the SHA
pin. The CLI's own dependencies are still resolved by npm at run time; of
those, `mermaid`, which gives the verdict, is pinned exactly by the CLI.

To take CLI patch releases as they are published, pass a range:

```yaml
- uses: jasonworden/mermaid-lint-action@v1
  with:
    version: '^0.88.0'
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

Requires Node.js 24 (provided by the GitHub-hosted runners).

## Development

```bash
npm ci
npm test              # unit tests: offline, no network
npm run verify-dist   # rebuild and fail if the committed bundle drifted
npm run test:integration  # runs the built bundle against the real CLI
```

`dist/` is a committed [ncc](https://github.com/vercel/ncc) bundle, because
GitHub runs the bundle directly rather than installing dependencies. Any change
under `src/` therefore needs `npm run build` committed alongside it; CI fails
the build if the two drift apart. It is marked `linguist-generated` so pull
request diffs collapse it — a dependency bump rewrites most of the 1 MB file.

`npm test` is unit-only so it stays fast and offline. The integration tests
run the built bundle against the real CLI and assert that annotations land on
the right source lines, deriving the expected line by searching the fixture
rather than hard-coding it. CI also runs the action against its own diagrams
via `uses: ./`, including a deliberately broken fixture it expects to fail.
That is not circular — the action depends on the `@mermaid-lint/cli` npm
package, which has no dependency back on this repository.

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
