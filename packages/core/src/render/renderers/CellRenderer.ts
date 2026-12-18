// render/renderers/CellRenderer.ts

import { CellStyle, Column, Rect } from "../../core/types";
import { TableTheme } from "../../theme/ThemeManager";

export interface RenderContext<T = any> {
  ctx: CanvasRenderingContext2D;
  value: any;
  rect: Rect; // 统一用 Rect 替代散落的 x/y/width/height
  isHovered: boolean;
  isSelected: boolean; // 行选中（驱动行高亮背景）
  isChecked: boolean; // checkbox 勾选态（独立于行选中）
  isFocused: boolean; // 新增：键盘焦点
  isEditing: boolean; // 新增：编辑中
  rowIndex: number;
  colIndex: number;
  column: Column<T>;
  row: T;
  theme: TableTheme; // 新增：主题对象
  cellStyle?: CellStyle; // 自定义样式
}

// 渲染器接口
export interface CellRenderer<T = any> {
  render(context: RenderContext<T>): void;

  // 可选：点击命中测试（例如复选框只在图标区域才响应）
  hitTest?(context: RenderContext<T>, x: number, y: number): boolean;

  // 可选：返回 tooltip 文本
  getTooltip?(context: RenderContext<T>): string | null;

  // 可选：获取编辑初始值
  getEditValue?(context: RenderContext<T>): string;
}
