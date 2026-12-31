// core/TableCore.ts

import { HitTest } from "../interaction/HitTest";
import { MouseHandler } from "../interaction/MouseHandler";
import { Plugin, PluginContext } from "../plugins/Plugin";
import { PluginManager } from "../plugins/PluginManager";
import { CellRenderer, RendererRegistry } from "../render";
import { RenderEngine } from "../render/RenderEngine";
import { Viewport } from "../render/Viewport";
import { defaultTheme } from "../theme/defaultTheme";
import { TableTheme } from "../theme/ThemeManager";
import { EventBus, TableEventPayload, TableEventType } from "./EventBus";
import { StateStore } from "./StateStore";
import { Column, ColumnNode, MergeCell } from "./types";

export interface TableCoreConfig<T extends Record<string, any>> {
  rowKey: string;
  columns: Column<T>[];
  data: T[];
  theme?: Partial<TableTheme>;
  plugins?: Plugin<T>[];
  /** 自定义渲染器注册表：{ 渲染器名: 渲染器实例 }，构造时注册，列上用 renderer: 名字 引用 */
  renderers?: Record<string, CellRenderer>;
}

/** 外部 props 同步载荷（适配层 update 时传入，undefined 的字段跳过） */
export interface TableCoreUpdate<T extends Record<string, any>> {
  data?: T[];
  columns?: Column<T>[];
  columnNodes?: ColumnNode<T>[];
  theme?: Partial<TableTheme>;
  mergedCells?: MergeCell[];
  summaryRow?: Record<string, any> | null;
}

export class TableCore<T extends Record<string, any>> {
  readonly eventBus: EventBus;
  readonly store: StateStore<T>;
  readonly renderEngine: RenderEngine<T>;
  readonly rendererRegistry: RendererRegistry;

  private mouseHandler: MouseHandler<T>;
  private pluginManager: PluginManager<T>;
  private viewport: Viewport;
  private hitTest: HitTest<T>;
  private theme: TableTheme;

  private container: HTMLDivElement | null = null;
  private canvas: HTMLCanvasElement | null = null;

  constructor(config: TableCoreConfig<T>) {
    this.theme = { ...defaultTheme, ...config.theme };

    // 1. 基础设施
    this.eventBus = new EventBus();
    this.store = new StateStore<T>({
      rowKey: config.rowKey,
      eventBus: this.eventBus,
    });
    this.rendererRegistry = new RendererRegistry();
    // 注册自定义渲染器（渲染引擎创建前就绪）
    if (config.renderers) {
      for (const [name, renderer] of Object.entries(config.renderers)) {
        this.rendererRegistry.register(name, renderer);
      }
    }
    this.viewport = new Viewport(this.theme.headerHeight, this.theme.rowHeight);
    this.hitTest = new HitTest<T>();

    // 2. 渲染引擎
    this.renderEngine = new RenderEngine<T>(this.store, this.eventBus, this.rendererRegistry, this.theme);

    // 注入合并单元格管理器到命中测试（用于点击合并单元格时归一化到起始格）
    this.hitTest.setMergeManager(this.renderEngine.getMergeManager());
    // 注入表头单元格获取方法（用于自定义表头命中区域判断）
    this.hitTest.setGetHeaderCells(() => this.renderEngine.getLayoutHelper().getHeaderCells());

    // 3. 鼠标处理器
    this.mouseHandler = new MouseHandler<T>(this.eventBus, this.store, this.hitTest, this.theme, this.viewport);

    // 4. 插件管理器 + 安装插件
    // 必须在数据初始化之前：插件（如 TreePlugin）会在 install 时注册语义处理器，
    // 初始化数据的管线才能一次跑对（否则树形数据会先被内置平铺管线错误处理）。
    const pluginContext: PluginContext<T> = {
      eventBus: this.eventBus,
      store: this.store,
      renderEngine: this.renderEngine,
      getContainer: () => this.container,
      getCanvas: () => this.canvas,
    };
    this.pluginManager = new PluginManager<T>(pluginContext);
    if (config.plugins) {
      for (const plugin of config.plugins) {
        this.pluginManager.use(plugin);
      }
    }

    // 5. 初始化数据（此时插件已装好，语义处理器已注册，管线一次跑对）
    this.store.batch(() => {
      this.store.dispatch({ type: "SET_COLUMNS", columns: this.normalizeColumnsOrder(config.columns) });
      this.store.dispatch({ type: "SET_DATA", data: config.data });
    });

    // 6. 监听状态变化，同步布局给 MouseHandler
    this.eventBus.on("state:changed", ({ changedKeys }) => {
      if (changedKeys.includes("columns") || changedKeys.includes("scroll") || changedKeys.includes("processedData")) {
        this.syncLayout();
      }
    });
  }

  /**
   * 获取当前实际的表头总高度（考虑多级表头）
   */
  getHeaderHeight(): number {
    return this.renderEngine.totalHeaderHeight;
  }

  /**
   * 同步布局 + 表头高度给 MouseHandler
   */
  private syncLayout() {
    const state = this.store.getState();
    if (state.scroll.clientWidth > 0) {
      const layout = this.viewport.computeColumnLayout(state.columns, state.scroll);
      this.mouseHandler.setLayout(layout);
      this.mouseHandler.setHeaderHeight(this.getHeaderHeight());
    }
  }

