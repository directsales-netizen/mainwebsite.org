import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Cloudflare/OpenNext build output (npm run preview / deploy) — generated, never linted.
    ".open-next/**",
    ".wrangler/**",
    // Python service isolated under services/gv-shipping
    "services/gv-shipping/**",
  ]),
]);

export default eslintConfig;
