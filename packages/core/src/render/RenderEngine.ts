// render/RenderEngine.ts

import { ColumnGroupResolver } from "../core/ColumnGroupResolver";
import { EventBus } from "../core/EventBus";
import { MergeCellManager } from "../core/MergeCellManager";
import { StateStore } from "../core/StateStore";
import { ColumnNode, MergeCell } from "../core/types";
import { TableTheme } from "../theme/ThemeManager";
import { DirtyManager } from "./DirtyManager";
import { LayerManager } from "./LayerManager";
import { LayoutHelper } from "./LayoutHelper";
import { BodyPainter } from "./painters/BodyPainter";
import { HeaderPainter } from "./painters/HeaderPainter";
import { OverlayPainter } from "./painters/OverlayPainter";
import { PainterContext } from "./painters/PainterContext";
import { RendererRegistry } from "./renderers/RendererRegistry";
import { Viewport } from "./Viewport";

// ============================================================
// RenderEngine —— 渲染引擎（调度中心）
//
// 职责：
//   1. 监听 StateStore 变化，标记脏区域
//   2. 调度 requestAnimationFrame
//   3. 协调各 Painter 按分层架构绘制
// ============================================================

export class RenderEngine<T extends Record<string, any>> {
  // --- 外部依赖 ---
  private store: StateStore<T>;
  private eventBus: EventBus;
  readonly rendererRegistry: RendererRegistry;
  private theme: TableTheme;

  // --- Canvas ---
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  // --- 子模块 ---
  private viewport: Viewport;
  private dirtyManager: DirtyManager;
  private layerManager: LayerManager;
  private groupResolver: ColumnGroupResolver<T>;
  private mergeManager: MergeCellManager;
  private layoutHelper: LayoutHelper<T>;

  // --- RAF ---
  private frameId = 0;

  // --- 事件解绑 ---
  private unsubscribers: (() => void)[] = [];

  // --- Painters (画笔) ---
  private bodyPainter: BodyPainter<T>;
  private headerPainter: HeaderPainter<T>;
  private overlayPainter: OverlayPainter<T>;

  // ============================================================
  // 构造
  // ============================================================

  constructor(store: StateStore<T>, eventBus: EventBus, renderers: RendererRegistry, theme: TableTheme) {
    this.store = store;
    this.eventBus = eventBus;
    this.rendererRegistry = renderers;
    this.theme = theme;

    this.viewport = new Viewport(theme.headerHeight, theme.rowHeight);
    this.dirtyManager = new DirtyManager();
    this.layerManager = new LayerManager();
    this.groupResolver = new ColumnGroupResolver<T>();
    this.mergeManager = new MergeCellManager();
    this.layoutHelper = new LayoutHelper<T>(store, this.viewport, this.groupResolver, this.mergeManager, theme);

    // 创建画笔上下文
    const pc = this.createPainterContext();
    this.bodyPainter = new BodyPainter<T>(pc);
    this.headerPainter = new HeaderPainter<T>(pc);
    this.overlayPainter = new OverlayPainter<T>(pc);

    // 监听状态变化
    const unsub = this.eventBus.on("state:changed", ({ changedKeys }) => {
      this.onStateChanged(changedKeys);
    });
    this.unsubscribers.push(unsub);
  }

  // ============================================================
  // 公共 API
  // ============================================================

  /**
   * 绑定 Canvas 元素
   */
  setCanvas(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d")!;
    this.dirtyManager.markFull();
    this.scheduleRender();
  }

  /**
   * 更新主题
   */
  setTheme(theme: TableTheme) {
    this.theme = theme;
    this.viewport = new Viewport(theme.headerHeight, theme.rowHeight);
    this.layoutHelper.updateTheme(theme, this.viewport);
    this.dirtyManager.markFull();

    // 更新画笔上下文
    const pc = this.createPainterContext();
    this.bodyPainter.updateContext(pc);
    this.headerPainter.updateContext(pc);
    this.overlayPainter.updateContext(pc);

    this.scheduleRender();
  }

  /**
   * 设置列定义（支持多级表头分组）
   */
  setColumnNodes(nodes: ColumnNode<T>[]) {
    this.layoutHelper.setColumnNodes(nodes);

    const leafColumns = this.groupResolver.getLeafColumns(nodes);
    this.store.dispatch({ type: "SET_COLUMNS", columns: leafColumns });
  }

  /**
   * 设置合并单元格规则
   */
  setMergedCells(merges: MergeCell[]) {
    this.mergeManager.setMerges(merges);
    this.store.dispatch({ type: "SET_MERGED_CELLS", cells: merges });
  }

