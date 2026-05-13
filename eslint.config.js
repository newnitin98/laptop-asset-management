import nextConfig from "eslint-config-next";

export default [
  ...nextConfig,
  {
    rules: {
      // The react-hooks/set-state-in-effect rule incorrectly flags the standard
      // `void asyncFn()` data-fetch-on-mount pattern used across this project.
      // The setState calls happen asynchronously, not synchronously in the effect body.
      "react-hooks/set-state-in-effect": "off",
    },
  },
];
