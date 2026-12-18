import React, { useEffect, useRef, useState } from "react";

// ============================================================================
// 1. 简易 Canvas 表格引擎的 8 种设计模式实现
// ============================================================================

// ----------------------------------------------------------------------------
// [Pattern 1] 观察者模式 (Observer Pattern) - EventBus
// ----------------------------------------------------------------------------
class MiniEventBus {
  private listeners: Record<string, Fn[]> = {};

  on(event: string, fn: Fn) {
    (this.listeners[event] ||= []).push(fn);
    return () => {
      this.listeners[event] = this.listeners[event].filter((f) => f !== fn);
    };
  }

  emit(event: string, data?: any) {
    this.listeners[event]?.forEach((fn) => fn(data));
  }
}

// ----------------------------------------------------------------------------
// [Pattern 2] 命令模式 (Command Pattern) - Action & Reducer Dispatcher
// ----------------------------------------------------------------------------
interface MiniAction {
  type: string;
  payload?: any;
}

interface TableState {
  sortKey: string | null;
  sortDir: "asc" | "desc" | null;
  hoveredCell: { r: number; c: number } | null;
  data: any[];
}

class MiniStateStore {
  private state: TableState = {
    sortKey: null,
    sortDir: null,
    hoveredCell: null,
    data: [],
  };

  constructor(
    private eventBus: MiniEventBus,
    private log: (msg: string) => void
  ) {}

  getState() {
    return this.state;
  }

  dispatch(action: MiniAction) {
    this.log(`[Command] Dispatching action: "${action.type}" with payload: ${JSON.stringify(action.payload)}`);

    switch (action.type) {
      case "SET_DATA":
        this.state.data = action.payload;
        break;
      case "SET_SORT":
        if (this.state.sortKey === action.payload) {
          this.state.sortDir = this.state.sortDir === "asc" ? "desc" : this.state.sortDir === "desc" ? null : "asc";
          if (!this.state.sortDir) this.state.sortKey = null;
        } else {
          this.state.sortKey = action.payload;
          this.state.sortDir = "asc";
        }
        // 简单排序数据
        if (this.state.sortKey && this.state.sortDir) {
          const key = this.state.sortKey;
          const dir = this.state.sortDir === "asc" ? 1 : -1;
          this.state.data.sort((a, b) => (a[key] > b[key] ? dir : -dir));
        } else {
          this.state.data.sort((a, b) => a.id - b.id);
        }
        break;
      case "SET_HOVER":
        this.state.hoveredCell = action.payload;
        break;
      default:
        break;
    }

    // 观察者模式：派发状态变更通知
    this.eventBus.emit("state:changed", this.state);
  }
}

// ----------------------------------------------------------------------------
// [Pattern 3] 策略模式 (Strategy Pattern) - 单元格绘制策略
// ----------------------------------------------------------------------------
interface CellRenderer {
  render(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, val: any, isHovered: boolean): void;
}

class TextRenderer implements CellRenderer {
  render(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, val: any, isHovered: boolean) {
    ctx.fillStyle = isHovered ? "#3b82f6" : "#f1f5f9";
    ctx.font = "14px Inter, system-ui, sans-serif";
    ctx.fillText(String(val), x + 12, y + 24);
  }
}

class LinkRenderer implements CellRenderer {
  render(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, val: any, isHovered: boolean) {
    ctx.fillStyle = isHovered ? "#60a5fa" : "#38bdf8";
    ctx.font = "bold 14px Inter, system-ui, sans-serif";
    ctx.fillText(String(val), x + 12, y + 24);

    // 绘制下划线
    ctx.strokeStyle = isHovered ? "#60a5fa" : "#38bdf8";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 28);
    const textWidth = ctx.measureText(String(val)).width;
    ctx.lineTo(x + 12 + textWidth, y + 28);
    ctx.stroke();
  }
}

// ----------------------------------------------------------------------------
// [Pattern 4] 注册表模式 (Registry Pattern) - 单元格渲染器注册
// ----------------------------------------------------------------------------
class RendererRegistry {
  private registry = new Map<string, CellRenderer>();

  constructor(private log: (msg: string) => void) {}

  register(type: string, renderer: CellRenderer) {
    this.log(`[Registry] Registered cell renderer for type: "${type}"`);
    this.registry.set(type, renderer);
  }

  get(type: string): CellRenderer {
    return this.registry.get(type) || this.registry.get("text")!;
  }
}

