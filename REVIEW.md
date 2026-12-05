# Code and architecture review (`social-embed/social-embed`)

Posture: `experimental` (`@social-embed/lib` and `@social-embed/wc` are pre-1.0
published packages; `packages/site` is `private` and unpublished, so keep brand
colors, typography, spacing, and layout locked unless an issue asks to alter
them).

[Posture](https://github.com/social-embed/.github/blob/HEAD/CONTRIBUTING.md#posture)
defines `experimental`, `stable` and `private`.

Review the complete change against `<base>`, including untracked files. Report
all findings in one pass without editing files. Follow
[.github/WRITING.md](.github/WRITING.md) for prose, comments, and commit text.

## Layer ownership

| Layer | Workspace paths | Owns | Must not own |
| --- | --- | --- | --- |
| Provider grammar and registry (`@social-embed/lib`) | `packages/lib/src/**` | URL parsing, `http`/`https` scheme and host validation, provider matching, ID extraction, embed URL construction, shared provider dimension metadata | DOM APIs, `customElements`, Shadow DOM CSS, or framework bindings |
| Web Component (`@social-embed/wc`) | `packages/wc/src/**` | `<o-embed>` custom element lifecycle, string attribute reflection, Shadow DOM and CSS custom property presentation | New hardcoded `switch (provider.name)` tables or provider-specific URL regexes |
| Documentation site (`@social-embed/site`) | `packages/site/**` | Astro documentation pages, live playgrounds, framework integration examples | Duplicated provider regexes, `@ts-ignore` overrides, or unrequested visual redesigns |

### Adapter versus duplicated rule

Boundary code in `@social-embed/wc` and `packages/site` translates custom
element attributes, CSS custom properties, and playground UI state into calls
against `@social-embed/lib`. Block when outer layers re-compute URL validation,
scheme checks, or provider matching that `@social-embed/lib` already owns.

### Changing the map

Do not `BLOCK` against `<base>:REVIEW.md`'s prior owner row when a pull request
migrates an invariant cleanly to a single owner, updates callers, tests, and
`REVIEW.md` in the same diff, and states the old and new owner in the pull
request description. Before blocking on placement, state the strongest case
that the change is a valid boundary adapter or ownership transfer and explain
why that case fails.

### Rejected here

- **Suppressing type or lint errors with `@ts-ignore`, bare `@ts-expect-error`,
  `eslint-disable`, `oxlint-disable`, or `as any`**: `.oxlintrc.json` sets
  `typescript/ban-ts-comment` to `error` (described
  `@ts-expect-error -- reason` is reserved for negative type tests). Fix
  provider and DOM types at their source, and do not reintroduce
  `.augment-guidelines`, `.cursor/rules`, or `.windsurfrules`.
- **Expanding hardcoded provider dispatch inside `OEmbedElement.ts`**
  (`packages/wc/src/OEmbedElement.ts`): `OEmbedElement` carries legacy
  per-provider dispatch on trunk as migration debt, not precedent. Route new
  provider metadata, default dimensions, and URL extraction through
  `EmbedProvider` and `EmbedProviderRegistry` in `@social-embed/lib` rather
  than adding new `switch (provider.name)` branches in `@social-embed/wc`.
- **Asserting HTML attributes without checking rendered CSS layout**
  ([`b68456af`](https://github.com/social-embed/social-embed/commit/b68456af)):
  CSS custom property fallbacks (`560px` by `315px`) overrode YouTube Shorts
  HTML attributes (`347` by `616`) inside `<o-embed>`. Changes to dimensions,
  aspect ratios, CSS custom properties, or Shadow DOM styles require a Chromium
  Playwright (`@vitest/browser-playwright`) bounding-box or computed-style
  assertion.
- **Unescaped dots or unanchored hosts in provider URL matching**
  ([`519cad46`](https://github.com/social-embed/social-embed/commit/519cad46)):
  Legacy regexes in trunk modules such as `wistia.ts`, `edpuzzle.ts`, and
  `loom.ts` left unescaped dots as migration debt. Every new or modified
  provider matcher must escape literal dots (`\.`), restrict schemes to
  `http`/`https`, accept valid `www.` subdomains where supported, and carry
  negative host-spoofing tests (`https://wiXst=medias/123` must fail).
- **Reverting whole `src/` directories during test-bite verification**
  ([`519cad46`](https://github.com/social-embed/social-embed/commit/519cad46)):
  Unit tests (`packages/lib/src/utils.test.ts`, `providers.test.ts`,
  `registry.test.ts`) live beside production code inside `src/`. Restore
  modified non-test files and remove newly added production files without
  touching co-located `*.(test|spec|test-d).*` or `__tests__/` files when
  proving a test fails without the fix.

## Regression baseline and decision

1. For bug fixes and behavioral changes, prove the regression test fails on
   `<base>` (or on `<pre_fix_head>` when fixing a defect introduced earlier in
   the same open pull request) through the real owning module rather than
   `vi.mock` stubs.
2. Check generated `<iframe>` HTML templates for valid, non-duplicated
   attributes (trunk `renderDailyMotion` carries a legacy duplicate `allow=`
   attribute; do not add duplicate attributes in new or touched templates).
3. Require temporary upstream workarounds to be declared in
   `.github/workarounds.toml` with a pinned issue URL, an
   `npm:<pkg>>=<version>` removal predicate (or `issue_only = true` with
   `reason_no_lock`), and the workaround `id` cited in source, verified by the
   shared `check-workarounds` action in CI.
4. Emit `BLOCK` or `NO FINDINGS` (plus optional non-blocking `NOTE` items).
   Every `BLOCK` must cite the file and rule or failing input and state a
   concrete test, command, or code observation that would prove the finding
   wrong.

## Verdict

These rules decide which findings block.

- **Base run**: A finding that code misbehaves shows its check run on `<base>`
  and on the change, with one line of output from each.
- **Existing and separate**: Behavior `<base>` already has does not block.
  Report it as a `NOTE`, unless the change adds a promise the behavior breaks;
  then the broken promise is the finding.
- **Unverified**: A gate nobody ran is unverified. Name the command that would
  run it. It holds the merge until someone runs it, and it does not make the
  verdict `BLOCK`.
- **Behavior defects**: A behavior defect blocks when a caller can reach it in
  a supported environment, or when it breaks a promise in the pull request
  description, a docstring, help text or the changelog. Otherwise it is a
  `NOTE`.
- **Checks and claims**: A weakened check, a rule written in a second place and
  a behavior claimed as tested with no test that bites block whether or not a
  caller reaches them.
