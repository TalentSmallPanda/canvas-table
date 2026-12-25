// render/LayoutHelper.ts

import { ColumnGroupResolver } from "../core/ColumnGroupResolver";
import { MergeCellManager } from "../core/MergeCellManager";
import { StateStore } from "../core/StateStore";
import { Column, ColumnGroup, ColumnNode, HeaderCell, isColumnGroup, Rect, ScrollState } from "../core/types";
import { TableTheme } from "../theme/ThemeManager";
import { TextMeasureCache } from "./utils";
import { ColumnLayout, Viewport } from "./Viewport";

// ============================================================
// LayoutHelper —— 布局与坐标工具
//
// 职责：
//   - 列布局计算（带缓存）
//   - 行/列屏幕坐标转换
//   - 多级表头单元格解析（带缓存）
//   - 列宽同步
//   - 文字截断（委托给 TextMeasureCache）
//   - 列索引查找
//
// 这些方法原来分散在 RenderEngine 中，
// 但它们属于"纯计算"，不涉及绘制，
// 抽出来可以被 Painter 和交互插件复用。
// ============================================================

export class LayoutHelper<T extends Record<string, any>> {
  private store: StateStore<T>;
  private viewport: Viewport;
  private groupResolver: ColumnGroupResolver<T>;
  private mergeManager: MergeCellManager;
  private theme: TableTheme;
  private textCache: TextMeasureCache;

  // --- 列定义 ---
  private columnNodes: ColumnNode<T>[] = [];
  private maxHeaderDepth = 1;

  // --- 筛选行 ---
  private filterRowHeight = 0; // 有筛选行时设为 32

  // --- 布局缓存 ---
  private cachedLayout: ColumnLayout | null = null;
  private cachedLayoutKey = "";

  // --- 表头缓存 ---
  private headerCellsCache: HeaderCell<T>[] | null = null;

  constructor(
    store: StateStore<T>,
    viewport: Viewport,
    groupResolver: ColumnGroupResolver<T>,
    mergeManager: MergeCellManager,
    theme: TableTheme
  ) {
    this.store = store;
    this.viewport = viewport;
    this.groupResolver = groupResolver;
    this.mergeManager = mergeManager;
    this.theme = theme;
    this.textCache = new TextMeasureCache(2000);
  }

  // ============================================================
  // 更新
  // ============================================================

  /** 主题变更时更新 */
  updateTheme(theme: TableTheme, viewport: Viewport) {
    this.theme = theme;
    this.viewport = viewport;
    this.invalidateAllCaches();
  }

  /** 设置列定义 */
  setColumnNodes(nodes: ColumnNode<T>[]) {
    this.columnNodes = this.normalizeNodesOrder(nodes);
    this.maxHeaderDepth = this.groupResolver.getMaxDepth(this.columnNodes);

    // ★ 关键：每次设置节点时，必须立即同步一次顺序
    // 否则 React 重渲染传入原始 nodes 会覆盖掉我们之前同步好的顺序
    this.syncColumnNodesOrder();
    this.headerCellsCache = null;
  }

  /**
   * 按 fixed 归一化节点顺序：left(0) → 无固定(1) → right(2)。
   * 分组节点的 rank 取其所有叶子中最大的 rank（保证整组不被拆到固定列之前），
   * 每一层递归排序。JS sort 为稳定排序，同 rank 保持原相对顺序。
   */
  private normalizeNodesOrder(nodes: ColumnNode<T>[]): ColumnNode<T>[] {
    const rank = (n: ColumnNode<T>): number => {
      if (isColumnGroup(n)) {
        let max = 0;
        for (const child of n.children) {
          const r = rank(child);
          if (r > max) max = r;
        }
        return max;
      }
      return n.fixed === "left" ? 0 : n.fixed === "right" ? 2 : 1;
    };
    const sort = (list: ColumnNode<T>[]) => {
      list.sort((a, b) => rank(a) - rank(b));
      for (const n of list) {
        if (isColumnGroup(n)) sort(n.children);
      }
    };
    sort(nodes);
    return nodes;
  }

