import type { DetailedHTMLProps, HTMLAttributes } from "react";
import type { OEmbedElement } from "./dist/OEmbedElement.js";

/**
 * Attributes accepted by `<o-embed>` in React JSX.
 */
export interface OEmbedJSXAttributes {
  activation?: "click" | "immediate";
  allowfullscreen?: string | boolean;
  frameborder?: string;
  height?: string;
  url?: string;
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
