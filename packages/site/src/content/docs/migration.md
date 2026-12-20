---
title: Migration notes
slug: migration
description: Breaking changes and upgrade guides for @social-embed/lib and @social-embed/wc.
sidebar:
  order: 45
---

## 0.1.0-next.14 (2026-12-17)

- **For library consumers**:
  - `VimeoProvider.getIdFromUrl()` returns `[id, hash]` for an unlisted Vimeo URL. For any other Vimeo URL it still returns the ID string. If you pass its result to `getEmbedUrlFromId()`, pass the hash as the second argument, or call `convertUrlToEmbedUrl(url)`, which does both steps:

    ```ts
    import { VimeoProvider } from "@social-embed/lib";

    const result = VimeoProvider.getIdFromUrl("https://vimeo.com/123456789/0a1b2c3d4e");
    // ["123456789", "0a1b2c3d4e"]

    const [id, hash] = Array.isArray(result) ? result : [result];
    VimeoProvider.getEmbedUrlFromId(id, hash);
    // "https://player.vimeo.com/video/123456789?h=0a1b2c3d4e"
    ```

  - `getVimeoIdFromUrl()` still returns the ID string. Read the hash with `getVimeoHashFromUrl()`.
- **For `<o-embed>` usage** in [`@social-embed/wc`](/wc/):
  - No code changes required. `<o-embed>` keeps the hash of an unlisted Vimeo URL.
- **For both packages**:
  - `engines.node` is `>=22`, up from `>=18`.

## `Provider` enum removal (2025-01-05)

Shipped in [`@social-embed/lib`](/lib/) `0.1.0-next.10` and [`@social-embed/wc`](/wc/) `0.1.0-next.12`.

- **For library consumers**:
  - Remove references to `Provider.*`; rely on `getProviderFromUrl(url)?.name` or use `convertUrlToEmbedUrl(url)` for an auto-detected embed link.
- **For `<o-embed>` usage** in [`@social-embed/wc`](/wc/):
  - No user code changes typically required, unless you were depending on the `Provider` enum externally.
  - Now it’s enough to set [`url`](/wc/api-reference/attributes/url/) on `<o-embed>`. Unknown providers use the [generic fallback](/wc/providers/generic/) `<iframe>` or produce an error message for invalid URLs.

---

For detailed changelogs, see the [Library release notes](/lib/release-notes/) and [Web Component release notes](/wc/release-notes/).
