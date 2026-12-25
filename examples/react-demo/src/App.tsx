// App.tsx

import { Tabs, Tag } from "antd";
import { useState } from "react";
import {
  AntdFilterDemo,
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

// ============================================================
// 主应用：标签页切换各 Demo
// ============================================================

const demos = [
  { key: "basic", label: "📋 基础表格", children: <BasicDemo /> },
  { key: "custom-renderer", label: "🎨 自定义渲染器", children: <CustomRendererDemo /> },
  { key: "custom-header", label: "🔘 自定义表头", children: <CustomHeaderDemo /> },
  { key: "editable", label: "✏️ 可编辑", children: <EditableDemo /> },
  { key: "group-header", label: "📊 多级表头", children: <GroupHeaderDemo /> },
  { key: "merge", label: "🔗 单元格合并", children: <MergeCellDemo /> },
  { key: "tree", label: "🌳 树形表格", children: <TreeDemo /> },
  { key: "theme", label: "🎨 主题切换", children: <ThemeDemo /> },
  { key: "performance", label: "⚡ 性能压测", children: <PerformanceDemo /> },
  { key: "dynamic", label: "🔄 动态数据", children: <DynamicDataDemo /> },
  { key: "summary", label: "📊 合计行", children: <SummaryRowDemo /> },
  { key: "filter", label: "🔍 筛选功能", children: <FilterDemo /> },
  { key: "antd-filter", label: "🎛️ antd 筛选", children: <AntdFilterDemo /> },
  { key: "design-patterns", label: "🎨 设计模式互动教学", children: <DesignPatternsDemo /> },
];

export default function App() {
  const [activeKey, setActiveKey] = useState("tree");

  return (
    <div style={{ width: "100%", height: "100%", padding: "6px", display: "flex", flexDirection: "column" }}>
      <h2>CanvasTable Demo</h2>
      <Tag color={"blue"}>基于 Canvas 的高性能表格组件 — 插件化架构 / 虚拟滚动 / 分层渲染</Tag>

      <Tabs
        style={{ flex: 1, height: 0 }}
        activeKey={activeKey}
        onChange={setActiveKey}
        items={demos}
        type="card"
        size="small"
      />

      {/* 底部说明 */}
      <div
        style={{
          marginTop: 10,
          color: "#999",
          lineHeight: 1.8,
        }}
      >
        <div>
          <strong>架构说明：</strong>
        </div>
        <div>
          • <strong>EventBus</strong> — 全局事件总线，模块间解耦通信
        </div>
        <div>
          • <strong>StateStore</strong> — 集中状态管理，支持批量更新
        </div>
        <div>
          • <strong>RenderEngine</strong> — 三层 Canvas 分层渲染（背景层 / 内容层 / 覆盖层）
        </div>
        <div>
          • <strong>Viewport</strong> — 行列双向虚拟化计算
        </div>
        <div>
          • <strong>PluginManager</strong> — 可插拔功能模块（排序 / 选择 / 编辑 / 拖拽 / 键盘导航 / 树形展开）
        </div>
        <div>
          • <strong>RendererRegistry</strong> — 可注册自定义单元格渲染器
        </div>
        <div>
          • <strong>ThemeManager</strong> — 运行时主题切换
        </div>
      </div>
    </div>
  );
}