// ----------------------------------------------------------------------------
// [Pattern 5] 组合模式 (Composite Pattern) - 多级表头树状解析
// ----------------------------------------------------------------------------
interface ColumnComposite {
  key: string;
  title: string;
  type?: string;
  children?: ColumnComposite[];
}

class ColumnResolver {
  constructor(private log: (msg: string) => void) {}

  // 递归解析树形表头结构到叶子节点，完成整体与局部的统一处理
  resolveLeafColumns(cols: ColumnComposite[]): ColumnComposite[] {
    const leafColumns: ColumnComposite[] = [];
    const traverse = (col: ColumnComposite) => {
      if (col.children && col.children.length > 0) {
        col.children.forEach(traverse);
      } else {
        leafColumns.push(col);
      }
    };
    cols.forEach(traverse);
    this.log(`[Composite] Resolver flattened tree-like header. Leaves: ${leafColumns.map((c) => c.key).join(", ")}`);
    return leafColumns;
  }
}

// ----------------------------------------------------------------------------
// [Pattern 6] 享元模式 (Flyweight Pattern) - 字符宽度与状态计算共享缓存
// ----------------------------------------------------------------------------
class TextWidthCache {
  private cache = new Map<string, number>();

  constructor(private log: (msg: string) => void) {}

  measure(ctx: CanvasRenderingContext2D, text: string): number {
    if (this.cache.has(text)) {
      this.log(`[Flyweight] Cache Hit for text width: "${text}"`);
      return this.cache.get(text)!;
    }
    const w = ctx.measureText(text).width;
    this.cache.set(text, w);
    this.log(`[Flyweight] Cache Miss for text width: "${text}". Calculated: ${w.toFixed(1)}px`);
    return w;
  }
}

// ----------------------------------------------------------------------------
// [Pattern 7] 中介者模式 (Mediator Pattern) - TableCore 核心控制器
// ----------------------------------------------------------------------------
class MiniTableCore {
  eventBus = new MiniEventBus();
  store: MiniStateStore;
  registry: RendererRegistry;
  resolver: ColumnResolver;
  widthCache: TextWidthCache;

  private leafColumns: ColumnComposite[] = [];
  private canvas: HTMLCanvasElement | null = null;
  private ctx: CanvasRenderingContext2D | null = null;

  constructor(private log: (msg: string) => void) {
    this.log("[Mediator] TableCore is being created as Mediator.");
    this.store = new MiniStateStore(this.eventBus, log);
    this.registry = new RendererRegistry(log);
    this.resolver = new ColumnResolver(log);
    this.widthCache = new TextWidthCache(log);

    // 注册基础渲染器（策略模式）
    this.registry.register("text", new TextRenderer());
    this.registry.register("link", new LinkRenderer());

    // 观察者模式：监听状态变化并触发重绘
    this.eventBus.on("state:changed", () => {
      this.log("[Observer] State changed. Mediator triggers Canvas Repaint.");
      this.paint();
    });
  }

  setColumns(cols: ColumnComposite[]) {
    this.leafColumns = this.resolver.resolveLeafColumns(cols);
    this.paint();
  }

  bindCanvas(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.paint();
  }

  paint() {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    // 清空画布
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 背景背景
    ctx.fillStyle = "#0f172a";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const rowHeight = 40;
    const colWidth = 130;
    const state = this.store.getState();

    // 1. 绘制表头 (Header)
    ctx.fillStyle = "#1e293b";
    ctx.fillRect(0, 0, canvas.width, rowHeight);

    this.leafColumns.forEach((col, cIndex) => {
      const x = cIndex * colWidth;

      // 绘制排序小三角
      let headerText = col.title;
      if (state.sortKey === col.key) {
        headerText += state.sortDir === "asc" ? " ▲" : " ▼";
      }

      ctx.fillStyle = "#94a3b8";
      ctx.font = "bold 13px Inter, system-ui, sans-serif";
      ctx.fillText(headerText, x + 12, 25);

      // 分割线
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x + colWidth, 0);
      ctx.lineTo(x + colWidth, canvas.height);
      ctx.stroke();
    });

    ctx.beginPath();
    ctx.moveTo(0, rowHeight);
    ctx.lineTo(canvas.width, rowHeight);
    ctx.stroke();