  /**
   * 挂载到 DOM
   */
  mount(container: HTMLDivElement, canvas: HTMLCanvasElement) {
    this.container = container;
    this.canvas = canvas;

    this.renderEngine.setCanvas(canvas);
    this.mouseHandler.bind(container);

    container.addEventListener("scroll", this.onScroll);

    const { scrollTop, scrollLeft, clientWidth, clientHeight } = container;
    this.store.dispatch({
      type: "SET_SCROLL",
      scroll: { scrollTop, scrollLeft, clientWidth, clientHeight },
    });

    this.syncLayout();
  }

  private onScroll = () => {
    if (!this.container) return;
    const { scrollTop, scrollLeft, clientWidth, clientHeight } = this.container;
    this.store.dispatch({
      type: "SET_SCROLL",
      scroll: { scrollTop, scrollLeft, clientWidth, clientHeight },
    });
  };

  // ======== 公共 API ========

  setData(data: T[]) {
    this.store.dispatch({ type: "SET_DATA", data });
  }

  /** 勾选指定行（checkbox 勾选态，独立于行选中） */
  setCheckedRowKeys(keys: any[]) {
    this.store.dispatch({ type: "CHECK_ALL", rowKeys: keys });
  }

  /** 清空全部勾选 */
  clearCheckedRowKeys() {
    this.store.dispatch({ type: "CLEAR_CHECK" });
  }

  /** 获取选中行的 key 数组（行选中态） */
  getSelectedRowKeys(): any[] {
    return Array.from(this.store.getState().selectedRowKeys);
  }

  /** 获取选中行的行对象数组（按原始数据顺序） */
  getSelectedRows(): T[] {
    const keys = this.store.getState().selectedRowKeys;
    const rowKey = this.store.getConfig().rowKey;
    return this.store.getState().rawData.filter((row) => keys.has(row[rowKey]));
  }

  /** 清空行选中 */
  clearSelection() {
    this.store.dispatch({ type: "CLEAR_SELECT" });
  }

  setColumns(columns: Column<T>[]) {
    this.store.dispatch({ type: "SET_COLUMNS", columns: this.normalizeColumnsOrder(columns) });
    this.syncLayout();
  }

  /**
   * 按 fixed 归一化列顺序：left 固定 → 无固定 → right 固定（稳定排序）。
   * 与 LayoutHelper.setColumnNodes 的归一化保持一致，
   * 保证 state.columns 的索引顺序 = 视觉顺序（固定列分桶后的顺序）。
   *
   * 已有序时返回原引用（引用守卫语义：update 的 columns 引用比较依赖此行为）。
   */
  private normalizeColumnsOrder(columns: Column<T>[]): Column<T>[] {
    let needSort = false;
    let prevRank = -1;
    for (const c of columns) {
      const r = c.fixed === "left" ? 0 : c.fixed === "right" ? 2 : 1;
      if (r < prevRank) {
        needSort = true;
        break;
      }
      prevRank = r;
    }
    if (!needSort) return columns;

    const rank = (c: Column<T>) => (c.fixed === "left" ? 0 : c.fixed === "right" ? 2 : 1);
    return [...columns].sort((a, b) => rank(a) - rank(b));
  }

  setTheme(theme: Partial<TableTheme>) {
    this.theme = { ...defaultTheme, ...theme };
    this.renderEngine.setTheme(this.theme);
    this.mouseHandler.setTheme(this.theme);
    this.viewport = new Viewport(this.theme.headerHeight, this.theme.rowHeight);
    this.syncLayout();
  }

  registerRenderer(name: string, renderer: any) {
    this.rendererRegistry.register(name, renderer);
  }

  use(plugin: Plugin<T>) {
    this.pluginManager.use(plugin);
    return this;
  }

  getState() {
    return this.store.getState();
  }

  /**
   * 统一同步外部 props。内部 diff 后调用对应 setter，避免无效更新。
   *
   * data/columns 做引用相等守卫：适配层首次 update 传入的通常与构造时是同一引用，
   * 跳过可避免数据管线重复执行（构造初始化已跑过一次）。
   * 注意守卫是引用级比较——使用方应以不可变方式更新数据（传新数组），原地 mutation 不会被感知。
   */
  update(props: TableCoreUpdate<T>) {
    const state = this.store.getState();
    if (props.data !== undefined && props.data !== state.rawData) {
      this.setData(props.data);
    }
    if (props.columns !== undefined && props.columns !== state.columns) {
      this.setColumns(props.columns);
    }
    if (props.columnNodes !== undefined) {
      this.renderEngine.setColumnNodes(props.columnNodes);
    }
    if (props.theme !== undefined) {
      this.setTheme(props.theme);
    }
    if (props.mergedCells !== undefined) {
      this.renderEngine.setMergedCells(props.mergedCells);
    }
    // 引用守卫：归一化后与当前值比较，未变时跳过，避免每次 update 都产生冗余通知。
    // 注意 undefined 语义是"清除"（归一化为 null），不能跳过。
    const nextSummaryRow = props.summaryRow ?? null;
    if (nextSummaryRow !== state.summaryRow) {
      this.store.dispatch({
        type: "SET_SUMMARY_ROW",
        summaryRow: nextSummaryRow,
      });
    }
  }

  on<K extends TableEventType>(type: K, handler: (payload: TableEventPayload[K]) => void): () => void {
    return this.eventBus.on(type, handler);
  }

  destroy() {
    this.pluginManager.destroyAll();
    this.mouseHandler.destroy();
    this.renderEngine.destroy();
    this.eventBus.clear();
    this.container?.removeEventListener("scroll", this.onScroll);
    this.container = null;
    this.canvas = null;
  }
}
