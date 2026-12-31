// dom/TableDOM.ts
// 框架无关的 DOM 装配层：负责创建 canvas、滚动容器、绑定事件、坐标计算。
// 编辑态 input / 筛选行控件等"框架相关"的部分，通过接口由适配层注入。

import { TableCore } from "../core/TableCore";
import { CellPosition, TableState } from "../core/types";
import { TableTheme } from "../theme/ThemeManager";

/**
 * 编辑态编辑器接口。
 * 由适配层（React/Vue）实现，负责渲染具体的编辑控件。
 */
export interface CellEditorHost {
  /** 显示编辑器并定位到指定单元格 */
  show(cell: CellPosition, value: string, rect: EditorRect): void;
  /** 隐藏编辑器 */
  hide(): void;
  /** 编辑器是否可见 */
  isVisible(): boolean;
}

/** 编辑器定位矩形（屏幕坐标） */
export interface EditorRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TableDOMOptions<T extends Record<string, any>> {
  core: TableCore<T>;
  theme: TableTheme;
  /** 编辑态编辑器宿主（由适配层注入） */
  editorHost?: CellEditorHost;
  /** 表头深度（多级表头） */
  headerDepth?: number;
  /** 是否显示筛选行 */
  showFilterRow?: boolean;
  /** 筛选行高度 */
  filterRowHeight?: number;
}

/**
 * 框架无关的 DOM 装配层。
 *
 * 职责：
 * 1. mount()：创建 canvas、滚动容器、撑开元素，绑定 ResizeObserver/scroll
 * 2. 计算编辑态 input 的屏幕坐标（updateEditorPosition）
 * 3. 管理筛选行容器高度
 * 4. destroy()：清理所有监听和 DOM
 *
 * 不负责：编辑控件/筛选控件的具体渲染（由适配层通过 editorHost 注入）。
 */
export class TableDOM<T extends Record<string, any>> {
  private options: TableDOMOptions<T>;
  private core: TableCore<T>;
  private theme: TableTheme;

  private container: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private scrollContainer: HTMLDivElement | null = null;
  private spacer: HTMLDivElement | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private unsubScroll: (() => void) | null = null;
  private unsubState: (() => void) | null = null;

  private headerDepth: number;
  private showFilterRow: boolean;
  private filterRowHeight: number;

  constructor(options: TableDOMOptions<T>) {
    this.options = options;
    this.core = options.core;
    this.theme = options.theme;
    this.headerDepth = options.headerDepth ?? 1;
    this.showFilterRow = options.showFilterRow ?? false;
    this.filterRowHeight = options.filterRowHeight ?? 32;
  }

  /**
   * 挂载到容器。创建 canvas + 滚动容器结构，绑定事件。
   */
  mount(container: HTMLDivElement) {
    this.container = container;

    // 创建 canvas
    this.canvas = document.createElement("canvas");
    this.canvas.style.position = "absolute";
    this.canvas.style.top = "0";
    this.canvas.style.left = "0";
    this.canvas.style.pointerEvents = "none";
    this.canvas.style.zIndex = "2";
    container.appendChild(this.canvas);

    // 创建滚动容器
    const scrollContainer = document.createElement("div");
    scrollContainer.style.width = "100%";
    scrollContainer.style.height = "100%";
    scrollContainer.style.overflow = "auto";
    scrollContainer.style.outline = "none";
    scrollContainer.style.position = "relative";
    scrollContainer.style.zIndex = "1";
    scrollContainer.tabIndex = 0;
    container.appendChild(scrollContainer);
    this.scrollContainer = scrollContainer;

    // 撑开元素
    this.spacer = document.createElement("div");
    scrollContainer.appendChild(this.spacer);

    // 绑定核心引擎
    this.core.mount(scrollContainer, this.canvas);

    // 设置筛选行高度（数据区下移）
    if (this.showFilterRow) {
      this.core.renderEngine.getLayoutHelper().setFilterRowHeight(this.filterRowHeight);
    }

    // 绑定滚动（同步给核心）
    this.unsubScroll = this.bindScroll(scrollContainer);

    // 绑定 ResizeObserver
    this.resizeObserver = new ResizeObserver(() => {
      const { scrollTop, scrollLeft, clientWidth, clientHeight } = scrollContainer;
      if (clientWidth > 0 && clientHeight > 0) {
        this.core.store.dispatch({
          type: "SET_SCROLL",
          scroll: { scrollTop, scrollLeft, clientWidth, clientHeight },
        });
      }
    });
    this.resizeObserver.observe(scrollContainer);

    // 订阅状态变化，更新编辑态位置 + 撑开元素尺寸
    this.unsubState = this.core.on("state:changed", ({ nextState }) => {
      this.updateEditorPosition(nextState);
      this.updateSpacer(nextState);
    });

    // 初始同步
    this.updateSpacer(this.core.getState());

    // 主动同步一次 scroll（确保初始 clientWidth/clientHeight 正确，
    // 避免 ResizeObserver 首次回调未触发时 layout 无法同步）。
    // 用 requestAnimationFrame 延迟到布局完成后执行。
    requestAnimationFrame(() => {
      this.syncScroll();
    });
  }

