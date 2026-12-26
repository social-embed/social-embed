module.exports = {
  testEnvironment: "jsdom",
  transformIgnorePatterns: [
    "/node_modules/(?!(\\.pnpm/(@social-embed\\+|lit@|@lit\\+|lit-html@|lit-element@|@lit-labs\\+)|(@social-embed|lit|@lit|lit-html|lit-element|@lit-labs)/))",
  ],
};
