// render/renderers/TreeCellRenderer.ts

import { TextMeasureCache } from "../utils";
import { BaseCellRenderer } from "./BaseCellRenderer";
import { RenderContext } from "./CellRenderer";

interface TreeRendererConfig {
  indentSize: number;
  childrenKey: string;
  showLine: boolean;
  dashedLine: boolean;
}

/**
 * 树形单元格渲染器
 *
 * 连线规则：
 *   - __treeLines 中的每个层级 L：在 x + (L+1)*indentSize 处画贯穿竖线（│）
 *   - 当前节点的连接器竖线画在 x + indent 处（节点左侧），形成 ├ 或 └
 *   - 水平线从父级贯穿线连到节点竖线
 *
 * 关键：竖线在右侧（节点位置），水平线从左侧连入 → 形成正确的 ├ 形
 */
export class TreeCellRenderer<T extends Record<string, any>> extends BaseCellRenderer<T> {
  private config: TreeRendererConfig;
  private measureCache = new TextMeasureCache(2000);

  constructor(config: TreeRendererConfig) {
    super();
    this.config = config;
  }

  render(context: RenderContext<T>) {
    const { ctx, value, rect, row, theme } = context;
    const { x, y, width, height } = rect;

    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const level: number = (row as any).__treeLevel ?? 0;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const hasChildren: boolean = (row as any).__hasChildren ?? false;
    // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
    const expanded: boolean = (row as any).__expanded ?? false;
    const indent = level * this.config.indentSize;

    // 基础样式（背景 + 底边线）
    this.drawBase(ctx, context);

    // ======== 树形连接线 ========
    if (this.config.showLine && level > 0) {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      const treeLines: number[] = (row as any).__treeLines ?? [];
      const midY = y + height / 2;
      // 节点竖线位置（连接器右侧）
      const nodeIndent = x + indent + 12;
      // 父级贯穿竖线位置（连接器左侧）
      const parentLineX = x + (level - 1) * this.config.indentSize + 12;
      // 当前节点是否是父节点的最后一个子节点
      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      const isLast = (row as any).__isLastChild ?? false;

      ctx.strokeStyle = "#d9d9d9";
      ctx.lineWidth = 1;
      if (this.config.dashedLine) {
        ctx.setLineDash([4, 4]);
      }

      // 1. 画祖先层级的贯穿竖线（│）
      //    这些层级的祖先还有后续兄弟，竖线贯穿整行；若为当前节点的父级且当前节点为最后一个子节点，则在此处截止 (└)
      for (const L of treeLines) {
        const lineX = x + L * this.config.indentSize + 12;
        const isParentLineAndLast = L === level - 1 && isLast;

        ctx.beginPath();
        ctx.moveTo(lineX, y);
        if (isParentLineAndLast) {
          ctx.lineTo(lineX, midY);
        } else {
          ctx.lineTo(lineX, y + height);
        }
        ctx.stroke();
      }

      // 2. 画当前节点的连接器竖线（如果有子节点且已展开，向后下延伸连接子节点）
      if (hasChildren && expanded) {
        ctx.beginPath();
        ctx.moveTo(nodeIndent, midY);
        ctx.lineTo(nodeIndent, y + height);
        ctx.stroke();
      }

      // 3. 水平线：从父级贯穿线位置连到当前节点连接器起点 (叶子节点提前 6px 截止)
      const endX = hasChildren ? nodeIndent - 7 : nodeIndent - 6;
      ctx.beginPath();
      ctx.moveTo(parentLineX, midY);
      ctx.lineTo(endX, midY);
      ctx.stroke();

      // 重置为实线，避免影响后续单元格绘制
      if (this.config.dashedLine) {
        ctx.setLineDash([]);
      }
    }

    // ======== 展开/折叠图标 ========
    const iconX = x + indent + 12;
    const iconY = y + height / 2;

    if (hasChildren) {
      ctx.fillStyle = "#666";
      ctx.beginPath();
      if (expanded) {
        // ▼
        ctx.moveTo(iconX - 5, iconY - 3);
        ctx.lineTo(iconX + 5, iconY - 3);
        ctx.lineTo(iconX, iconY + 4);
      } else {
        // ▶
        ctx.moveTo(iconX - 3, iconY - 5);
        ctx.lineTo(iconX + 4, iconY);
        ctx.lineTo(iconX - 3, iconY + 5);
      }
      ctx.fill();
    }

    // ======== 文字 ========
    const textX = x + indent + (hasChildren ? 26 : 12);
    const maxTextWidth = width - indent - (hasChildren ? 38 : 24);

    ctx.fillStyle = theme.cellTextColor;
    ctx.font = theme.cellFont;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const text = String(value ?? "");
    const displayText = this.measureCache.getEllipsisText(ctx, text, maxTextWidth);
    ctx.fillText(displayText, textX, y + height / 2);
  }
}
