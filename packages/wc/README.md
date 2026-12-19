# &lt;o-embed&gt; Web Component

> Store `<o-embed url="...">` consistently, then render the same tag natively with standards-compliant [Custom Elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements). ~10 kB gzipped.

[![GitHub license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/social-embed/social-embed/blob/master/LICENSE)
[![npm version](https://img.shields.io/npm/v/@social-embed/wc.svg?style=flat)](https://www.npmjs.com/package/@social-embed/wc)
[![Bundle size](https://img.shields.io/bundlephobia/minzip/@social-embed/wc)](https://bundlephobia.com/package/@social-embed/wc)

`<o-embed>` turns URLs from YouTube, YouTube Shorts, Vimeo, Spotify, Loom, Wistia, EdPuzzle, and DailyMotion into embedded players. Built on [Lit](https://lit.dev/) and the zero-dependency, ~2 kB gzipped [`@social-embed/lib`](https://social-embed.org/lib/) parser. No API key, no backend required.

Browser-compatible via `customElements` ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements), [WICG](https://github.com/WICG/webcomponents), [caniuse](https://caniuse.com/?search=Custom+Elements)).

Before (provider-specific `<iframe>` embed HTML):

```html
<iframe width="560" height="315"
  src="https://www.youtube.com/embed/G_QhTdzWBJk"
  frameborder="0"
  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
  allowfullscreen></iframe>
```

After (store the original URL in one `<o-embed>` tag):

```html
<o-embed url="https://www.youtube.com/watch?v=G_QhTdzWBJk"></o-embed>
```

## Demo & Examples

- [Try on CodePen](https://codepen.io/attachment/pen/poRRwdy)
- [Try on JSFiddle](https://jsfiddle.net/gitpull/vc13Lhkz/)
- [Interactive Playground](https://social-embed.org/wc/playground/)

### Live Examples by Platform

- [YouTube](https://social-embed.org/wc/providers/youtube/)
- [Vimeo](https://social-embed.org/wc/providers/vimeo/)
- [Spotify](https://social-embed.org/wc/providers/spotify/)
- [Loom](https://social-embed.org/wc/providers/loom/)
- [Wistia](https://social-embed.org/wc/providers/wistia/)
- [EdPuzzle](https://social-embed.org/wc/providers/edpuzzle/)
- [DailyMotion](https://social-embed.org/wc/providers/dailymotion/)

## Highlights

- **Portable storage**: store `<o-embed url="...">` instead of provider-specific `<iframe>` HTML.
- **No API key, no server**: URL conversion runs locally with static pattern matching.
- **Framework-agnostic**: works in plain HTML, React, Vue, Svelte, Astro, and Markdown/MDX.
- **Standards-based**: native [Custom Elements](https://developer.mozilla.org/en-US/docs/Web/API/Web_components/Using_custom_elements).
- **Lightweight**: ~10 kB gzipped including Lit, powered by the zero-dependency ~2 kB `@social-embed/lib` parser.
- **Responsive**: adapts to container width via attributes and CSS custom properties.

## Quick Start

### 1. Install

**npm:**
```bash
npm i @social-embed/wc
```

**pnpm:**
```bash
pnpm add @social-embed/wc
```

**yarn:**
```bash
yarn add @social-embed/wc
```

### 2. Add to your project

**Via CDN script tag:**

```html
<script type="module" src="https://esm.sh/@social-embed/wc"></script>
<o-embed url="https://www.youtube.com/watch?v=G_QhTdzWBJk"></o-embed>
```

**Via module import:**

```js
import "@social-embed/wc";
```

```html
<o-embed url="https://youtu.be/Bd8_vO5zrjo" allowfullscreen></o-embed>
```

## Supported Media Platforms

| Platform | Example URL |
| --- | --- |
| YouTube | `youtube.com/watch?v=ID`, `youtu.be/ID`, `youtube.com/shorts/ID` |
| Vimeo | `vimeo.com/ID`, `vimeo.com/ID/HASH` (unlisted), `vimeo.com/channels/name/ID` |
| Spotify | `open.spotify.com/track/ID`, `spotify:album:ID` |
| Loom | `loom.com/share/ID` |
| Wistia | `support.wistia.com/medias/ID`, `fast.wistia.net/embed/iframe/ID` |
| EdPuzzle | `edpuzzle.com/media/ID` |
| DailyMotion | `dailymotion.com/video/ID` |

## What It Is Not For

- **Social post embeds**: Twitter/X, Instagram, and TikTok are not supported.
- **oEmbed network fetching**: makes no HTTP requests to oEmbed endpoints and does not fetch metadata or thumbnails.
- **Untrusted URL boundary**: unknown syntactically valid URLs fall back to a plain `<iframe>`. Validate user-submitted URLs server-side with `getProviderFromUrl()` from `@social-embed/lib`.

## Common Use Cases

- **CMS and database content**: store one tag per embed instead of HTML blobs.
- **Rich text editors**: pair with Tiptap, ProseMirror, or CKEditor 5 (`mediaEmbed: { elementName: "o-embed" }`).
- **Markdown and MDX**: stays readable in source and upgrades in the browser.
- **Blogs, docs, and LMS pages**: embed instructional videos with one tag.

## Attributes

| Attribute | Default | Description |
| --- | --- | --- |
| `url` | (required) | The media URL to embed |
| `width` | `"560"` | Width of the embed |
| `height` | `"315"` | Height of the embed |
| `allowfullscreen` | `"true"` | Enable fullscreen button |
| `frameborder` | `"0"` | Iframe border width |
| `title` | (auto-generated) | Accessible iframe title. Defaults to provider name (for example, `"YouTube embed"`) or `"Embedded content"` for unknown providers. |

```html
<o-embed url="https://youtu.be/Bd8_vO5zrjo" width="640" height="360"></o-embed>
```

### CSS Custom Properties

Control dimensions and reserve space to avoid Cumulative Layout Shift (CLS):

```css
o-embed {
  display: block;
  --social-embed-iframe-width: 100%;
  --social-embed-iframe-height: 315px;
  min-height: 315px;
}
```

### Slot Content

Content placed inside `<o-embed>` renders via a `<slot>` for captions or non-JS fallbacks:

```html
<o-embed url="https://youtu.be/Bd8_vO5zrjo">
  <a href="https://youtu.be/Bd8_vO5zrjo">Watch on YouTube</a>
</o-embed>
```

### Generic Fallback

Any syntactically valid URL from an unsupported platform renders as a plain `<iframe>`. If you accept untrusted input, validate allowed providers first with `@social-embed/lib`.

## How It Compares

| Tool | Tradeoff vs `@social-embed/wc` |
| --- | --- |
| **Iframely / Embedly** | Hosted services that require an API key and network requests; `@social-embed/wc` runs locally with static pattern matching. |
| **react-player** | React-only component library; `<o-embed>` works in any framework or plain HTML. |
| **get-video-id** | Extracts IDs only (no rendering component); `@social-embed/lib` extracts IDs and builds embed URLs, and `@social-embed/wc` renders them. |
| **Per-provider editor nodes** | Require one extension per platform (for example, separate YouTube and Vimeo nodes); `<o-embed>` handles every supported provider with one tag. |

## Technical Details

- [**Lit**](https://lit.dev/): lightweight Web Component base class
- [**TypeScript**](https://www.typescriptlang.org/): type-safe source and declarations
- [**@social-embed/lib**](https://social-embed.org/lib/): zero-dependency URL parser (~2 kB gzipped)

Want only URL parsing, ID extraction, or embed URL conversion without the component? Use [`@social-embed/lib`](https://social-embed.org/lib/).

## License

MIT
