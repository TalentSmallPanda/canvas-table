// render/renderers/BaseCellRenderer.ts

import { TableTheme } from "../../theme/ThemeManager";
import { CellRenderer, RenderContext } from "./CellRenderer";

/**
 * 单元格渲染器基类
 *
 * 职责：
 *   - 背景色（含斑马纹、hover、选中）
 *   - 底边线
 *
 * 子类只需实现 render() 绘制自己的内容
 * 注意：焦点框由 OverlayPainter 统一绘制，不在基类中处理
 */
export abstract class BaseCellRenderer<T = any> implements CellRenderer<T> {
  /**
   * 绘制单元格基础样式（背景 + 底边线）
   * 子类在 render() 开头调用
   */
  protected drawBase(ctx: CanvasRenderingContext2D, context: RenderContext<T>) {
    const { rect, rowIndex, isHovered, isSelected, theme, cellStyle } = context;
    const { x, y, width, height } = rect;

    // 背景（cellStyle 优先）
    ctx.fillStyle = cellStyle?.background || this.getBackgroundColor(rowIndex, isHovered, isSelected, theme);
    ctx.fillRect(x, y, width, height);

    // 底边线
    ctx.strokeStyle = theme.borderColor;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y + height - 0.5);
    ctx.lineTo(x + width, y + height - 0.5);
    ctx.stroke();
  }

  /**
   * 获取背景色（斑马纹 + hover + 选中）
   */
  protected getBackgroundColor(rowIndex: number, isHovered: boolean, isSelected: boolean, theme: TableTheme): string {
    if (isSelected) return theme.selectedBg;
    if (isHovered) return theme.hoverBg;
    return rowIndex % 2 === 0 ? theme.cellBg : theme.cellAltBg;
  }

  // 子类实现
  abstract render(context: RenderContext<T>): void;

  // 可选方法，默认实现
  hitTest?(context: RenderContext<T>, x: number, y: number): boolean;
  getTooltip?(context: RenderContext<T>): string | null;
  getEditValue?(context: RenderContext<T>): string;
}
