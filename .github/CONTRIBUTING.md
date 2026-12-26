# Contributing

Thanks for looking. `@social-embed/lib` and `@social-embed/wc` are published
and used; `packages/site` is not. Bug reports with a reproduction URL, and
notes on where an attribute or a provider behaves differently than documented,
are the most useful things to open right now.

How this project writes prose — README, changelog, commit messages, TSDoc, and
source comments — is set out separately in [WRITING.md](WRITING.md). Read that
before changing any of it. The constraints every change is held to, and the
map of what is where, are in [AGENTS.md](../AGENTS.md); architectural
ownership and review criteria are in [REVIEW.md](../REVIEW.md).

## Getting set up

This is a pnpm workspace. Node 26 is what this repository develops against
(`.nvmrc`); the root `engines` requires `^22.22.2 || ^24.15.0 || >=26`, and
CI additionally verifies 22.x and 24.x on every push.

```console
$ pnpm install
```

`packages/wc` tests run in a real Chromium via Playwright. Install the browser
once before running them:

```console
$ pnpm --filter @social-embed/wc exec playwright install chromium
```

## The gates

CI (`.github/workflows/node-ci.yaml`) is the order of record. To keep matrix
runs fast without dropping coverage, checks are split across jobs:

- Node `22.x`: `check-workarounds`, `astro sync`, `format:check`, `lint`,
  `lint:css`, `lint:type-aware`, `pnpm build`, `pnpm run check:examples`,
  `@social-embed/lib` tests, and
  `node scripts/test-consumers.mjs --node-only`.
- Node `24.x`: `pnpm build`, `@social-embed/lib` and `@social-embed/wc`
  Chromium tests, `node scripts/test-consumers.mjs --exclude typescript-matrix`,
  and `node scripts/test-consumers.mjs --bun-only`.
- Node `26.x`: `pnpm build`, `@social-embed/lib` tests, `@social-embed/site`
  tests, `--node-only` consumers, and
  `node scripts/test-consumers.mjs --only typescript-matrix`.
- `integrations` (Node `24.x`): `pnpm build`,
  `node scripts/test-consumers.mjs --integrations --stage-embed`, and
  `REQUIRE_EXAMPLES_EMBED=1 pnpm --filter @social-embed/site build` (which runs
  `astro-site-link-check` against `dist/`).

Run these locally:

```console
$ pnpm run format:check
```

```console
$ pnpm run lint
```

```console
$ pnpm run lint:css
```

```console
$ pnpm run lint:type-aware
```

```console
$ pnpm build
```

```console
$ pnpm test
```

`format:check` runs oxfmt over everything it supports and Biome over `.astro`
frontmatter, which oxfmt cannot format. `lint` is oxlint; oxlint does not lint
CSS, so `lint:css` runs stylelint. `lint:type-aware` is oxlint's type-aware
rules (tsgolint). Fix with `pnpm run format`, `pnpm run lint:fix` and
`pnpm run lint:css:fix`.

The following exist and are useful locally, but CI does not run them today —
a red result here does not block a push, though it should still get fixed:

Recursive `tsc --noEmit` per package, plus `astro check` for the site:

```console
$ pnpm run check
```