  /**
   * 主动同步滚动状态到核心。
   */
  private syncScroll() {
    const scrollContainer = this.scrollContainer;
    if (!scrollContainer) return;
    const { scrollTop, scrollLeft, clientWidth, clientHeight } = scrollContainer;
    if (clientWidth > 0 && clientHeight > 0) {
      this.core.store.dispatch({
        type: "SET_SCROLL",
        scroll: { scrollTop, scrollLeft, clientWidth, clientHeight },
      });
    }
  }

  private bindScroll(scrollContainer: HTMLDivElement): () => void {
    const onScroll = () => {
      const { scrollTop, scrollLeft, clientWidth, clientHeight } = scrollContainer;
      this.core.store.dispatch({
        type: "SET_SCROLL",
        scroll: { scrollTop, scrollLeft, clientWidth, clientHeight },
      });
    };
    scrollContainer.addEventListener("scroll", onScroll);
    return () => scrollContainer.removeEventListener("scroll", onScroll);
  }

  /**
   * 更新撑开元素尺寸（决定滚动范围）。
   */
  private updateSpacer(state: TableState<T>) {
    if (!this.spacer) return;
    const totalWidth = state.columns.reduce((sum, col) => sum + (col.width || 0), 0);
    // 用 layoutHelper.totalHeaderHeight（含筛选行高度），确保最后一行能完整滚动到视口内
    const headerH = this.core.renderEngine.getLayoutHelper().totalHeaderHeight;
    let totalHeight = state.processedData.length * this.theme.rowHeight + headerH;
    if (state.summaryRow || state.computedSummaryRow) {
      totalHeight += this.theme.rowHeight;
    }
    this.spacer.style.width = `${Math.max(totalWidth, 1)}px`;
    this.spacer.style.height = `${Math.max(totalHeight, 1)}px`;
  }

  /**
   * 计算编辑态单元格的屏幕坐标，并通知 editorHost 定位。
   */
  private updateEditorPosition(state: TableState<T>) {
    const host = this.options.editorHost;
    if (!host) return;

    const { editingCell, columns, scroll } = state;
    if (!editingCell) {
      host.hide();
      return;
    }

    const { rowIndex, colIndex } = editingCell;
    if (colIndex < 0 || colIndex >= columns.length) {
      host.hide();
      return;
    }

    const col = columns[colIndex];
    const headerHeight = this.theme.headerHeight * this.headerDepth;

    // 计算 X
    let x = 0;
    if (col.fixed === "left") {
      for (const c of columns) {
        if (c.key === col.key) break;
        if (c.fixed === "left") x += c.width || 0;
      }
    } else {
      const fixedWidth = columns.filter((c) => c.fixed === "left").reduce((s, c) => s + (c.width || 0), 0);
      x = fixedWidth;
      for (const c of columns) {
        if (c.fixed) continue;
        if (c.key === col.key) break;
        x += c.width || 0;
      }
      x -= scroll.scrollLeft;
    }

    // 计算 Y
    const y = rowIndex * this.theme.rowHeight - scroll.scrollTop + headerHeight;

    host.show({ rowIndex, colIndex }, state.editingValue, {
      x,
      y,
      width: col.width || 100,
      height: this.theme.rowHeight,
    });
  }

  /**
   * 获取滚动容器（供适配层绑定筛选行等）。
   */
  getScrollContainer(): HTMLDivElement | null {
    return this.scrollContainer;
  }

  /**
   * 获取 canvas 元素。
   */
  getCanvas(): HTMLCanvasElement | null {
    return this.canvas;
  }

  /**
   * 销毁，清理所有监听和 DOM。
   */
  destroy() {
    this.unsubState?.();
    this.unsubState = null;
    this.unsubScroll?.();
    this.unsubScroll = null;
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.core.destroy();

    // 移除挂载的 DOM
    if (this.container) {
      this.container.innerHTML = "";
    }
    this.container = null;
    this.canvas = null;
    this.scrollContainer = null;
    this.spacer = null;
  }
}
