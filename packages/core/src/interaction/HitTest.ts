// interaction/HitTest.ts

import { MergeCellManager } from "../core/MergeCellManager";
import { CellHitAreaProps, Column, HeaderCell, HeaderCellProps, HeaderHitArea, Rect, ScrollState } from "../core/types";
import { ColumnLayout } from "../render/Viewport";

export type HitResult<T = any> =
  | {
      zone: "header";
      colIndex: number;
      column: Column<T>;
      isResizeHandle: boolean;
      /** 命中的区域对象（内置 sort/checkbox 或用户自定义），未命中任何区域为 null */
      area: HeaderHitArea | null;
      /** 表头单元格的屏幕矩形（area 的相对坐标基于此矩形左上角） */
      cellRect: Rect;
    }
  | {
      zone: "cell";
      rowIndex: number;
      colIndex: number;
      column: Column<T>;
      row: T;
      /** 命中的区域对象（内置 checkbox 或用户自定义），未命中任何区域为 null */
      area: HeaderHitArea | null;
      /** 表身单元格的屏幕矩形（area 的相对坐标基于此矩形左上角） */
      cellRect: Rect;
    }
  | { zone: "outside" };

export class HitTest<T extends Record<string, any>> {
  private resizeHandleWidth = 6;
  private mergeManager: MergeCellManager | null = null;
  private getHeaderCells: (() => HeaderCell<T>[]) | null = null;

  /** 注入合并单元格管理器（由 TableCore 在 renderEngine 创建后调用） */
  setMergeManager(mergeManager: MergeCellManager) {
    this.mergeManager = mergeManager;
  }

  /** 注入获取表头单元格列表的方法（用于自定义表头命中区域判断） */
  setGetHeaderCells(fn: () => HeaderCell<T>[]) {
    this.getHeaderCells = fn;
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
        const col = columns[resizeIdx];
        return {
          zone: "header",
          colIndex: resizeIdx,
          column: col,
          isResizeHandle: true,
          area: null,
          cellRect: { x: 0, y: 0, width: col.width, height: headerHeight },
        };
      }

