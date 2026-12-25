// canvas-table-core 统一导出入口
// 框架无关的核心引擎，零 React/Vue 依赖

// ============ 核心 ============
export { TableCore } from "./core/TableCore";
export type { TableCoreConfig, TableCoreUpdate } from "./core/TableCore";
export { StateStore } from "./core/StateStore";
export { EventBus } from "./core/EventBus";
export { ColumnGroupResolver } from "./core/ColumnGroupResolver";
export { MergeCellManager } from "./core/MergeCellManager";
export type {
  Column,
  ColumnGroup,
  ColumnNode,
  HeaderCell,
  CellPosition,
  CellStyle,
  Rect,
  MergeCell,
  ScrollState,
  TableState,
  TableAction,
  FilterCellProps,
  HeaderCellProps,
  HeaderHitArea,
} from "./core/types";
export { isColumnGroup } from "./core/types";

// ============ 渲染 ============
export { RenderEngine } from "./render/RenderEngine";
export { LayoutHelper } from "./render/LayoutHelper";
export { Viewport } from "./render/Viewport";
export { LayerManager } from "./render/LayerManager";
export { DirtyManager } from "./render/DirtyManager";
export * from "./render/painters";
export * from "./render/renderers";

// ============ 交互 ============
export { MouseHandler } from "./interaction/MouseHandler";
export { HitTest } from "./interaction/HitTest";

// ============ 插件 ============
export type { Plugin } from "./plugins/Plugin";
export { PluginManager } from "./plugins/PluginManager";
export { SortPlugin } from "./plugins/SortPlugin";
export { SelectionPlugin } from "./plugins/SelectionPlugin";
export type { SelectionMode, SelectionPluginOptions } from "./plugins/SelectionPlugin";
export { CheckboxPlugin } from "./plugins/CheckboxPlugin";
export type { CheckboxPluginOptions } from "./plugins/CheckboxPlugin";
export { getCheckboxMode, getCheckedKey, isCheckboxColumn } from "./plugins/checkbox";
export type { CheckboxMode } from "./plugins/checkbox";
export type { SpaceAction, KeyboardPluginOptions } from "./plugins/KeyboardPlugin";
export { KeyboardPlugin } from "./plugins/KeyboardPlugin";
export { EditPlugin } from "./plugins/EditPlugin";
export { ColumnResizePlugin } from "./plugins/ColumnResizePlugin";
export { ColumnDragPlugin } from "./plugins/ColumnDragPlugin";
export { TreePlugin } from "./plugins/TreePlugin";
export type { TreeConfig } from "./plugins/TreePlugin";
export { ClipboardPlugin } from "./plugins/ClipboardPlugin";
export type { ClipboardConfig } from "./plugins/ClipboardPlugin";
export type { PluginContext } from "./plugins/Plugin";

// ============ DOM 装配 ============
export { TableDOM } from "./dom/TableDOM";
export type { CellEditorHost, EditorRect, TableDOMOptions } from "./dom/TableDOM";

// ============ 主题 ============
export { defaultTheme } from "./theme/defaultTheme";
export type { TableTheme } from "./theme/ThemeManager";
