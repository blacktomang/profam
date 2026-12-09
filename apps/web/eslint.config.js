import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      ".output/**",
      ".nitro/**",
      "**/routeTree.gen.ts",
      "**/test-results/**",
    ],
  },
  eslint.configs.recommended,
  tseslint.configs.recommended,
);
