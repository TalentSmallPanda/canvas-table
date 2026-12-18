module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: {
    ecmaVersion: 2020,
    sourceType: "module",
    ecmaFeatures: {
      jsx: true,
    },
  },
  env: {
    browser: true,
    es2020: true,
    node: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:@typescript-eslint/recommended",
    "prettier",
  ],
  plugins: ["@typescript-eslint", "prettier"],
  rules: {
    "prettier/prettier": [
      "error",
      {},
      {
        usePrettierrc: true,
      },
    ],
    "@typescript-eslint/no-explicit-any": "off",
    "@typescript-eslint/unbound-method": 0,
    "@typescript-eslint/no-misused-promises": "off", // 关闭Promise误用检查
    "@typescript-eslint/no-unsafe-assignment": 0,
    "@typescript-eslint/no-unsafe-argument": 0,
    "@typescript-eslint/no-unsafe-return": 0,
  },
  ignorePatterns: [
    "node_modules/",
    "dist/",
    "build/",
    "public/",
    "*.min.js",
    "*.bundle.js",
    "*.css",
    "*.html",
    "vite.config.mts",
    ".eslintrc.cjs",
  ],
};
