import { describe, expect, it } from "vitest";
import { getPresetById } from "./presets";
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
  it("does not inject light-DOM iframe dimension overrides that mask defaultDimensions", () => {
    const srcdoc = generateSrcdoc(SAMPLE_HTML, "/wc.js", false);

    expect(srcdoc).not.toContain("--social-embed-iframe-width");
    expect(srcdoc).not.toContain("--social-embed-iframe-height");
    expect(srcdoc).not.toContain("container-type:inline-size");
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

  it("substitutes {{WC_URL}} inside custom-provider preset module imports", () => {
    for (const id of ["custom-provider", "customize-youtube"]) {
      const preset = getPresetById(id);
      expect(preset).toBeDefined();
      const srcdoc = generateSrcdoc(
        preset?.code ?? "",
        "https://cdn.example/OEmbedElement.standalone.js",
        false,
      );
      expect(srcdoc).toContain(
        'from "https://cdn.example/OEmbedElement.standalone.js"',
      );
      expect(srcdoc).not.toContain("{{WC_URL}}");
    }
  });
});
