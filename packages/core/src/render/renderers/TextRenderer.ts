// render/renderers/TextRenderer.ts

import { TextMeasureCache } from "../utils";
import { BaseCellRenderer } from "./BaseCellRenderer";
import { RenderContext } from "./CellRenderer";

export class TextRenderer extends BaseCellRenderer {
  // 每个渲染器实例共享一个测量缓存
  private measureCache = new TextMeasureCache(2000);

  render(context: RenderContext) {
    const { ctx, value, rect, column, theme, cellStyle } = context;
    const { x, y, width, height } = rect;

    // 基础样式（背景 + 底边线）
    this.drawBase(ctx, context);

    // 文字
    const padding = theme.cellPaddingH;
    const text = String(value ?? "");

    ctx.fillStyle = cellStyle?.color || theme.cellTextColor;
    ctx.font = cellStyle?.fontSize
      ? `${cellStyle?.fontWeight || "normal"} ${cellStyle?.fontStyle || "normal"} ${cellStyle.fontSize} sans-serif`
      : theme.cellFont;
    ctx.textAlign = column.align || "left";

    // 垂直对齐
    const verticalAlign = column.verticalAlign || "middle";
    let textY: number;
    if (verticalAlign === "top") {
      ctx.textBaseline = "top";
      textY = y + 4;
    } else if (verticalAlign === "bottom") {
      ctx.textBaseline = "bottom";
      textY = y + height - 4;
    } else {
      ctx.textBaseline = "middle";
      textY = y + height / 2;
    }

    // 水平对齐
    let textX: number;
    if (column.align === "center") {
      textX = x + width / 2;
    } else if (column.align === "right") {
      textX = x + width - padding;
    } else {
      textX = x + padding;
    }

    // 用缓存版截断
    const maxTextW = width - padding * 2;
    const displayText = this.measureCache.getEllipsisText(ctx, text, maxTextW);
    ctx.fillText(displayText, textX, textY);
  }

  getTooltip({ value, rect, theme }: RenderContext): string | null {
    const text = String(value ?? "");
    // 快速预判
    if (text.length * 8 > rect.width - theme.cellPaddingH * 2) {
      return text;
    }
    return null;
  }

  getEditValue({ value }: RenderContext): string {
    return String(value ?? "");
  }
}
