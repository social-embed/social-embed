import { describe, expect, it } from "vitest";
import { generateSrcdoc } from "./PreviewPane";

const SAMPLE_HTML = `<!DOCTYPE html>
<html>
<head>
  <script type="module" src="{{WC_URL}}"></script>
</head>
<body>
  <o-embed url="https://www.youtube.com/watch?v=EJxwWpaGoJs"></o-embed>
</body>
</html>`;

describe("generateSrcdoc", () => {
  it("uses container-inline-size cqi units for responsive 16:9 height", () => {
    const srcdoc = generateSrcdoc(SAMPLE_HTML, "/wc.js", false);

    expect(srcdoc).toContain("container-type:inline-size");
    expect(srcdoc).toContain("--social-embed-iframe-width:min(100cqi,560px)");
    expect(srcdoc).toContain(
      "--social-embed-iframe-height:calc(min(100cqi,560px)*9/16)",
    );

    const heightDecl = srcdoc.match(/--social-embed-iframe-height:([^;}]+)/);
    expect(heightDecl?.[1]).toBeDefined();
    expect(heightDecl?.[1]).not.toContain("%");
  });

  it("excludes explicit dimensions, Spotify, and YouTube Shorts", () => {
    const srcdoc = generateSrcdoc(SAMPLE_HTML, "/wc.js", false);

    expect(srcdoc).toContain(
      ':where(o-embed:not([width]):not([height]):not([url*="spotify" i]):not([url*="youtube.com/shorts/" i]))',
    );
  });

  it("replaces {{WC_URL}} and injects light/dark theme surface styles", () => {
    const light = generateSrcdoc(
      SAMPLE_HTML,
      "https://cdn.example/wc.js",
      false,
    );
    const dark = generateSrcdoc(SAMPLE_HTML, "https://cdn.example/wc.js", true);

    expect(light).toContain('src="https://cdn.example/wc.js"');
    expect(light).not.toContain("{{WC_URL}}");
    expect(light).toContain(
      "color-scheme:light;background:#ffffff;color:#0f172a;",
    );

    expect(dark).toContain('src="https://cdn.example/wc.js"');
    expect(dark).toContain(
      "color-scheme:dark;background:#0f172a;color:#f1f5f9;",
    );
  });
});
