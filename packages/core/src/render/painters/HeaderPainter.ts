// render/painters/HeaderPainter.ts

import { Column, HeaderCell, TableState } from "../../core/types";
import { ColumnLayout } from "../Viewport";
import { PainterContext } from "./PainterContext";

// ============================================================
// HeaderPainter —— 表头画笔
//
// 职责：
//   - 表头背景 + 底部分隔线
//   - 多级表头渲染（分组节点、固定列）
//   - 单级表头渲染（快速路径）
//   - 排序图标
//   - 列竖线
// ============================================================

export class HeaderPainter<T extends Record<string, any>> {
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
    // 先绘制表头整体背景 + 底部分隔线
    this.drawHeaderBackground(ctx, state, layout);

    // 统一走多级表头渲染路径（单级表头即 maxDepth=1 的多级表头，每个 HeaderCell 都是叶子列）
    const headerCells = this.pc.getHeaderCells();
    this.drawMultiLevelHeader(ctx, state, layout, headerCells);
  }

  // ============================================================
  // 表头背景 + 底部分隔线
  // ============================================================

  private drawHeaderBackground(ctx: CanvasRenderingContext2D, state: TableState<T>, layout: ColumnLayout) {
    const { scroll } = state;
    const { theme } = this.pc;
    const headerH = this.pc.totalHeaderHeight;
    const tableWidth = Math.min(scroll.clientWidth, layout.totalWidth);

    // 表头底部分隔线（背景由每个格子的 fillRect 绘制，这里只画分隔线）
    ctx.strokeStyle = theme.headerBorderColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, headerH - 0.5);
    ctx.lineTo(tableWidth, headerH - 0.5);
    ctx.stroke();
  }

  // ============================================================
  // 多级表头渲染
  // ============================================================

  private drawMultiLevelHeader(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    headerCells: HeaderCell<T>[]
  ) {
    const { scroll } = state;

    let firstRightLogicX = -1;
    for (const cell of headerCells) {
      if (cell.isLeaf && cell.column?.fixed === "right") {
        firstRightLogicX = cell.x;
        break;
      }
    }

    // 先绘制滚动区域的表头（可能被固定列遮挡）
    for (const cell of headerCells) {
      // 判断是否在左固定区域
      if (cell.x + cell.width <= layout.leftFixedWidth) continue; // 左固定的稍后绘制

      // 跳过右固定列（右固定的稍后单独绘制，避免重复）
      const isRightFixed =
        (cell.isLeaf && cell.column?.fixed === "right") || (!cell.isLeaf && this.isAllChildrenFixed(cell, "right"));
      if (isRightFixed) continue;

      const screenX = cell.x - scroll.scrollLeft;

      // 裁剪判断
      if (screenX + cell.width <= layout.leftFixedWidth) continue;
      if (firstRightLogicX >= 0 && cell.x >= firstRightLogicX) continue;

      this.paintHeaderCell(ctx, cell, screenX, cell.y, cell.width, cell.height, state);
    }

    // 再绘制左固定列的表头（覆盖在上面）
    for (const cell of headerCells) {
      if (cell.x + cell.width <= layout.leftFixedWidth) {
        this.paintHeaderCell(ctx, cell, cell.x, cell.y, cell.width, cell.height, state);
      }
    }

    // 右固定列的表头
    if (layout.rightFixedWidth > 0 && firstRightLogicX >= 0) {
      const rightOrigin = layout.rightFixed[0].x;
      const offset = rightOrigin - firstRightLogicX;

      for (const cell of headerCells) {
        const isRightFixed =
          (cell.isLeaf && cell.column?.fixed === "right") || (!cell.isLeaf && this.isAllChildrenFixed(cell, "right"));

        if (isRightFixed) {
          this.paintHeaderCell(ctx, cell, cell.x + offset, cell.y, cell.width, cell.height, state);
        }
      }
    }
  }

  // ============================================================
  // 辅助方法：判断子节点是否全部固定
  // ============================================================

  private isAllChildrenFixed(cell: HeaderCell<T>, fixedType: "left" | "right"): boolean {
    if (cell.isLeaf) return cell.column?.fixed === fixedType;
    return false;
  }

  // ============================================================
  // 绘制表头单元格（多级/单级统一路径）
  // ============================================================

  private paintHeaderCell(
    ctx: CanvasRenderingContext2D,
    cell: HeaderCell<T>,
    x: number,
    y: number,
    width: number,
    height: number,
    state: TableState<T>
  ) {
    const { theme } = this.pc;

    ctx.save();

    // 拖拽中的列：半透明显示
    const isDragging =
      cell.isLeaf &&
      cell.column &&
      state.dragging &&
      state.columns[state.dragging.sourceIndex]?.key === cell.column.key;
    if (isDragging) {
      ctx.globalAlpha = 0.3;
    }

    // 背景
    ctx.fillStyle = theme.headerBg;
    ctx.fillRect(x, y, width, height);

    // 边框（只画上和右，避免相邻格子共享边框画两次导致变粗）
    ctx.strokeStyle = theme.headerBorderColor;
    ctx.lineWidth = 0.5;
    ctx.beginPath();
    ctx.moveTo(x, y + 0.5); // 上边
    ctx.lineTo(x + width, y + 0.5);
    ctx.moveTo(x + width - 0.5, y); // 右边
    ctx.lineTo(x + width - 0.5, y + height);
    ctx.stroke();

    // 文字（垂直居中）
    ctx.fillStyle = theme.headerTextColor;
    ctx.font = theme.headerFont;
    ctx.textBaseline = "middle";

    if (cell.isLeaf && cell.column) {
      // headerCheckbox 开启：画全选 checkbox，不画文字（不依赖列 key）
      if (cell.column.rendererParams?.headerCheckbox) {
        this.paintHeaderCheckbox(ctx, cell.column, x, y, width, height, state);
        ctx.restore();
        return;
      }

      const hasSortIcon = cell.column.sortable !== false;
      const iconX = x + width - 15; // 排序图标始终固定在右侧

      // 自定义表头渲染器：只画背景/边框，内容由用户用 canvas 绘制；排序图标仍由库统一绘制
      if (cell.headerRenderer) {
        cell.headerRenderer(ctx, {
          column: cell.column,
          title: cell.title,
          colIndex: this.pc.findColIndex(state.columns, cell.column),
          x,
          y,
          width,
          height,
          sortKey: state.sortKey,
          sortDir: state.sortDir,
        });
      } else {
        // 叶子节点：对齐方式跟随 headerAlign || align || "left"
        const hAlign = cell.headerAlign || cell.column.headerAlign || cell.column.align || "left";
        ctx.textAlign = hAlign;

        const maxTextW = width - (hasSortIcon ? 35 : 20);
        const displayText = this.pc.getEllipsisText(ctx, cell.title, maxTextW);

        let textX = x + theme.cellPaddingH;

        if (hAlign === "center") {
          textX = hasSortIcon ? x + (width - 20) / 2 : x + width / 2;
        } else if (hAlign === "right") {
          // 如果有排序图标，文字靠右对齐的右侧终点需距图标左侧 6px (即 x + width - 25)
          textX = hasSortIcon ? x + width - 25 : x + width - theme.cellPaddingH;
        }

        ctx.fillText(displayText, textX, y + height / 2);
      }

      // 排序图标（自定义表头也保留，始终可点击）
      if (hasSortIcon) {
        const iconY = y + height / 2;
        this.paintSortIcon(ctx, cell.column, iconX, iconY, state);
      }
    } else {
      // 分组节点：支持自定义表头渲染器；否则默认居中画标题文字
      if (cell.headerRenderer) {
        cell.headerRenderer(ctx, {
          column: undefined,
          title: cell.title,
          colIndex: -1,
          x,
          y,
          width,
          height,
          sortKey: state.sortKey,
          sortDir: state.sortDir,
        });
      } else {
        const hAlign = cell.headerAlign || "center";
        ctx.textAlign = hAlign;

        const maxTextW = width - 16;
        const displayText = this.pc.getEllipsisText(ctx, cell.title, maxTextW);

        let textX = x + width / 2;
        if (hAlign === "left") {
          textX = x + theme.cellPaddingH;
        } else if (hAlign === "right") {
          textX = x + width - theme.cellPaddingH;
        }

        ctx.fillText(displayText, textX, y + height / 2);
      }
    }

    ctx.restore();
  }

  // ============================================================
  // 表头全选 checkbox（selection 列）
  // ============================================================

  /**
   * 在表头绘制全选 checkbox（三态：全选 / 半选 / 未选）。
   * 由调用方保证该列已开启 headerCheckbox，替代列标题文字。
   */
  private paintHeaderCheckbox(
    ctx: CanvasRenderingContext2D,
    col: Column<T>,
    x: number,
    y: number,
    width: number,
    height: number,
    state: TableState<T>
  ) {
    const { theme } = this.pc;
    const size = 16;
    const cx = x + (width - size) / 2;
    const cy = y + (height - size) / 2;
    const radius = 3;

    // 计算勾选状态
    const allKeys = state.processedData.map((r) => r[this.pc.getRowKey() as keyof T]);
    const checkedCount = allKeys.filter((k) => state.checkedRowKeys.has(k)).length;
    const isAllChecked = allKeys.length > 0 && checkedCount === allKeys.length;
    const isIndeterminate = checkedCount > 0 && !isAllChecked;

    // 圆角矩形
    ctx.beginPath();
    ctx.roundRect(cx, cy, size, size, radius);

    if (isAllChecked) {
      // 全选：实心 + 勾号
      ctx.fillStyle = theme.primaryColor;
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy + size / 2);
      ctx.lineTo(cx + size / 2 - 1, cy + size - 4);
      ctx.lineTo(cx + size - 4, cy + 4);
      ctx.stroke();
    } else if (isIndeterminate) {
      // 半选：实心 + 横线
      ctx.fillStyle = theme.primaryColor;
      ctx.fill();
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy + size / 2);
      ctx.lineTo(cx + size - 4, cy + size / 2);
      ctx.stroke();
    } else {
      // 未选：空心
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // ============================================================
  // 列竖线
  // ============================================================

  drawColumnBorders(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    rowStart: number,
    rowEnd: number
  ) {
    const { theme } = this.pc;
    if (!theme.showColumnBorder) return;

    const { scroll } = state;
    const headerH = this.pc.totalHeaderHeight;
    const rowHeight = theme.rowHeight;

    // 表体区域的 Y 范围
    const bodyTop = Math.max(headerH, this.pc.getRowScreenY(rowStart, scroll.scrollTop));
    const bodyBottom = Math.min(scroll.clientHeight, this.pc.getRowScreenY(rowEnd - 1, scroll.scrollTop) + rowHeight);

    if (bodyTop >= bodyBottom) return;

    ctx.strokeStyle = theme.columnBorderColor || theme.borderColor;
    ctx.lineWidth = 0.5;

    // 收集横向合并（colSpan > 1）内部跨越的列边界 → 需要跳过的行区间
    // 边界索引 c 表示"第 c 列与第 c+1 列之间的竖线"
    const skipIntervals = new Map<number, { top: number; bottom: number }[]>();
    for (const mc of this.pc.mergeManager.getAllMerges()) {
      if (mc.colSpan <= 1) continue;
      // 内部边界：从 mc.col 到 mc.col + colSpan - 2 的右边缘
      for (let c = mc.col; c < mc.col + mc.colSpan - 1; c++) {
        const top = this.pc.getRowScreenY(mc.row, scroll.scrollTop);
        const bottom = this.pc.getRowScreenY(mc.row + mc.rowSpan, scroll.scrollTop);
        const list = skipIntervals.get(c) || [];
        list.push({ top, bottom });
        skipIntervals.set(c, list);
      }
    }

    // 绘制一条竖线，跳过被横向合并覆盖的行区间
    const strokeLine = (screenX: number, colIndex: number) => {
      const intervals = skipIntervals.get(colIndex);
      if (!intervals || intervals.length === 0) {
        ctx.beginPath();
        ctx.moveTo(screenX - 0.5, bodyTop);
        ctx.lineTo(screenX - 0.5, bodyBottom);
        ctx.stroke();
        return;
      }
      // 按 top 排序，切分成多段绘制
      const sorted = [...intervals].sort((a, b) => a.top - b.top);
      let cursor = bodyTop;
      for (const iv of sorted) {
        const segTop = Math.max(cursor, iv.top);
        const segBottom = Math.min(bodyBottom, iv.bottom);
        if (segTop > cursor) {
          ctx.beginPath();
          ctx.moveTo(screenX - 0.5, cursor);
          ctx.lineTo(screenX - 0.5, segTop);
          ctx.stroke();
        }
        cursor = Math.max(cursor, segBottom);
        if (cursor >= bodyBottom) break;
      }
      if (cursor < bodyBottom) {
        ctx.beginPath();
        ctx.moveTo(screenX - 0.5, cursor);
        ctx.lineTo(screenX - 0.5, bodyBottom);
        ctx.stroke();
      }
    };

    // 滚动列的竖线
    for (const item of layout.scrollable) {
      const screenX = layout.leftFixedWidth + item.x + item.col.width - scroll.scrollLeft;

      // 不画在固定列区域内
      if (screenX <= layout.leftFixedWidth) continue;
      // 不画超出视口的
      if (screenX >= scroll.clientWidth - layout.rightFixedWidth) continue;

      strokeLine(screenX, item.colIndex);
    }

    // 左固定列的竖线
    let leftX = 0;
    for (const item of layout.leftFixed) {
      leftX += item.col.width;
      const colIndex = this.pc.findColIndex(state.columns, item.col);
      strokeLine(leftX, colIndex);
    }

    // 右固定列的竖线
    if (layout.rightFixed.length > 0) {
      // 绘制右固定列区域的最左侧分界线
      const leftBoundary = layout.rightFixed[0].x;
      const firstColIndex = this.pc.findColIndex(state.columns, layout.rightFixed[0].col);
      strokeLine(leftBoundary, firstColIndex - 1);
    }

    for (const item of layout.rightFixed) {
      const rightEdge = item.x + item.col.width;
      const colIndex = this.pc.findColIndex(state.columns, item.col);
      strokeLine(rightEdge, colIndex);
    }
  }

  // ============================================================
  // 绘制排序图标（上下三角）
  // ============================================================

  private paintSortIcon(
    ctx: CanvasRenderingContext2D,
    col: Column<T>,
    iconX: number,
    iconY: number,
    state: TableState<T>
  ) {
    const { theme } = this.pc;
    const isActive = state.sortKey === col.key;

    // 上三角 (asc)
    ctx.fillStyle = isActive && state.sortDir === "asc" ? theme.primaryColor : theme.sortIconColor;
    ctx.beginPath();
    ctx.moveTo(iconX - 4, iconY - 2);
    ctx.lineTo(iconX + 4, iconY - 2);
    ctx.lineTo(iconX, iconY - 7);
    ctx.closePath();
    ctx.fill();

    // 下三角 (desc)
    ctx.fillStyle = isActive && state.sortDir === "desc" ? theme.primaryColor : theme.sortIconColor;
    ctx.beginPath();
    ctx.moveTo(iconX - 4, iconY + 2);
    ctx.lineTo(iconX + 4, iconY + 2);
    ctx.lineTo(iconX, iconY + 7);
    ctx.closePath();
    ctx.fill();
  }
}