      const colHit = this.findColumn(x, columns, layout, scroll);
      if (colHit) {
        // 归一化命中区域：返回命中的区域对象（自定义 > 排序 > 全选 checkbox > null）
        const area = this.findHeaderArea(x, y, colHit, headerHeight, scroll);
        return {
          zone: "header",
          colIndex: colHit.colIndex,
          column: colHit.column,
          isResizeHandle: false,
          area,
          cellRect: { x: colHit.screenX, y: 0, width: colHit.column.width, height: headerHeight },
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

    const column = columns[hitCol];
    const row = data[hitRow];

    // 归一化命中区域：返回命中的区域对象（自定义 > 内置 checkbox > null）
    const cellY = headerHeight + hitRow * rowHeight - scroll.scrollTop;
    const area = this.findCellArea(x, y, column, hitRow, hitCol, row, colHit.screenX, cellY, column.width, rowHeight);

    return {
      zone: "cell",
      rowIndex: hitRow,
      colIndex: hitCol,
      column,
      row,
      area,
      cellRect: { x: colHit.screenX, y: cellY, width: column.width, height: rowHeight },
    };
  }

  private findColumn(
    x: number,
    columns: Column<T>[],
    layout: ColumnLayout,
    scroll: ScrollState
  ): { column: Column<T>; colIndex: number; screenX: number } | null {
    // 左固定列
    for (const item of layout.leftFixed) {
      if (x >= item.x && x < item.x + item.col.width) {
        const colIndex = columns.findIndex((c) => c.key === item.col.key);
        return { column: item.col, colIndex, screenX: item.x };
      }
    }

    // 右固定列
    for (const item of layout.rightFixed) {
      if (x >= item.x && x < item.x + item.col.width) {
        const colIndex = columns.findIndex((c) => c.key === item.col.key);
        return { column: item.col, colIndex, screenX: item.x };
      }
    }

    // 滚动列
    for (const item of layout.scrollable) {
      const screenX = layout.leftFixedWidth + item.x - scroll.scrollLeft;
      if (x >= screenX && x < screenX + item.col.width && screenX + item.col.width > layout.leftFixedWidth) {
        return { column: item.col, colIndex: item.colIndex, screenX };
      }
    }

    return null;
  }

  /**
   * 归一化计算表头命中区域。
   * 收集该列所有可点击区域（用户自定义 + 内置 sort/checkbox），遍历找命中。
   * 返回命中的区域对象（含 id/x/y/width/height），未命中返回 null。
   */
  private findHeaderArea(
    x: number,
    y: number,
    colHit: { column: Column<T>; colIndex: number; screenX: number },
    headerHeight: number,
    scroll: ScrollState
  ): HeaderHitArea | null {
    const col = colHit.column;
    const cells = this.getHeaderCells ? this.getHeaderCells() : [];

    // 找到该列对应的叶子 HeaderCell，获取单元格的 y 偏移/高度（多级表头下叶子列 y 可能非 0）
    let cellY = 0;
    let cellHeight = headerHeight;
    const leafCell = cells.find((c) => c.isLeaf && c.column && c.column.key === col.key);
    if (leafCell) {
      cellY = leafCell.y;
      cellHeight = leafCell.height;
    }

    // 1. 叶子列自身的命中区域（用户自定义 + 内置 sort/checkbox）
    const leafAreas = this.getHeaderAreas(col, colHit, cellY, cellHeight);
    const leafHit = this.hitArea(x, y, colHit.screenX, cellY, leafAreas);
    if (leafHit) return leafHit;

    // 2. 分组节点的命中区域：遍历非叶子 HeaderCell，判断点击是否落在分组表头范围内
    //    （分组节点 headerHitAreas 的坐标基准是分组表头左上角）
    for (const cell of cells) {
      if (cell.isLeaf || !cell.headerHitAreas) continue;
      // 分组表头的屏幕 x（逻辑坐标减去横向滚动偏移；左固定区不随滚动移动）
      const screenX = cell.x - scroll.scrollLeft;
      // 点击位置是否落在该分组表头单元格内
      if (x >= screenX && x <= screenX + cell.width && y >= cell.y && y <= cell.y + cell.height) {
        const props: HeaderCellProps<T> = {
          column: undefined,
          title: cell.title,
          colIndex: colHit.colIndex,
          x: screenX,
          y: cell.y,
          width: cell.width,
          height: cell.height,
          sortKey: null,
          sortDir: null,
        };
        const custom = cell.headerHitAreas(props);
        if (custom) {
          const hit = this.hitArea(x, y, screenX, cell.y, custom);
          if (hit) return hit;
        }
      }
    }

    return null;
  }

  /**
   * 收集表头单元格的所有可点击区域（用户自定义优先，内置 sort/checkbox 兜底）。
   */
  private getHeaderAreas(
    col: Column<T>,
    colHit: { colIndex: number; screenX: number },
    cellY: number,
    cellHeight: number
  ): HeaderHitArea[] {
    const areas: HeaderHitArea[] = [];

    // 1. 用户自定义区域（优先命中）
    if (col.headerHitAreas) {
      const props: HeaderCellProps<T> = {
        column: col,
        title: col.title,
        colIndex: colHit.colIndex,
        x: colHit.screenX,
        y: cellY,
        width: col.width,
        height: cellHeight,
        sortKey: null,
        sortDir: null,
      };
      const custom = col.headerHitAreas(props);
      if (custom) areas.push(...custom);
    }

    // 2. 内置排序区域：列右侧约 20px（排序图标固定在 x + width - 15，图标宽约 8px）
    if (col.sortable !== false) {
      areas.push({ id: "sort", x: col.width - 20, y: 0, width: 20, height: cellHeight });
    }

    // 3. 内置全选 checkbox 区域（由 headerCheckbox 决定，不依赖列 key）
    if (col.rendererParams?.headerCheckbox === true) {
      const size = 16;
      areas.push({ id: "checkbox", x: (col.width - size) / 2, y: (cellHeight - size) / 2, width: size, height: size });
    }

    return areas;
  }

  /**
   * 归一化计算表身单元格命中区域。
   * 收集该列所有可点击区域（用户自定义 + 内置 checkbox），遍历找命中。
   * 返回命中的区域对象（含 id/x/y/width/height），未命中返回 null。
   */
  private findCellArea(
    x: number,
    y: number,
    col: Column<T>,
    rowIndex: number,
    colIndex: number,
    row: T,
    cellX: number,
    cellY: number,
    cellWidth: number,
    cellHeight: number
  ): HeaderHitArea | null {
    const areas = this.getCellAreas(col, rowIndex, colIndex, row, cellX, cellY, cellWidth, cellHeight);
    return this.hitArea(x, y, cellX, cellY, areas);
  }

  /**
   * 收集表身单元格的所有可点击区域（用户自定义优先，内置 checkbox 兜底）。
   */
  private getCellAreas(
    col: Column<T>,
    rowIndex: number,
    colIndex: number,
    row: T,
    cellX: number,
    cellY: number,
    cellWidth: number,
    cellHeight: number
  ): HeaderHitArea[] {
    const areas: HeaderHitArea[] = [];

    // 1. 用户自定义区域（优先命中）
    if (col.cellHitAreas) {
      const props: CellHitAreaProps<T> = {
        row,
        column: col,
        rowIndex,
        colIndex,
        x: cellX,
        y: cellY,
        width: cellWidth,
        height: cellHeight,
      };
      const custom = col.cellHitAreas(props);
      if (custom) areas.push(...custom);
    }

    // 2. 内置 checkbox 区域（renderer: "checkbox"，居中 16px）
    if (col.renderer === "checkbox") {
      const size = 16;
      areas.push({ id: "checkbox", x: (cellWidth - size) / 2, y: (cellHeight - size) / 2, width: size, height: size });
    }

    return areas;
  }

  /**
   * 统一命中判断：遍历区域列表，返回命中的区域对象（相对单元格左上角），未命中返回 null。
   */
  private hitArea(x: number, y: number, cellX: number, cellY: number, areas: HeaderHitArea[]): HeaderHitArea | null {
    const relX = x - cellX;
    const relY = y - cellY;
    for (const area of areas) {
      if (relX >= area.x && relX <= area.x + area.width && relY >= area.y && relY <= area.y + area.height) {
        return area;
      }
    }
    return null;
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