  /** 获取布局助手 */
  getLayoutHelper(): LayoutHelper<T> {
    return this.layoutHelper;
  }

  /** 获取合并单元格管理器 */
  getMergeManager(): MergeCellManager {
    return this.mergeManager;
  }

  /**
   * 总表头高度（代理到 layoutHelper）
   */
  get totalHeaderHeight(): number {
    return this.layoutHelper.totalHeaderHeight;
  }

  /**
   * 强制全量重绘
   */
  forceRender() {
    this.layoutHelper.invalidateAllCaches();
    this.dirtyManager.markFull();
    this.scheduleRender();
  }

  /**
   * 销毁
   */
  destroy() {
    if (this.frameId) {
      cancelAnimationFrame(this.frameId);
      this.frameId = 0;
    }
    this.layerManager.destroy();
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
    this.canvas = null;
    this.ctx = null;
  }

  // ============================================================
  // 状态变化 → 脏区域标记
  // ============================================================

  private onStateChanged(changedKeys: string[]) {
    const keySet = new Set(changedKeys);

    // columns 变化（包括 resize 和 拖拽排序）
    if (keySet.has("columns")) {
      // ★ 关键：如果是拖拽引起的顺序变化，需要同步回树结构
      this.layoutHelper.syncColumnNodesOrder();

      this.layoutHelper.invalidateAllCaches();
      this.layerManager.markAllDirty();
      this.scheduleRender();
      return;
    }

    // 数据变化
    if (keySet.has("processedData") || keySet.has("mergedCells") || keySet.has("expandedRowKeys")) {
      this.layoutHelper.invalidateAllCaches();
      this.dirtyManager.markFull();
      this.scheduleRender();
      return;
    }

    // 滚动
    if (keySet.has("scroll")) {
      this.layoutHelper.invalidateAllCaches();
      this.layerManager.markAllDirty();
      this.scheduleRender();
      return;
    }

    // 排序图标变化
    if (keySet.has("sortKey") || keySet.has("sortDir")) {
      this.layerManager.markDirty("content");
      this.scheduleRender();
      return;
    }

    // hover（背景由 content 层渲染器绘制，需标记 content 脏）
    if (keySet.has("hoveredRowIndex") || keySet.has("hoveredColIndex")) {
      this.layerManager.markDirty("content");
      this.scheduleRender();
      return;
    }

    // 选中（行高亮）
    if (keySet.has("selectedRowKeys")) {
      this.layerManager.markDirty("content");
      this.scheduleRender();
      return;
    }

    // 勾选（checkbox 视觉态）
    if (keySet.has("checkedRowKeys")) {
      this.layerManager.markDirty("content");
      this.scheduleRender();
      return;
    }

    // 焦点
    if (keySet.has("focusedCell")) {
      this.layerManager.markDirty("overlay");
      this.scheduleRender();
      return;
    }

    // 拖拽
    if (keySet.has("dragging")) {
      this.layerManager.markDirty("overlay");
      this.layerManager.markDirty("content");
      this.scheduleRender();
      return;
    }

    // 编辑
    if (keySet.has("editingCell") || keySet.has("editingValue")) {
      this.layerManager.markDirty("overlay");
      this.scheduleRender();
      return;
    }

    // 合计行（受控 summaryRow 或自动聚合 computedSummaryRow，绘制在 overlay 层）
    if (keySet.has("summaryRow") || keySet.has("computedSummaryRow")) {
      this.layerManager.markDirty("overlay");
      this.scheduleRender();
      return;
    }
  }

  // ============================================================
  // RAF 调度
  // ============================================================

  scheduleRender() {
    if (this.frameId) return;
    this.frameId = requestAnimationFrame(() => {
      this.frameId = 0;
      this.render();
    });
  }

  // ============================================================
  // 主渲染流程
  // ============================================================

