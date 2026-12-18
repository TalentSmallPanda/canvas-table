// render/Viewport.ts

import { Column, ScrollState } from "../core/types";

export interface VisibleRange {
  rowStart: number;
  rowEnd: number; // exclusive
  colStart: number; // 非固定列中的起始索引
  colEnd: number; // exclusive
}

export interface ColumnLayout {
  leftFixed: { col: Column; x: number }[];
  rightFixed: { col: Column; x: number }[];
  scrollable: { col: Column; x: number; colIndex: number }[];
  leftFixedWidth: number;
  rightFixedWidth: number;
  totalWidth: number;
  totalHeight: number;
}

export class Viewport {
  private headerHeight: number;
  private rowHeight: number;

  constructor(headerHeight: number, rowHeight: number) {
    this.headerHeight = headerHeight;
    this.rowHeight = rowHeight;
  }

  /**
   * 计算可见行范围
   */
  getVisibleRows(scroll: ScrollState, totalRows: number): { start: number; end: number } {
    const start = Math.floor(scroll.scrollTop / this.rowHeight);
    const visibleCount = Math.ceil(scroll.clientHeight / this.rowHeight) + 1;
    const end = Math.min(totalRows, start + visibleCount);
    return { start: Math.max(0, start), end };
  }

  /**
   * 计算列布局信息（固定列 + 可滚动列的 x 偏移量）
   */
  computeColumnLayout(columns: Column[], scroll: ScrollState): ColumnLayout {
    const leftFixed: ColumnLayout["leftFixed"] = [];
    const rightFixed: ColumnLayout["rightFixed"] = [];
    const scrollable: ColumnLayout["scrollable"] = [];

    let leftX = 0;
    let scrollX = 0;

    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      if (col.fixed === "left") {
        leftFixed.push({ col, x: leftX });
        leftX += col.width;
      } else if (col.fixed === "right") {
        rightFixed.push({ col, x: 0 }); // x 稍后计算
      } else {
        scrollable.push({ col, x: scrollX, colIndex: i });
        scrollX += col.width;
      }
    }

    const leftFixedWidth = leftX;
    const rightFixedWidth = rightFixed.reduce((s, item) => s + item.col.width, 0);
    const totalWidth = leftFixedWidth + scrollX + rightFixedWidth;

    // 计算右固定列的 x
    // 如果总宽度小于容器宽度，右固定列应该紧跟在滚动列后面，而不是死贴容器右侧
    const contentWidth = Math.min(scroll.clientWidth, totalWidth);
    let rightX = contentWidth - rightFixedWidth;
    for (const item of rightFixed) {
      item.x = rightX;
      rightX += item.col.width;
    }

    const totalHeight = 0; // 由外部传入 totalRows * rowHeight + headerHeight

    return { leftFixed, rightFixed, scrollable, leftFixedWidth, rightFixedWidth, totalWidth, totalHeight };
  }

  /**
   * 计算可见的滚动列范围（横向虚拟化）
   */
  getVisibleScrollCols(
    scrollable: ColumnLayout["scrollable"],
    scroll: ScrollState,
    leftFixedWidth: number
  ): { start: number; end: number } {
    const viewLeft = scroll.scrollLeft;
    const viewRight = scroll.scrollLeft + scroll.clientWidth - leftFixedWidth;

    let start = 0;
    let end = scrollable.length;
    let found = false;

    for (let i = 0; i < scrollable.length; i++) {
      const colRight = scrollable[i].x + scrollable[i].col.width;
      const colLeft = scrollable[i].x;

      if (!found && colRight > viewLeft) {
        start = i;
        found = true;
      }
      if (colLeft > viewRight) {
        end = i;
        break;
      }
    }

    // 前后各多渲染 1 列做缓冲
    return {
      start: Math.max(0, start - 1),
      end: Math.min(scrollable.length, end + 1),
    };
  }

  /**
   * 获取某行在屏幕上的 Y 坐标
   */
  getRowScreenY(rowIndex: number, scrollTop: number): number {
    return rowIndex * this.rowHeight - scrollTop + this.headerHeight;
  }
}
