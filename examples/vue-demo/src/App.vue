<!--
  App.vue - 主应用：标签页切换各 Demo
-->
<script setup lang="ts">
import { ref } from "vue";
import { Tabs, Tag } from "ant-design-vue";
import {
  BasicDemo,
  CustomHeaderDemo,
  CustomRendererDemo,
  DesignPatternsDemo,
  DynamicDataDemo,
  EditableDemo,
  FilterDemo,
  GroupHeaderDemo,
  MergeCellDemo,
  PerformanceDemo,
  SummaryRowDemo,
  ThemeDemo,
  TreeDemo,
} from "./comp";

const activeKey = ref("tree");

const demos = [
  { key: "basic", label: "📋 基础表格", component: BasicDemo },
  { key: "custom-renderer", label: "🎨 自定义渲染器", component: CustomRendererDemo },
  { key: "custom-header", label: "🔘 自定义表头", component: CustomHeaderDemo },
  { key: "editable", label: "✏️ 可编辑", component: EditableDemo },
  { key: "group-header", label: "📊 多级表头", component: GroupHeaderDemo },
  { key: "merge", label: "🔗 单元格合并", component: MergeCellDemo },
  { key: "tree", label: "🌳 树形表格", component: TreeDemo },
  { key: "theme", label: "🎨 主题切换", component: ThemeDemo },
  { key: "performance", label: "⚡ 性能压测", component: PerformanceDemo },
  { key: "dynamic", label: "🔄 动态数据", component: DynamicDataDemo },
  { key: "summary", label: "📊 合计行", component: SummaryRowDemo },
  { key: "filter", label: "🔍 筛选功能", component: FilterDemo },
  { key: "design-patterns", label: "🎨 设计模式互动教学", component: DesignPatternsDemo },
];
</script>

<template>
  <div style="width: 100%; height: 100%; padding: 6px; display: flex; flex-direction: column">
    <h2>CanvasTable Demo</h2>
    <Tag color="blue">基于 Canvas 的高性能表格组件 — 插件化架构 / 虚拟滚动 / 分层渲染</Tag>

    <Tabs v-model:active-key="activeKey" style="flex: 1; height: 0" type="card" size="small">
      <Tabs.TabPane v-for="demo in demos" :key="demo.key" :tab="demo.label">
        <component :is="demo.component" />
      </Tabs.TabPane>
    </Tabs>

    <!-- 底部说明 -->
    <div style="margin-top: 10px; color: #999; line-height: 1.8">
      <div><strong>架构说明：</strong></div>
      <div>• <strong>EventBus</strong> — 全局事件总线，模块间解耦通信</div>
      <div>• <strong>StateStore</strong> — 集中状态管理，支持批量更新</div>
      <div>• <strong>RenderEngine</strong> — 三层 Canvas 分层渲染（背景层 / 内容层 / 覆盖层）</div>
      <div>• <strong>Viewport</strong> — 行列双向虚拟化计算</div>
      <div>• <strong>PluginManager</strong> — 可插拔功能模块（排序 / 选择 / 编辑 / 拖拽 / 键盘导航 / 树形展开）</div>
      <div>• <strong>RendererRegistry</strong> — 可注册自定义单元格渲染器</div>
      <div>• <strong>ThemeManager</strong> — 运行时主题切换</div>
    </div>
  </div>
</template>