    // 2. 绘制表体数据行 (Body)
    state.data.forEach((row, rIndex) => {
      const y = rowHeight + rIndex * rowHeight;

      // 绘制行背景
      const isRowHovered = state.hoveredCell?.r === rIndex;
      ctx.fillStyle = isRowHovered ? "#1e293b" : rIndex % 2 === 0 ? "#0f172a" : "#131c2e";
      ctx.fillRect(0, y, canvas.width, rowHeight);

      this.leafColumns.forEach((col, cIndex) => {
        const x = cIndex * colWidth;
        const value = row[col.key];
        const isCellHovered = state.hoveredCell?.r === rIndex && state.hoveredCell?.c === cIndex;

        // 使用策略模式动态获取渲染器渲染
        const rendererType = col.type || "text";
        const renderer = this.registry.get(rendererType);
        renderer.render(ctx, x, y, colWidth, rowHeight, value, isCellHovered);

        // 使用享元模式缓存字符串测宽，并打印日志
        if (typeof value === "string") {
          this.widthCache.measure(ctx, value);
        }
      });

      // 行分割线
      ctx.strokeStyle = "#1e293b";
      ctx.beginPath();
      ctx.moveTo(0, y + rowHeight);
      ctx.lineTo(canvas.width, y + rowHeight);
      ctx.stroke();
    });
  }

  handleMouseMove(evt: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;

    const rowHeight = 40;
    const colWidth = 130;

    if (y < rowHeight) {
      // 移动在表头区
      this.store.dispatch({ type: "SET_HOVER", payload: null });
      return;
    }

    const rIndex = Math.floor((y - rowHeight) / rowHeight);
    const cIndex = Math.floor(x / colWidth);

    if (rIndex >= 0 && rIndex < this.store.getState().data.length && cIndex >= 0 && cIndex < this.leafColumns.length) {
      const curr = this.store.getState().hoveredCell;
      if (!curr || curr.r !== rIndex || curr.c !== cIndex) {
        this.store.dispatch({ type: "SET_HOVER", payload: { r: rIndex, c: cIndex } });
      }
    }
  }

  handleMouseLeave() {
    this.store.dispatch({ type: "SET_HOVER", payload: null });
  }

  handleMouseClick(evt: React.MouseEvent<HTMLCanvasElement>) {
    const canvas = this.canvas;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;

    const rowHeight = 40;
    const colWidth = 130;

    // 点击表头排序
    if (y < rowHeight) {
      const cIndex = Math.floor(x / colWidth);
      if (cIndex >= 0 && cIndex < this.leafColumns.length) {
        const col = this.leafColumns[cIndex];
        this.store.dispatch({ type: "SET_SORT", payload: col.key });
      }
    }
  }
}

// ============================================================================
// 2. [Pattern 8] 外观模式 (Facade Pattern) - React UI 交互与渲染面板
// ============================================================================

