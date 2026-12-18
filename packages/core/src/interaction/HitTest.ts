// interaction/HitTest.ts

import { MergeCellManager } from "../core/MergeCellManager";
import { Column, ScrollState } from "../core/types";
import { ColumnLayout } from "../render/Viewport";

export type HitResult<T = any> =
  | {
      zone: "header";
      colIndex: number;
      column: Column<T>;
      isResizeHandle: boolean;
      /** 是否命中 selection 列表头的全选 checkbox 区域 */
      isHeaderCheckbox: boolean;
    }
  | {
      zone: "cell";
      rowIndex: number;
      colIndex: number;
      column: Column<T>;
      row: T;
    }
  | { zone: "outside" };

export class HitTest<T extends Record<string, any>> {
  private resizeHandleWidth = 6;
  private mergeManager: MergeCellManager | null = null;

  /** 注入合并单元格管理器（由 TableCore 在 renderEngine 创建后调用） */
  setMergeManager(mergeManager: MergeCellManager) {
    this.mergeManager = mergeManager;
  }

  test(
    x: number,
    y: number,
    columns: Column<T>[],
    data: T[],
    layout: ColumnLayout,
    scroll: ScrollState,
    headerHeight: number,
    rowHeight: number
  ): HitResult<T> {
    // 表头区域
    if (y >= 0 && y < headerHeight) {
      const resizeIdx = this.findResizeHandle(x, columns, layout, scroll);
      if (resizeIdx !== -1) {
        return {
          zone: "header",
          colIndex: resizeIdx,
          column: columns[resizeIdx],
          isResizeHandle: true,
          isHeaderCheckbox: false,
        };
      }

      const colHit = this.findColumn(x, columns, layout, scroll);
      if (colHit) {
        // 命中 selection 列表头：仅 headerCheckbox 开启时判断是否点在居中 checkbox 区域
        const isHeaderCheckbox =
          colHit.column.key === "selection" &&
          colHit.column.rendererParams?.headerCheckbox === true &&
          this.isInCheckboxArea(x, y, colHit.colIndex, columns, layout, scroll, headerHeight);
        return {
          zone: "header",
          colIndex: colHit.colIndex,
          column: colHit.column,
          isResizeHandle: false,
          isHeaderCheckbox,
        };
      }

      return { zone: "outside" };
    }

    // 表体区域
    const rowIndex = Math.floor((y - headerHeight + scroll.scrollTop) / rowHeight);
    if (rowIndex < 0 || rowIndex >= data.length) {
      return { zone: "outside" };
    }

    const colHit = this.findColumn(x, columns, layout, scroll);
    if (!colHit) {
      return { zone: "outside" };
    }

    // 若命中合并单元格，归一化到合并起始格（rowIndex/colIndex 指向起始格）
    let hitRow = rowIndex;
    let hitCol = colHit.colIndex;
    if (this.mergeManager) {
      const origin = this.mergeManager.getOriginCell(rowIndex, colHit.colIndex);
      hitRow = origin.row;
      hitCol = origin.col;
    }

    return {
      zone: "cell",
      rowIndex: hitRow,
      colIndex: hitCol,
      column: columns[hitCol],
      row: data[hitRow],
    };
  }

  private findColumn(
    x: number,
    columns: Column<T>[],
    layout: ColumnLayout,
    scroll: ScrollState
  ): { column: Column<T>; colIndex: number } | null {
    // 左固定列
    for (const item of layout.leftFixed) {
      if (x >= item.x && x < item.x + item.col.width) {
        const colIndex = columns.findIndex((c) => c.key === item.col.key);
        return { column: item.col, colIndex };
      }
    }

    // 右固定列
    for (const item of layout.rightFixed) {
      if (x >= item.x && x < item.x + item.col.width) {
        const colIndex = columns.findIndex((c) => c.key === item.col.key);
        return { column: item.col, colIndex };
      }
    }

    // 滚动列
    for (const item of layout.scrollable) {
      const screenX = layout.leftFixedWidth + item.x - scroll.scrollLeft;
      if (x >= screenX && x < screenX + item.col.width && screenX + item.col.width > layout.leftFixedWidth) {
        return { column: item.col, colIndex: item.colIndex };
      }
    }

    return null;
  }

  /**
   * 判断点是否落在 selection 列表头的居中 checkbox 区域。
   * checkbox 尺寸 16px，垂直居中于表头第一行，水平居中于列。
   */
  private isInCheckboxArea(
    x: number,
    y: number,
    colIndex: number,
    columns: Column<T>[],
    layout: ColumnLayout,
    scroll: ScrollState,
    headerHeight: number
  ): boolean {
    const col = columns[colIndex];
    if (!col) return false;

    // 计算该列在屏幕上的 x 范围（左固定 / 右固定 / 滚动）
    let screenX: number | null = null;
    let colWidth = col.width;

    for (const item of layout.leftFixed) {
      if (item.col.key === col.key) {
        screenX = item.x;
        break;
      }
    }
    if (screenX === null) {
      for (const item of layout.rightFixed) {
        if (item.col.key === col.key) {
          screenX = item.x;
          break;
        }
      }
    }
    if (screenX === null) {
      for (const item of layout.scrollable) {
        if (item.col.key === col.key) {
          screenX = layout.leftFixedWidth + item.x - scroll.scrollLeft;
          break;
        }
      }
    }
    if (screenX === null) return false;

    const size = 16;
    const cx = screenX + (colWidth - size) / 2;
    const cy = (headerHeight - size) / 2;
    return x >= cx && x <= cx + size && y >= cy && y <= cy + size;
  }

  private findResizeHandle(x: number, columns: Column<T>[], layout: ColumnLayout, scroll: ScrollState): number {
    const hw = this.resizeHandleWidth;

    for (const item of layout.leftFixed) {
      const rightEdge = item.x + item.col.width;
      if (Math.abs(x - rightEdge) <= hw) {
        const idx = columns.findIndex((c) => c.key === item.col.key);
        if (idx !== -1 && columns[idx].resizable !== false) return idx;
      }
    }

    for (const item of layout.scrollable) {
      const screenX = layout.leftFixedWidth + item.x - scroll.scrollLeft;
      const rightEdge = screenX + item.col.width;
      if (rightEdge > layout.leftFixedWidth && Math.abs(x - rightEdge) <= hw) {
        if (item.col.resizable !== false) return item.colIndex;
      }
    }

    for (const item of layout.rightFixed) {
      const rightEdge = item.x + item.col.width;
      if (Math.abs(x - rightEdge) <= hw) {
        const idx = columns.findIndex((c) => c.key === item.col.key);
        if (idx !== -1 && columns[idx].resizable !== false) return idx;
      }
    }

    return -1;
  }
}
