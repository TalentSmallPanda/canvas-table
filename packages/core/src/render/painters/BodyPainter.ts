// render/painters/BodyPainter.ts

import { Column, Rect, TableState } from "../../core/types";
import { RenderContext } from "../renderers/CellRenderer";
import { ColumnLayout } from "../Viewport";
import { PainterContext } from "./PainterContext";

// ============================================================
// BodyPainter —— 表体画笔
//
// 职责：
//   - 遍历虚拟化的行列绘制单元格
//   - 处理左固定列、右固定列
//   - 合并单元格渲染
// ============================================================

export class BodyPainter<T extends Record<string, any>> {
  private pc: PainterContext<T>;

  constructor(pc: PainterContext<T>) {
    this.pc = pc;
  }

  /** 更新上下文（主题变化时调用） */
  updateContext(pc: PainterContext<T>) {
    this.pc = pc;
  }

  // ============================================================
  // 主入口：绘制所有表体单元格
  // ============================================================

  draw(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    rowStart: number,
    rowEnd: number,
    colStart: number,
    colEnd: number
  ) {
    this.drawBodyCells(ctx, state, layout, rowStart, rowEnd, colStart, colEnd);
  }

  // ============================================================
  // 合并单元格
  // ============================================================

  drawMergedCells(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    rowStart: number,
    rowEnd: number
  ) {
    const { scroll, columns, processedData } = state;
    const { theme, mergeManager } = this.pc;
    const rowHeight = theme.rowHeight;
    const visibleMerges = mergeManager.getVisibleMerges(rowStart, rowEnd);

    for (const mc of visibleMerges) {
      if (mc.col >= columns.length) continue;
      const col = columns[mc.col];

      // 计算合并区域的屏幕矩形
      const startRect = this.pc.getCellScreenRect(mc.row, mc.col, columns, layout, scroll);
      if (!startRect) continue;

      // 合并宽度
      let mergedWidth = 0;
      for (let c = mc.col; c < mc.col + mc.colSpan && c < columns.length; c++) {
        mergedWidth += columns[c].width;
      }

      // 合并高度
      const mergedHeight = mc.rowSpan * rowHeight;

      const mergedRect: Rect = {
        x: startRect.x,
        y: startRect.y,
        width: mergedWidth,
        height: mergedHeight,
      };

      // 清除该区域（防止普通格残留）
      ctx.save();
      ctx.clearRect(mergedRect.x, mergedRect.y, mergedRect.width, mergedRect.height);

      // 绘制合并背景
      const row = processedData[mc.row];
      if (row) {
        const rowKey = this.pc.getRowKey();
        const isSelected = state.selectedRowKeys.has(row[rowKey as keyof T]);
        ctx.fillStyle = isSelected ? theme.selectedBg : mc.row % 2 === 0 ? theme.cellBg : theme.cellAltBg;
        ctx.fillRect(mergedRect.x, mergedRect.y, mergedRect.width, mergedRect.height);
      }

      // 用起始格的渲染器绘制内容
      this.drawSingleCell(ctx, state, col, mc.col, mc.row, mergedRect);

      // 合并区域边框
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 0.5;
      ctx.strokeRect(mergedRect.x, mergedRect.y, mergedRect.width, mergedRect.height);

      ctx.restore();
    }
  }

  // ============================================================
  // 内部：遍历表体单元格
  // ============================================================