  private render() {
    if (!this.canvas || !this.ctx) return;

    const state = this.store.getState();
    const { scroll } = state;

    if (scroll.clientWidth <= 0 || scroll.clientHeight <= 0) return;

    // --- DPR 适配 ---
    // 非整数 DPR（如 1.25）会导致 Canvas 子像素渲染，文字发虚
    // 取整到最近的整数，牺牲一点物理分辨率换取像素级清晰度
    const rawDpr = window.devicePixelRatio || 1;
    const dpr = Number.isInteger(rawDpr) ? rawDpr : Math.ceil(rawDpr);
    const canvasW = scroll.clientWidth;
    const canvasH = scroll.clientHeight;

    this.canvas.width = canvasW * dpr;
    this.canvas.height = canvasH * dpr;
    this.canvas.style.width = `${canvasW}px`;
    this.canvas.style.height = `${canvasH}px`;

    // --- 分层画布尺寸同步 ---
    this.layerManager.resize(canvasW, canvasH, dpr);

    // --- 消费脏区域 ---
    const dirtyRegions = this.dirtyManager.flush();
    const hasDirtyRegions = dirtyRegions.length > 0;

    if (hasDirtyRegions) {
      for (const region of dirtyRegions) {
        if (region.type === "full") {
          this.layerManager.markAllDirty();
          break;
        }
        if (region.type === "rows") {
          this.layerManager.markDirty("content");
        }
        if (region.type === "header") {
          this.layerManager.markDirty("content");
        }
        if (region.type === "overlay") {
          this.layerManager.markDirty("overlay");
        }
      }
    }

    // 如果没有任何层需要重绘，直接返回
    if (!this.layerManager.hasAnyDirty()) return;

    // --- 通知渲染前 ---
    this.eventBus.emit("before:render", {});

    // --- 计算布局 ---
    const layout = this.layoutHelper.getLayout(state.columns, scroll);
    const { start: rowStart, end: rowEnd } = this.viewport.getVisibleRows(scroll, state.processedData.length);
    const { start: colStart, end: colEnd } = this.viewport.getVisibleScrollCols(
      layout.scrollable,
      scroll,
      layout.leftFixedWidth
    );

    // --- 按需绘制各层 ---

    // Layer 0: 内容层
    if (this.layerManager.isDirty("content")) {
      const contentCtx = this.layerManager.getContext("content");
      this.layerManager.clear("content");

      this.bodyPainter.draw(contentCtx, state, layout, rowStart, rowEnd, colStart, colEnd);
      this.bodyPainter.drawMergedCells(contentCtx, state, layout, rowStart, rowEnd);
      this.headerPainter.draw(contentCtx, state, layout);
      this.headerPainter.drawColumnBorders(contentCtx, state, layout, rowStart, rowEnd);

      this.layerManager.markClean("content");
    }

    // Layer 1: 覆盖层
    if (this.layerManager.isDirty("overlay")) {
      const overlayCtx = this.layerManager.getContext("overlay");
      this.layerManager.clear("overlay");
      this.overlayPainter.draw(overlayCtx, state, layout);
      this.layerManager.markClean("overlay");
    }

    // --- 合成到主 Canvas ---
    const mainCtx = this.ctx;
    mainCtx.setTransform(1, 0, 0, 1, 0, 0);
    mainCtx.scale(dpr, dpr);
    this.layerManager.compose(mainCtx);

    // --- 通知渲染后 ---
    this.eventBus.emit("after:render", {});
  }

  // ============================================================
  // PainterContext 工厂
  // ============================================================

  private createPainterContext(): PainterContext<T> {
    const lh = this.layoutHelper;
    const pc: PainterContext<T> = {
      theme: this.theme,
      store: this.store,
      viewport: this.viewport,
      mergeManager: this.mergeManager,
      rendererRegistry: this.rendererRegistry,
      totalHeaderHeight: 0, // 由下方 getter 覆盖
      summaryRow: null, // 由下方 getter 覆盖

      getRowScreenY: (rowIndex, scrollTop) => lh.getRowScreenY(rowIndex, scrollTop),
      getCellScreenRect: (rowIndex, colIndex, columns, layout, scroll) =>
        lh.getCellScreenRect(rowIndex, colIndex, columns, layout, scroll),
      getColumnScreenX: (colIndex, layout, scroll, useRightEdge) =>
        lh.getColumnScreenX(colIndex, layout, scroll, useRightEdge),
      getEllipsisText: (ctx, text, maxWidth) => lh.getEllipsisText(ctx, text, maxWidth),
      findColIndex: (columns, col) => lh.findColIndex(columns, col),
      getRowKey: () => lh.getRowKey(),
      getLayout: (columns, scroll) => lh.getLayout(columns, scroll),
      getHeaderCells: () => lh.getHeaderCells(),
      getMaxHeaderDepth: () => lh.getMaxHeaderDepth(),
    };

    // 用 getter 让 totalHeaderHeight 始终反映最新值
    Object.defineProperty(pc, "totalHeaderHeight", {
      get: () => lh.totalHeaderHeight,
      enumerable: true,
    });

    // 用 getter 让 summaryRow 始终反映最新值（受控 summaryRow 优先，否则用自动聚合的 computedSummaryRow）
    Object.defineProperty(pc, "summaryRow", {
      get: () => {
        const state = this.store.getState();
        return state.summaryRow ?? state.computedSummaryRow;
      },
      enumerable: true,
    });

    return pc;
  }
}
