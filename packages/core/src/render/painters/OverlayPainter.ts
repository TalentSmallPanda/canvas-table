// render/painters/OverlayPainter.ts

import { Column, ScrollState, TableState } from "../../core/types";
import { ColumnLayout } from "../Viewport";
import { PainterContext } from "./PainterContext";

// ============================================================
// OverlayPainter —— 覆盖层画笔
//
// 职责：
//   - 焦点框（键盘导航）
//   - 编辑态边框提示
//   - 固定列阴影
//   - 拖拽浮层 + 指示线
//   - 合计行
// ============================================================

export class OverlayPainter<T extends Record<string, any>> {
  private pc: PainterContext<T>;

  constructor(pc: PainterContext<T>) {
    this.pc = pc;
  }

  /** 更新上下文（主题变化时调用） */
  updateContext(pc: PainterContext<T>) {
    this.pc = pc;
  }

  // ============================================================
  // 主入口
  // ============================================================

  draw(ctx: CanvasRenderingContext2D, state: TableState<T>, layout: ColumnLayout) {
    const { scroll } = state;

    // ---- 1. 焦点框 ----
    this.drawFocusRing(ctx, state, layout, scroll);

    // ---- 2. 拖拽浮层 ----
    this.drawDragOverlay(ctx, state, layout, scroll);

    // ---- 3. 合计行 ----
    this.drawSummaryRow(ctx, state, layout, scroll);

    // ---- 4. 固定列阴影（最后画，覆盖在合计行之上，保证合计行区域也有阴影）----
    this.drawFixedColumnShadows(ctx, layout, scroll);
  }

  // ============================================================
  // 焦点框（虚线框）
  // ============================================================