  /** 获取最大表头深度 */
  getMaxHeaderDepth(): number {
    return this.maxHeaderDepth;
  }

  /** 获取列节点 */
  getColumnNodes(): ColumnNode<T>[] {
    return this.columnNodes;
  }

  // ============================================================
  // 布局计算（带缓存）
  // ============================================================

  /**
   * 总表头高度（多级表头时 = maxDepth × 单行高度）
   */
  get totalHeaderHeight(): number {
    return this.maxHeaderDepth * this.theme.headerHeight + this.filterRowHeight;
  }

  /**
   * 设置筛选行高度
   */
  setFilterRowHeight(height: number) {
    this.filterRowHeight = height;
    this.invalidateAllCaches();
  }

  /**
   * 获取列布局（带缓存）
   */
  getLayout(columns: Column<T>[], scroll: ScrollState): ColumnLayout {
    const key = columns.map((c) => `${String(c.key)}:${c.width}:${c.fixed || ""}`).join("|") + `|${scroll.clientWidth}`;

    if (this.cachedLayout && this.cachedLayoutKey === key) {
      return this.cachedLayout;
    }

    this.cachedLayout = this.viewport.computeColumnLayout(columns, scroll);
    this.cachedLayoutKey = key;
    return this.cachedLayout;
  }

  /**
   * 获取多级表头单元格列表（带缓存）
   */
  getHeaderCells(): HeaderCell<T>[] {
    if (this.columnNodes.length === 0) return [];

    if (!this.headerCellsCache) {
      // ★ 关键：resolve 之前，先用 store 里最新的列宽更新 columnNodes 中的叶子节点
      this.syncColumnWidths();
      this.headerCellsCache = this.groupResolver.resolve(this.columnNodes, this.theme.headerHeight);
    }
    return this.headerCellsCache;
  }

  /**
   * 根据 state.columns 的最新顺序，同步更新 columnNodes 树的子节点顺序
   * 用于支持拖拽排序后多级表头的一致性
   */
  syncColumnNodesOrder() {
    const storeColumns = this.store.getState().columns;
    if (!storeColumns || storeColumns.length === 0 || this.columnNodes.length === 0) return;

    // 建立 Key -> Index 映射
    const keyToIndex = new Map<any, number>();
    storeColumns.forEach((col, idx) => {
      keyToIndex.set(col.key, idx);
    });

    // 权重计算逻辑：组节点的权重是其下所有子节点中最小的那个索引
    const getWeight = (node: ColumnGroup): number => {
      if (isColumnGroup(node) && node.children && node.children.length > 0) {
        const weights = node.children.map((c: any) => getWeight(c));
        return Math.min(...weights);
      }
      const idx = keyToIndex.get(node.key);
      return idx !== undefined ? idx : 9999;
    };

    const sortRecursive = (nodes: ColumnGroup<T>[]) => {
      nodes.sort((a, b) => getWeight(a) - getWeight(b));
      nodes.forEach((node) => {
        if (isColumnGroup(node) && node.children && node.children.length > 0) {
          sortRecursive(node.children as ColumnGroup<T>[]);
        }
      });
    };

    sortRecursive(this.columnNodes as ColumnGroup<T>[]);

    // 强制清除布局和表头缓存，确保重对齐
    this.headerCellsCache = null;
    this.cachedLayout = null;
    this.cachedLayoutKey = "";
  }

  /**
   * 将 store 中最新的列宽同步到 columnNodes 的叶子节点
   * 因为 resize 只改了 store.columns，没改 columnNodes
   */
  syncColumnWidths() {
    const storeColumns = this.store.getState().columns;
    const leafColumns = this.groupResolver.getLeafColumns(this.columnNodes);

    for (let i = 0; i < leafColumns.length && i < storeColumns.length; i++) {
      if (leafColumns[i].key === storeColumns[i].key) {
        leafColumns[i].width = storeColumns[i].width;
      }
    }
  }

  // ============================================================
  // 坐标转换
  // ============================================================