  private drawBodyCells(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    layout: ColumnLayout,
    rowStart: number,
    rowEnd: number,
    colStart: number,
    colEnd: number
  ) {
    const { scroll } = state;
    const { theme, mergeManager } = this.pc;
    const rowHeight = theme.rowHeight;
    const headerH = this.pc.totalHeaderHeight;

    // ---- 滚动列 ----
    for (let ri = rowStart; ri < rowEnd; ri++) {
      const y = this.pc.getRowScreenY(ri, scroll.scrollTop);
      if (y + rowHeight < headerH || y > scroll.clientHeight) continue;

      for (let ci = colStart; ci < colEnd; ci++) {
        const item = layout.scrollable[ci];
        if (!item) continue;

        // 跳过被合并覆盖的格子
        if (mergeManager.isCovered(ri, item.colIndex)) continue;
        // 合并起始格由 drawMergedCells 处理
        if (mergeManager.getMerge(ri, item.colIndex)) continue;

        const screenX = layout.leftFixedWidth + item.x - scroll.scrollLeft;

        // 裁剪：不绘制在固定列下面的部分
        if (screenX + item.col.width <= layout.leftFixedWidth) continue;
        // 裁剪：不绘制超出右侧视口的部分
        if (screenX >= scroll.clientWidth - layout.rightFixedWidth) continue;

        this.drawSingleCell(ctx, state, item.col, item.colIndex, ri, {
          x: screenX,
          y,
          width: item.col.width,
          height: rowHeight,
        });
      }
    }

    // ---- 左固定列 (覆盖在滚动列之上) ----
    for (let ri = rowStart; ri < rowEnd; ri++) {
      const y = this.pc.getRowScreenY(ri, scroll.scrollTop);
      if (y + rowHeight < headerH || y > scroll.clientHeight) continue;

      for (const item of layout.leftFixed) {
        const colIndex = this.pc.findColIndex(state.columns, item.col);
        if (mergeManager.isCovered(ri, colIndex)) continue;
        if (mergeManager.getMerge(ri, colIndex)) continue;

        this.drawSingleCell(ctx, state, item.col, colIndex, ri, {
          x: item.x,
          y,
          width: item.col.width,
          height: rowHeight,
        });
      }
    }

    // ---- 右固定列 ----
    for (let ri = rowStart; ri < rowEnd; ri++) {
      const y = this.pc.getRowScreenY(ri, scroll.scrollTop);
      if (y + rowHeight < headerH || y > scroll.clientHeight) continue;

      for (const item of layout.rightFixed) {
        const colIndex = this.pc.findColIndex(state.columns, item.col);
        if (mergeManager.isCovered(ri, colIndex)) continue;
        if (mergeManager.getMerge(ri, colIndex)) continue;

        this.drawSingleCell(ctx, state, item.col, colIndex, ri, {
          x: item.x,
          y,
          width: item.col.width,
          height: rowHeight,
        });
      }
    }
  }

  // ============================================================
  // 单个单元格渲染
  // ============================================================

  private drawSingleCell(
    ctx: CanvasRenderingContext2D,
    state: TableState<T>,
    col: Column<T>,
    colIndex: number,
    rowIndex: number,
    rect: Rect
  ) {
    const row = state.processedData[rowIndex];
    if (!row) return;

    const { theme, rendererRegistry } = this.pc;
    const rendererName = col.renderer || "text";
    const renderer = rendererRegistry.get(rendererName);

    const rowKey = this.pc.getRowKey();
    const isSelected = state.selectedRowKeys.has(row[rowKey as keyof T]);
    const isChecked = this.resolveCheckedState(col, row, state, rowKey as keyof T);
    const isHovered = state.hoveredRowIndex === rowIndex;
    const isFocused = state.focusedCell?.rowIndex === rowIndex && state.focusedCell?.colIndex === colIndex;
    const isEditing = state.editingCell?.rowIndex === rowIndex && state.editingCell?.colIndex === colIndex;

    let value = col.valueGetter ? col.valueGetter(row, rowIndex, colIndex) : row[col.key];
    if (col.valueFormatter && typeof value === "string") {
      value = col.valueFormatter(value, row, rowIndex, colIndex);
    }

    const cellStyle = col.cellStyle?.(value, row, rowIndex, colIndex);

    const renderContext: RenderContext<T> = {
      ctx,
      value,
      rect,
      isHovered,
      isSelected,
      isChecked,
      isFocused,
      isEditing,
      rowIndex,
      colIndex,
      column: col,
      row,
      theme,
      cellStyle,
    };

    renderer.render(renderContext);
  }

  /**
   * 推导单元格的"勾选态"（供 CheckboxRenderer 等渲染器使用）。
   *
   * 优先级：
   *   1. rendererParams.checkedKey → 读取行数据字段，业务受控勾选
   *   2. 默认                      → store 的 checkedRowKeys（独立于行选中）
   */
  private resolveCheckedState(col: Column<T>, row: T, state: TableState<T>, rowKey: keyof T): boolean {
    const params = col.rendererParams;
    if (params?.checkedKey !== undefined) {
      return !!row[params.checkedKey as keyof T];
    }
    return state.checkedRowKeys.has(row[rowKey]);
  }
}
