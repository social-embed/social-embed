import { defineConfig } from "vite";

export default defineConfig(({ mode }) => {
  if (mode === "standalone") {
    return {
      build: {
        emptyOutDir: false,
        lib: {
          entry: "src/OEmbedElement.ts",
          fileName: () => "OEmbedElement.standalone.js",
          formats: ["es"],
        },
        manifest: false,
        rolldownOptions: {
          external: [],
          output: {
            minify: true,
          },
        },
      },
    };
  }

  return {
    build: {
      emptyOutDir: true,
      lib: {
        entry: "src/OEmbedElement.ts",
        fileName: () => "OEmbedElement.js",
        formats: ["es"],
      },
      manifest: false,
      minify: false,
      rolldownOptions: {
        external: [/^lit(\/|$)/, /^@social-embed\/lib(\/|$)/],
      },
    },
  };
});