export function DesignPatternsDemo() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [logs, setLogs] = useState<string[]>([]);
  const [selectedPattern, setSelectedPattern] = useState<string>("Facade");

  // 添加日志函数
  const addLog = (msg: string) => {
    setLogs((prev) => [msg, ...prev.slice(0, 50)]);
  };

  // 通过中介者实例化表格核心
  const coreRef = useRef<MiniTableCore | null>(null);
  if (!coreRef.current) {
    coreRef.current = new MiniTableCore(addLog);
  }
  const core = coreRef.current;

  // 初始化假数据和列
  useEffect(() => {
    addLog("[Facade] Component mounted. Initializing MiniTableCore and data.");

    // 多级表头树形结构（体现组合模式）
    const columnTree: ColumnComposite[] = [
      { key: "id", title: "编号" },
      {
        key: "info",
        title: "用户信息",
        children: [
          { key: "name", title: "姓名", type: "text" },
          { key: "website", title: "个人主页", type: "link" },
        ],
      },
    ];

    const initialData = [
      { id: 1, name: "Alice", website: "alice.dev" },
      { id: 2, name: "Bob", website: "bob.sh" },
      { id: 3, name: "Charlie", website: "charlie.io" },
    ];

    core.store.dispatch({ type: "SET_DATA", payload: initialData });
    core.setColumns(columnTree);

    if (canvasRef.current) {
      core.bindCanvas(canvasRef.current);
    }
  }, [core]);

  // 各设计模式详细介绍及代码段
  const patternDetails: Record<
    string,
    { title: string; desc: string; code: string; actionText?: string; action?: () => void }
  > = {
    Facade: {
      title: "外观模式 (Facade Pattern)",
      desc: "【作用】为复杂的底层 Canvas 渲染和事件总线提供一个干净易用的 React 接口（组件包装）。使用者无需接触复杂的绘制流程或事件处理器，只需引入 `<DesignPatternsDemo />` 即可。",
      code: `// Facade 外观：包装底层的复杂调用，提供极简的接口
export function DesignPatternsDemo() {
  const core = useRef(new MiniTableCore(addLog)).current;

  useEffect(() => {
    core.setColumns(columnTree);
    core.bindCanvas(canvasRef.current);
  }, []);

  return <canvas ref={canvasRef} />;
}`,
    },
    Mediator: {
      title: "中介者模式 (Mediator Pattern)",
      desc: "【作用】`MiniTableCore` 作为中介者协调核心事件、状态仓储、渲染器注册和树解析，消除了多对多的强耦合。组件状态变更时只需告知中介者，由中介者派发绘制动作。",
      code: `// Mediator 中介者：负责组装所有子模块并调度它们的通信
class MiniTableCore {
  eventBus = new MiniEventBus();
  store = new MiniStateStore(this.eventBus);
  registry = new RendererRegistry();

  paint() {
    // 协调 store 里的数据和 registry 里的策略，绘制到画布
    const renderer = this.registry.get(col.type);
    renderer.render(ctx, ...);
  }
}`,
      actionText: "触发一次中介者重绘 (TableCore.paint)",
      action: () => {
        addLog("[Interactive] Triggered paint through Mediator.");
        core.paint();
      },
    },
    Observer: {
      title: "观察者模式 (Observer Pattern)",
      desc: "【作用】利用 `MiniEventBus` 实现发布/订阅。当用户操作使得 `StateStore` 状态更新后，派发 `state:changed` 事件。渲染引擎和 React 层通过订阅该事件，在接收到通知后执行对应的重绘和 DOM 位置更新。",
      code: `// Observer 观察者：发布/订阅模式解耦状态改变与渲染视图
class MiniEventBus {
  private listeners: Record<string, Function[]> = {};
  on(event: string, fn: Function) { ... }
  emit(event: string, data?: any) { ... }
}

// 核心内订阅事件
this.eventBus.on("state:changed", () => {
  this.paint();
});`,
      actionText: "手动派发 state:changed 订阅事件",
      action: () => {
        addLog("[Interactive] Publishing 'state:changed' event to EventBus.");
        core.eventBus.emit("state:changed", core.store.getState());
      },
    },
    Command: {
      title: "命令模式 (Command Pattern)",
      desc: "【作用】把所有的表格修改操作（如排序、悬浮）包装为统一结构的 Action 命令对象。通过统一入口 `dispatch(action)` 派发。系统可以通过拦截 Action 实现撤销/重做、批量更新或日志审计。",
      code: `// Command 命令模式：统一的 Action 命令结构与分发入口
interface MiniAction {
  type: string;
  payload?: any;
}

class MiniStateStore {
  dispatch(action: MiniAction) {
    // 集中处理状态命令，改变 state
    switch (action.type) {
      case "SET_SORT": ...
    }
  }
}`,
      actionText: "派发一个排序 Command (按“姓名”排序)",
      action: () => {
        addLog("[Interactive] Executing Sort Command via dispatch.");
        core.store.dispatch({ type: "SET_SORT", payload: "name" });
      },
    },
    Strategy: {
      title: "策略模式 (Strategy Pattern)",
      desc: "【作用】抽象出 `CellRenderer` 接口。不同的列（如普通文本列和链接超链接列）可以拥有自己独立的绘制逻辑（策略）。表格在渲染过程中只需动态应用对应的绘制策略，方便后续增加按钮、进度条等渲染策略。",
      code: `// Strategy 策略模式：定义一组渲染算法，它们可以相互替换
interface CellRenderer {
  render(ctx, x, y, w, h, val, isHovered): void;
}

class TextRenderer implements CellRenderer { ... }
class LinkRenderer implements CellRenderer { ... }`,
      actionText: "修改“个人主页”列的渲染策略为“普通文本”",
      action: () => {
        addLog("[Interactive] Hot-swap Strategy: Replacing 'link' renderer with TextRenderer.");
        core.registry.register("link", new TextRenderer());
        core.paint();
      },
    },
    Registry: {
      title: "注册表模式 (Registry Pattern)",
      desc: "【作用】通过 `RendererRegistry` 提供集中管理所有单元格渲染器（策略）的容器。策略模式可以通过注册表实现动态注册和全局按键索引检索，提供良好的解耦架构。",
      code: `// Registry 注册表：将多变的策略集中托管，支持动态注册
class RendererRegistry {
  private registry = new Map<string, CellRenderer>();
  register(type, renderer) { ... }
  get(type) { ... }
}`,
      actionText: "在注册表中重新注册恢复“个人主页”为“链接策略”",
      action: () => {
        addLog("[Interactive] Registering LinkRenderer back to registry.");
        core.registry.register("link", new LinkRenderer());
        core.paint();
      },
    },
    Composite: {
      title: "组合模式 (Composite Pattern)",
      desc: "【作用】表格列通常存在“组”的概念（树形多级表头）。组合模式把叶子列和表头分组通过树形统一表达。`ColumnResolver` 可以递归将树形表头解析展平成一维的叶子列，使得上层消费不用关心是组表头还是普通列。",
      code: `// Composite 组合模式：将树形层级结构打平或统一对待
interface ColumnComposite {
  key: string;
  title: string;
  children?: ColumnComposite[]; // 包含子列，形成组合结构
}

class ColumnResolver {
  resolveLeafColumns(cols: ColumnComposite[]): ColumnComposite[] {
    // 递归获取所有叶子，统一进行渲染布局
  }
}`,
      actionText: "利用解析器重新扁平化嵌套列结构",
      action: () => {
        const nestedCols = [
          { key: "id", title: "编号" },
          {
            key: "info",
            title: "用户信息",
            children: [
              { key: "name", title: "姓名" },
              { key: "website", title: "个人主页" },
            ],
          },
        ];
        addLog("[Interactive] Composite Resolver flattening tree structure...");
        core.resolver.resolveLeafColumns(nestedCols);
      },
    },
    Flyweight: {
      title: "享元模式 (Flyweight Pattern)",
      desc: "【作用】Canvas 绘制中最耗时的操作之一是 `measureText`。享元模式利用 `TextWidthCache` 缓存已测量的文本大小，避免多行重复文本（如姓名或相同状态文本）频繁对 Canvas 引擎产生计算开销。",
      code: `// Flyweight 享元模式：利用缓存共享开销大的细粒度对象或状态
class TextWidthCache {
  private cache = new Map<string, number>();

  measure(ctx, text) {
    if (this.cache.has(text)) return this.cache.get(text);
    const w = ctx.measureText(text).width;
    this.cache.set(text, w);
    return w;
  }
}`,
      actionText: "触发大量测宽请求以检测享元缓存命中率",
      action: () => {
        addLog("[Interactive] Simulating Flyweight Text Width measurements.");
        const ctx = canvasRef.current?.getContext("2d");
        if (ctx) {
          core.widthCache.measure(ctx, "Alice");
          core.widthCache.measure(ctx, "Alice"); // 触发命中
          core.widthCache.measure(ctx, "Bob");
          core.widthCache.measure(ctx, "Bob"); // 触发命中
        }
      },
    },
  };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "16px",
        padding: "16px",
        background: "#0b0f19",
        color: "#cbd5e1",
        borderRadius: "12px",
        fontFamily: "'Inter', system-ui, sans-serif",
      }}
    >
      {/* 顶部标题 */}
      <div>
        <h3 style={{ margin: 0, color: "#f8fafc", fontSize: "20px" }}>🎨 设计模式互动教学案例</h3>
        <p style={{ margin: "4px 0 0 0", color: "#64748b", fontSize: "14px" }}>
          在下方 Canvas 演示区操作，可实时追踪底层调用的 8 种 GoF 设计模式轨迹。
        </p>
      </div>

      <div style={{ display: "flex", gap: "16px", flexWrap: "wrap" }}>
        {/* 左侧：演示区 + 控制台 */}
        <div style={{ flex: "1 1 450px", display: "flex", flexDirection: "column", gap: "16px" }}>
          {/* Canvas 画布容器 */}
          <div
            style={{
              background: "#0f172a",
              border: "1px solid #1e293b",
              borderRadius: "8px",
              padding: "12px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <div style={{ width: "100%", display: "flex", justifyContent: "space-between", color: "#94a3b8" }}>
              <span style={{ fontSize: "13px" }}>📊 Live Canvas 迷你表格</span>
              <span style={{ fontSize: "12px", color: "#3b82f6" }}>💡 鼠标悬浮或点击表头排序试试</span>
            </div>
            <canvas
              ref={canvasRef}
              width={400}
              height={170}
              onMouseMove={(e) => core.handleMouseMove(e)}
              onMouseLeave={() => core.handleMouseLeave()}
              onClick={(e) => core.handleMouseClick(e)}
              style={{
                border: "1px solid #334155",
                borderRadius: "4px",
                cursor: "pointer",
              }}
            />
          </div>

          {/* 实时控制台 */}
          <div
            style={{
              background: "#020617",
              border: "1px solid #1e293b",
              borderRadius: "8px",
              padding: "12px",
              height: "220px",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                borderBottom: "1px solid #1e293b",
                paddingBottom: "6px",
              }}
            >
              <span style={{ fontSize: "13px", color: "#38bdf8", fontWeight: "bold" }}>🖥️ 设计模式追踪控制台</span>
              <button
                onClick={() => setLogs([])}
                style={{
                  background: "transparent",
                  border: "none",
                  color: "#64748b",
                  cursor: "pointer",
                  fontSize: "12px",
                }}
                onMouseOver={(e) => (e.currentTarget.style.color = "#ef4444")}
                onMouseOut={(e) => (e.currentTarget.style.color = "#64748b")}
              >
                清空控制台
              </button>
            </div>
            <div
              style={{
                flex: 1,
                overflowY: "auto",
                fontFamily: "monospace",
                fontSize: "12px",
                lineHeight: "1.6",
                display: "flex",
                flexDirection: "column",
              }}
            >
              {logs.length === 0 ? (
                <div style={{ color: "#475569", textAlign: "center", marginTop: "40px" }}>无轨迹日志，请操作表格</div>
              ) : (
                logs.map((log, idx) => {
                  let color = "#cbd5e1";
                  if (log.startsWith("[Command]")) color = "#fbbf24";
                  if (log.startsWith("[Registry]")) color = "#a855f7";
                  if (log.startsWith("[Strategy]")) color = "#f43f5e";
                  if (log.startsWith("[Composite]")) color = "#10b981";
                  if (log.startsWith("[Observer]")) color = "#3b82f6";
                  if (log.startsWith("[Flyweight]")) color = "#ec4899";
                  if (log.startsWith("[Mediator]")) color = "#6366f1";
                  if (log.startsWith("[Interactive]")) color = "#14b8a6";
                  return (
                    <div key={idx} style={{ color }}>
                      {log}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>

        {/* 右侧：模式讲解卡片 */}
        <div
          style={{
            flex: "1 1 500px",
            background: "#1e293b",
            border: "1px solid #334155",
            borderRadius: "8px",
            padding: "16px",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          {/* 设计模式 Tabs */}
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
            {Object.keys(patternDetails).map((key) => (
              <button
                key={key}
                onClick={() => setSelectedPattern(key)}
                style={{
                  padding: "6px 12px",
                  borderRadius: "20px",
                  border: "none",
                  cursor: "pointer",
                  fontSize: "12px",
                  fontWeight: "bold",
                  background: selectedPattern === key ? "#3b82f6" : "#0f172a",
                  color: selectedPattern === key ? "#ffffff" : "#94a3b8",
                  transition: "all 0.2s",
                }}
              >
                {key}
              </button>
            ))}
          </div>

          {/* 模式详情面板 */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", flex: 1 }}>
            <h4 style={{ margin: 0, fontSize: "16px", color: "#f8fafc" }}>{patternDetails[selectedPattern].title}</h4>
            <p style={{ margin: 0, fontSize: "13px", color: "#94a3b8", lineHeight: "1.6" }}>
              {patternDetails[selectedPattern].desc}
            </p>

            {/* 交互按钮 */}
            {patternDetails[selectedPattern].action && (
              <button
                onClick={patternDetails[selectedPattern].action}
                style={{
                  background: "#10b981",
                  color: "#fff",
                  border: "none",
                  borderRadius: "6px",
                  padding: "8px 14px",
                  cursor: "pointer",
                  fontSize: "13px",
                  fontWeight: "bold",
                  alignSelf: "flex-start",
                  transition: "background 0.2s",
                }}
                onMouseOver={(e) => (e.currentTarget.style.background = "#059669")}
                onMouseOut={(e) => (e.currentTarget.style.background = "#10b981")}
              >
                ⚡ {patternDetails[selectedPattern].actionText}
              </button>
            )}

            {/* 简易代码演示 */}
            <div style={{ position: "relative", flex: 1 }}>
              <pre
                style={{
                  margin: 0,
                  padding: "12px",
                  background: "#020617",
                  border: "1px solid #334155",
                  borderRadius: "6px",
                  fontSize: "12px",
                  fontFamily: "monospace",
                  color: "#e2e8f0",
                  overflowX: "auto",
                  whiteSpace: "pre-wrap",
                  lineHeight: "1.5",
                }}
              >
                <code>{patternDetails[selectedPattern].code}</code>
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default DesignPatternsDemo;