  /**
   * 获取行在屏幕上的 Y 坐标
   */
  getRowScreenY(rowIndex: number, scrollTop: number): number {
    return rowIndex * this.theme.rowHeight - scrollTop + this.totalHeaderHeight;
  }

  /**
   * 获取某单元格在屏幕上的矩形。
   * 若该格属于合并单元格，返回整个合并区域的完整矩形。
   */
  getCellScreenRect(
    rowIndex: number,
    colIndex: number,
    columns: Column<T>[],
    layout: ColumnLayout,
    scroll: ScrollState
  ): Rect | null {
    if (colIndex < 0 || colIndex >= columns.length) return null;

    // 若点击的是被合并覆盖的格子，归一化到合并起始格
    const origin = this.mergeManager.getOriginCell(rowIndex, colIndex);
    const originRow = origin.row;
    const originCol = origin.col;

    if (originCol < 0 || originCol >= columns.length) return null;

    const col = columns[originCol];
    const y = this.getRowScreenY(originRow, scroll.scrollTop);
    let x: number | null = null;

    // 查找在左固定列中
    for (const item of layout.leftFixed) {
      if (item.col === col || item.col.key === col.key) {
        x = item.x;
        break;
      }
    }

    // 查找在右固定列中
    if (x === null) {
      for (const item of layout.rightFixed) {
        if (item.col === col || item.col.key === col.key) {
          x = item.x;
          break;
        }
      }
    }

    // 查找在滚动列中
    if (x === null) {
      for (const item of layout.scrollable) {
        if (item.col === col || item.col.key === col.key) {
          x = layout.leftFixedWidth + item.x - scroll.scrollLeft;
          break;
        }
      }
    }

    if (x === null) return null;

    // 若该格是合并起始格，返回整个合并区域的完整矩形
    const merge = this.mergeManager.getMerge(originRow, originCol);
    if (merge) {
      let mergedWidth = 0;
      for (let c = merge.col; c < merge.col + merge.colSpan && c < columns.length; c++) {
        mergedWidth += columns[c].width;
      }
      const mergedHeight = merge.rowSpan * this.theme.rowHeight;
      return { x, y, width: mergedWidth, height: mergedHeight };
    }

    return { x, y, width: col.width, height: this.theme.rowHeight };
  }

  /**
   * 获取某列的屏幕 X 坐标（用于拖拽指示线）
   */
  getColumnScreenX(colIndex: number, layout: ColumnLayout, scroll: ScrollState, useRightEdge: boolean): number | null {
    const state = this.store.getState();
    const columns = state.columns;

    if (colIndex < 0 || colIndex >= columns.length) return null;

    const col = columns[colIndex];

    // 在滚动列中查找
    for (const item of layout.scrollable) {
      if (item.col === col || item.col.key === col.key) {
        const screenX = layout.leftFixedWidth + item.x - scroll.scrollLeft;
        return useRightEdge ? screenX + item.col.width : screenX;
      }
    }

    // 在固定列中查找
    for (const item of layout.leftFixed) {
      if (item.col === col || item.col.key === col.key) {
        return useRightEdge ? item.x + item.col.width : item.x;
      }
    }

    return null;
  }

  // ============================================================
  // 通用工具
  // ============================================================

  /**
   * 文字截断 + 省略号（带 measureText 缓存）
   */
  getEllipsisText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    return this.textCache.getEllipsisText(ctx, text, maxWidth);
  }

  /**
   * 在 columns 数组中查找某列的索引
   */
  findColIndex(columns: Column<T>[], col: Column<T>): number {
    const idx = columns.indexOf(col);
    if (idx !== -1) return idx;
    // fallback: 按 key 查找
    return columns.findIndex((c) => c.key === col.key);
  }

  /**
   * 获取 rowKey 配置
   */
  getRowKey(): string {
    return this.store.getConfig().rowKey as string;
  }

  /**
   * 清除所有缓存
   */
  invalidateAllCaches() {
    this.cachedLayout = null;
    this.cachedLayoutKey = "";
    this.headerCellsCache = null;
    this.textCache.clear();
  }
}
