import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { OEmbedElement } from "./dist/OEmbedElement.js";

/**
 * Attributes accepted by `<o-embed>` in React JSX.
 */
export interface OEmbedJSXAttributes {
  /** Interaction guard mode (`"click"` locks iframe pointers until clicked). */
  activation?: "click" | "immediate";
  /** Whether the rendered `<iframe>` allows fullscreen playback. */
  allowfullscreen?: string | boolean;
  /** Value forwarded to the rendered `<iframe>` `frameborder` attribute. */
  frameborder?: string;
  /** Explicit iframe height (number string or CSS length). */
  height?: string;
  /** Supported media URL (or generic `http(s)` URL) to embed. */
  url?: string;
  /** Explicit iframe width (number string or CSS length). */
  width?: string;
}

declare module "react" {
  namespace JSX {
    interface IntrinsicElements {
      "o-embed": DetailedHTMLProps<
        HTMLAttributes<OEmbedElement> & OEmbedJSXAttributes,
        OEmbedElement
      >;
    }
  }
}