  private drawFocusRing(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    scroll: ScrollState
  ) {
    const { focusedCell, columns } = state;
    if (!focusedCell) return;

    const rect = this.pc.getCellScreenRect(focusedCell.rowIndex, focusedCell.colIndex, columns, layout, scroll);
    if (!rect) return;

    // 不绘制在表头区域
    if (rect.y + rect.height <= this.pc.totalHeaderHeight) return;

    const { theme } = this.pc;
    ctx.strokeStyle = theme.focusColor;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 2]);
    ctx.strokeRect(rect.x + 1, rect.y + 1, rect.width - 2, rect.height - 2);
    ctx.setLineDash([]);
  }

  // ============================================================
  // 固定列阴影
  // ============================================================

  private drawFixedColumnShadows(ctx: CanvasRenderingContext2D, layout: ColumnLayout, scroll: ScrollState) {
    const tableWidth = Math.min(scroll.clientWidth, layout.totalWidth);

    // 左固定列右侧阴影（只在有滚动偏移且内容超出容器时显示）
    if (scroll.scrollLeft > 0 && layout.leftFixedWidth > 0 && layout.totalWidth > scroll.clientWidth) {
      this.drawShadow(ctx, layout.leftFixedWidth, "right", scroll.clientHeight);
    }

    // 右固定列左侧阴影
    const maxScrollLeft = layout.totalWidth - scroll.clientWidth - 1;
    if (layout.rightFixedWidth > 0 && scroll.scrollLeft < maxScrollLeft && layout.totalWidth > scroll.clientWidth) {
      const rightStart = tableWidth - layout.rightFixedWidth;
      this.drawShadow(ctx, rightStart, "left", scroll.clientHeight);
    }
  }

  /**
   * 绘制阴影渐变
   */
  private drawShadow(ctx: CanvasRenderingContext2D, x: number, direction: "left" | "right", height: number) {
    const shadowWidth = 10;
    let gradientStart: number;
    let gradientEnd: number;

    if (direction === "right") {
      // 阴影从固定列右边缘向右扩散
      gradientStart = x;
      gradientEnd = x + shadowWidth;
    } else {
      // 阴影从固定列左边缘向左扩散
      gradientStart = x;
      gradientEnd = x - shadowWidth;
    }

    const gradient = ctx.createLinearGradient(gradientStart, 0, gradientEnd, 0);
    gradient.addColorStop(0, "rgba(0, 0, 0, 0.15)");
    gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = gradient;

    if (direction === "right") {
      ctx.fillRect(x, 0, shadowWidth, height);
    } else {
      ctx.fillRect(x - shadowWidth, 0, shadowWidth, height);
    }
  }

  // ============================================================
  // 列拖拽浮层
  // ============================================================

  private drawDragOverlay(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    scroll: ScrollState
  ) {
    const { dragging, columns } = state;
    if (!dragging) return;

    const { sourceIndex, currentX, targetIndex, count = 1, dragTitle } = dragging;
    const draggingCols = columns.slice(sourceIndex, sourceIndex + (count || 1));
    if (draggingCols.length === 0) return;

    const totalDragWidth = draggingCols.reduce((s, c) => s + (c.width || 0), 0);
    const { theme } = this.pc;
    const headerH = this.pc.totalHeaderHeight;

    // ---- 1. 目标位置指示线（蓝色垂直线）----
    const lineX = this.pc.getColumnScreenX(targetIndex, layout, scroll, targetIndex > sourceIndex);
    if (lineX !== null) {
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = theme.dragActiveColor;
      ctx.lineWidth = 2;
      ctx.moveTo(lineX, 0);
      ctx.lineTo(lineX, scroll.clientHeight);
      ctx.stroke();

      // 顶部三角指示器
      ctx.fillStyle = theme.dragActiveColor;
      ctx.beginPath();
      ctx.moveTo(lineX - 5, 0);
      ctx.lineTo(lineX + 5, 0);
      ctx.lineTo(lineX, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // ---- 2. 浮动列头（半透明跟随鼠标）----
    ctx.save();
    ctx.globalAlpha = 0.7;
    ctx.shadowBlur = 8;
    ctx.shadowColor = "rgba(0, 0, 0, 0.3)";
    ctx.shadowOffsetX = 2;
    ctx.shadowOffsetY = 2;

    const floatX = currentX - totalDragWidth / 2;

    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(floatX, 0, totalDragWidth, headerH);
    ctx.strokeStyle = theme.primaryColor;
    ctx.lineWidth = 1;
    ctx.strokeRect(floatX, 0, totalDragWidth, headerH);

    // 浮动列头文字
    ctx.fillStyle = theme.headerTextColor;
    ctx.font = theme.headerFont;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const label = dragTitle || draggingCols[0].title;
    const displayText = this.pc.getEllipsisText(ctx, label, totalDragWidth - 20);
    ctx.fillText(displayText, floatX + theme.cellPaddingH, headerH / 2);

    ctx.restore();
  }

  // ============================================================
  // 合计行
  // ============================================================

  private drawSummaryRow(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    scroll: ScrollState
  ) {
    const { columns } = state;
    // 有效合计行：受控 summaryRow 优先，否则用引擎自动聚合的 computedSummaryRow
    // （必须走 PainterContext 的 getter，直接解构 state.summaryRow 会漏掉自动聚合结果）
    const summaryRow = this.pc.summaryRow;
    if (!summaryRow) return;

    const { theme } = this.pc;
    const rowHeight = theme.rowHeight;
    const tableWidth = Math.min(scroll.clientWidth, layout.totalWidth);

    // 计算合计行 Y 坐标：固定在底部
    const summaryRowHeight = rowHeight;
    const y = scroll.clientHeight - summaryRowHeight;

    // 绘制背景
    ctx.save();
    ctx.fillStyle = theme.summaryRowBg || theme.headerBg;
    ctx.fillRect(0, y, tableWidth, summaryRowHeight);

    // 绘制边框
    ctx.strokeStyle = theme.borderColor;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    // 顶部边框（向上偏移 0.5 像素）
    ctx.moveTo(0, y - 0.5);
    ctx.lineTo(tableWidth, y - 0.5);
    // 右侧边框（向左偏移 0.5 像素）
    ctx.moveTo(tableWidth - 0.5, y);
    ctx.lineTo(tableWidth - 0.5, y + summaryRowHeight);
    ctx.stroke();

    // 绘制单元格内容和边框
    ctx.font = theme.summaryRowFont || theme.cellFont;
    ctx.fillStyle = theme.summaryRowTextColor || theme.cellTextColor;
    ctx.textBaseline = "middle";

    // 三段式绘制：滚动列 → 左固定列 → 右固定列（与 BodyPainter.drawBodyCells 顺序一致）。
    // 固定列必须后画覆盖在滚动列之上，否则水平滚动时滚动列内容会覆盖先画的固定列（重叠 bug）。
    const drawSummaryCell = (col: Column<T>, colIndex: number, x: number) => {
      // 先画不透明背景：固定列后画时用背景盖住滚动列溢出的内容（等效 z-index 层级）
      ctx.fillStyle = theme.summaryRowBg || theme.headerBg;
      ctx.fillRect(x, y, col.width, summaryRowHeight);

      // 绘制单元格边框（右边框 + 底边框）
      ctx.lineWidth = 0.5;
      ctx.beginPath();
      // 右边框（列竖线）
      ctx.strokeStyle = theme.columnBorderColor || theme.borderColor;
      ctx.moveTo(x + col.width - 0.5, y);
      ctx.lineTo(x + col.width - 0.5, y + summaryRowHeight);
      ctx.stroke();
      // 底边框（行边框）
      ctx.beginPath();
      ctx.strokeStyle = theme.borderColor;
      ctx.moveTo(x, y + summaryRowHeight - 0.5);
      ctx.lineTo(x + col.width, y + summaryRowHeight - 0.5);
      ctx.stroke();

      const value = summaryRow[col.key as string];
      if (value === undefined || value === null) return;

      // 恢复文字颜色（上面画背景时改写了 fillStyle）
      ctx.fillStyle = theme.summaryRowTextColor || theme.cellTextColor;

      // 格式化显示文本
      const displayValue = col.valueFormatter
        ? col.valueFormatter(value, summaryRow as any, -1, colIndex)
        : String(value);

      const ellipsisText = this.pc.getEllipsisText(ctx, displayValue, col.width - 20);

      // 绘制文本
      const align = col.align || "left";
      let textX = x + theme.cellPaddingH;
      if (align === "center") {
        textX = x + col.width / 2;
        ctx.textAlign = "center";
      } else if (align === "right") {
        textX = x + col.width - theme.cellPaddingH;
        ctx.textAlign = "right";
      } else {
        ctx.textAlign = "left";
      }

      ctx.fillText(ellipsisText, textX, y + summaryRowHeight / 2);
    };

    // ---- 1. 滚动列（先画，会被固定列覆盖）----
    for (const item of layout.scrollable) {
      const col = item.col;
      const colIndex = columns.indexOf(col);
      if (colIndex === -1) continue;

      const x = layout.leftFixedWidth + item.x - scroll.scrollLeft;
      if (x + col.width <= layout.leftFixedWidth) continue;
      if (x >= tableWidth - layout.rightFixedWidth) continue;

      drawSummaryCell(col, colIndex, x);
    }

    // ---- 2. 左固定列（覆盖在滚动列之上）----
    for (const item of layout.leftFixed) {
      const colIndex = columns.indexOf(item.col);
      if (colIndex === -1) continue;
      drawSummaryCell(item.col, colIndex, item.x);
    }

    // ---- 3. 右固定列 ----
    for (const item of layout.rightFixed) {
      const colIndex = columns.indexOf(item.col);
      if (colIndex === -1) continue;
      drawSummaryCell(item.col, colIndex, item.x);
    }

    ctx.restore();
  }
}
