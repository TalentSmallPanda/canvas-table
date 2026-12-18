// .vitepress/theme/index.ts
// VitePress 主题：注册 vitepress-demo-plugin 的 Demo 组件

import DefaultTheme from "vitepress/theme";
import { VitepressDemoBox } from "vitepress-demo-plugin/client";
import "vitepress-demo-plugin/style.css";
import "./custom.css";
import { EnhanceAppContext } from "vitepress";

export default {
  ...DefaultTheme,
  enhanceApp({ app }: EnhanceAppContext) {
    // 注册 Demo 预览组件（用于 <demo vue="..." /> / <demo react="..." />）
    app.component("VitepressDemoBox", VitepressDemoBox);
  },
};