`packages/site`'s `check` script currently fails: `astro check` needs a
TypeScript programmatic API that the TypeScript 7 native compiler does not
ship yet (tracked upstream at
[withastro/roadmap#1321](https://github.com/withastro/roadmap/discussions/1321)).
`packages/site/package.json`'s `type-check` script works around this with a
plain `tsc` project (`tsconfig.typecheck.json`) that covers every `.ts`/`.tsx`
file but not `.astro` templates — see the comment at the top of
`packages/site/tsconfig.typecheck.json` for the exact gap. Restore `astro
check` directly with `pnpm --filter @social-embed/site type-check:astro` once
TypeScript 7.1 ships the API.

Type-aware lint via oxlint (lib and wc) plus the TS7 workaround above (site):

```console
$ pnpm run type-check
```

Unused exports, files, and dependencies:

```console
$ pnpm run knip
```

`packages/wc` also lints its Lit templates, which oxlint does not parse:

```console
$ pnpm --filter @social-embed/wc run lint:lit-analyzer
```

Verify declared upstream workarounds in `.github/workarounds.toml` against
`pnpm-lock.yaml`.

CI runs the shared
[check-workarounds](https://github.com/libtmux/.github/tree/main/actions/check-workarounds)
action for this. To run it locally, set `CHECK_WORKAROUNDS` to
`actions/check-workarounds/check_workarounds.py` in a checkout of
`libtmux/.github`:

```console
$ python3 -B "${CHECK_WORKAROUNDS:?path to check_workarounds.py}" --root .
```

Before claiming a test or a gate works, show it failing. A gate that has never
been red is an assumption.

## Tests

Each package runs Vitest directly (`vitest run`), not a wrapper:

- `packages/lib`: Node environment. `test/*.test-d.ts` are type-only
  assertions, run through Vitest's `typecheck` option (`checker: "tsc"`), not
  executed as JavaScript.
- `packages/wc`: browser environment via `@vitest/browser-playwright`
  (Chromium, headless). `test/browser-setup.ts` registers `<o-embed>` once
  before the suite; `test/utils.ts` exports a `fixture()` helper that mounts
  an HTML template into the document and waits a tick for custom-element
  upgrade — reach for it instead of `document.createElement` plus manual
  wiring. `pretest` builds `@social-embed/lib` first, since `wc` imports it.
- `packages/site`: `happy-dom` environment, for React-island and Astro
  content-collection tests.

Run one package's suite with `--filter`:

```console
$ pnpm --filter @social-embed/lib test
```

Run a single file — the most-needed, least-documented command — by passing
its path through the same way:

```console
$ pnpm --filter @social-embed/lib test src/utils.test.ts
```

The root `pnpm test` recurses into all three packages
(`pnpm run --recursive test`); use the per-package form above when debugging
one package instead of waiting on the others.

### Verifying test bite

Unit tests such as `packages/lib/src/utils.test.ts` live beside production
modules inside `src/`. For bug fixes and behavioral changes, show that the
regression test fails inside the real owner call once modified non-test
production files are back at `origin/master` (or `<pre_fix_head>` when fixing a
defect introduced earlier in the same pull request) and newly added production
files are gone:

```console
$ : "${BITE_TEST:?set BITE_TEST to the regression test}" && \
  wt=$(mktemp -d) && \
  git worktree add --quiet --detach "$wt" HEAD && \
  ( cd "$wt" && \
    base=${BITE_BASE:-origin/master} && \
    git diff --name-only --no-renames "$base" HEAD | \
    grep -E '\.((m|c)?(ts|js)x?|css|astro|svelte|vue)$' | \
    grep -Ev '(^|/)(__tests__|__mocks__|tests?|e2e)/|\.(test|spec|test-d)\.' \
      > bite.files && \
    git restore --source="$base" --worktree \
      --pathspec-from-file=bite.files && \
    { { pnpm install --frozen-lockfile && \
        pnpm test; } 2>&1 | \
      tee bite.log; \
      grep -E ' FAIL .* > ' bite.log | \
        grep -F -- "$BITE_TEST"; } ); \
  bite=$?; \
  git worktree remove --force "$wt"; \
  test "$bite" -eq 0
```

This runs in a disposable `git worktree` at `HEAD`, so the checkout and any
uncommitted edit stay untouched; commit the change first. Set `BITE_TEST` to
the test's name as vitest prints it. `BITE_BASE` defaults to `origin/master`;
set it to the pre-fix commit when the defect was introduced earlier in the same
pull request. The command succeeds only when the runner reports that test as
failed, and it prints the failure line. A missing runner, a build error or an
import error prints no such line, so it is not a bite. Check that the printed
failure is the assertion that describes the defect.

## Documentation

`packages/site` is an Astro + Starlight site. The root `docs`, `docs:serve`,
and `docs:gen:watch` scripts recurse into a script name no package defines and
fail (`[ERR_PNPM_RECURSIVE_RUN_NO_SCRIPT]`) — use the site's own scripts
instead:

```console
$ pnpm --filter @social-embed/site dev
```

```console
$ pnpm --filter @social-embed/site build
```

```console
$ pnpm --filter @social-embed/site preview
```

Do not hand-edit `packages/site/src/content/docs/news.md`,
`packages/site/src/content/docs/lib/release-notes.md`, or
`packages/site/src/content/docs/wc/release-notes.md` — each is a symlink to a
`CHANGES.md` (see [WRITING.md](WRITING.md#the-changelog)); edit the
`CHANGES.md` and the site page follows.

## Releasing

Never create tags. Never push tags. The owner handles tagging and tag pushes,
because a `v*` tag push stages a release on npm.

`@social-embed/lib` and `@social-embed/wc` share one version and one tag for
the workspace, such as `v0.1.0-next.14`. Releases before that were tagged per
package: `@social-embed/lib@0.1.0-next.11`, `@social-embed/wc@0.1.0-next.13`.

A release goes out in this order:

1. One release commit sets `version` in `packages/lib/package.json` and
   `packages/wc/package.json` to the same value and dates the
   `## 0.1.0-next.14 (2026-12-17)` style heading in both `CHANGES.md` files.
   See [Release commits](WRITING.md#release-commits).
2. The owner pushes the commit, then the tag.
3. `.github/workflows/publish.yml` runs [the gates](#the-gates) on the tagged
   commit, builds and packs both packages with pnpm, and stages the tarballs
   with `npm stage publish` (the lib first). Prerelease versions (containing
   `-`, such as `0.3.0-alpha.4`) stage under the `next` dist-tag; stable
   versions stage under `latest`.
4. The owner approves the staged versions on npmjs.com, under "Staged
   Packages" in the account menu, the lib before the wc or both in one batch.
   Nothing is public until then.
5. The workflow's `dist-tags` job waits up to an hour for the approval and
   confirms `next` points at the prerelease version (or that both `latest` and
   `next` point at a stable version) for both packages. When the approval
   comes later, re-run the workflow via
   `gh workflow run publish.yml -f version=<version>`.

The workflow authenticates through npm
[trusted publishing](https://docs.npmjs.com/trusted-publishers), so no npm
token is stored in GitHub. Each package's trusted publisher names
`publish.yml` and the `npm` GitHub environment, which accepts only `v*` tags,
and allows `npm stage publish` and `npm dist-tag`, not a direct publish. The
jobs that hold the OIDC permission run no code from the repository: one
downloads the packed tarballs, the other only moves a dist-tag.

`scripts/check-release.mjs` stops the workflow before anything is staged when
the tag, the two manifests, the changelog headings or the tarballs disagree. It
also refuses a wc tarball whose lib dependency is still `workspace:*`, which is
what packing with npm instead of pnpm produces. Run it locally against a
release commit:

```console
$ node scripts/check-release.mjs --tag v0.1.0-next.14
```

A manual run of the workflow packs and checks the tarballs and dry-runs the
staging, without publishing:

```console
$ gh workflow run publish.yml
```

Given a `version`, a manual run skips all of that and only points `next` at a
version that is already public. It has to run from a `v*` tag, because the
`npm` environment accepts nothing else:

```console
$ gh workflow run publish.yml \
    --ref v0.1.0-next.14 \
    -f version=0.1.0-next.14
```

## Pull requests

One subject per pull request. Unrelated cleanup found along the way belongs in
its own commit, and usually in its own pull request.

Discuss a substantial change via an issue before making it.

Commit format is in [WRITING.md](WRITING.md#commits).

## Decorum

- Participants will be tolerant of opposing views.
- Participants must ensure that their language and actions are free of
  personal attacks and disparaging personal remarks.
- When interpreting the words and actions of others, participants should
  always assume good intentions.
- Behaviour which can be reasonably considered harassment will not be
  tolerated.

Based on
[Ruby's Community Conduct Guideline](https://www.ruby-lang.org/en/conduct/).

## Security

Please do not open a public issue for a vulnerability. This repository has
private vulnerability reporting enabled — use the "Report a vulnerability"
button under the repository's Security tab.
