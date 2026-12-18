module.exports = {
  extends: [
    "../../.eslintrc.cjs",
    "plugin:vue/vue3-recommended",
    "plugin:@typescript-eslint/recommended-requiring-type-checking",
  ],
  parser: "vue-eslint-parser",
  parserOptions: {
    parser: "@typescript-eslint/parser",
    project: "./tsconfig.json",
    tsconfigRootDir: __dirname,
    extraFileExtensions: [".vue"],
  },
  plugins: ["@typescript-eslint", "vue"],
  rules: {
    // 覆盖 recommended-requiring-type-checking 中重新启用的规则
    "@typescript-eslint/no-explicit-any": "off",
    "@typescript-eslint/no-unsafe-assignment": 0,
    "@typescript-eslint/no-unsafe-argument": 0,
    "@typescript-eslint/no-unsafe-return": 0,
    "@typescript-eslint/no-unsafe-member-access": 0,
    "@typescript-eslint/no-unsafe-call": 0,
    "@typescript-eslint/unbound-method": 0,
    "@typescript-eslint/no-misused-promises": "off",
    "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
    // Vue 规则
    "vue/multi-word-component-names": "off", // CanvasTable/FilterRow 等单文件组件名
    "vue/max-attributes-per-line": "off",
    "vue/singleline-html-element-content-newline": "off",
    "vue/html-self-closing": "off",
    "vue/require-default-prop": "off", // 可选 props（theme/mergedCells 等）允许无默认值
  },
};
