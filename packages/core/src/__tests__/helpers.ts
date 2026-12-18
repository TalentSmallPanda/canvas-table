import { vi } from "vitest";
import { EventBus } from "../core/EventBus";
import { StateStore } from "../core/StateStore";
import type { PluginContext } from "../plugins/Plugin";
import type { RenderEngine } from "../render/RenderEngine";

/** 测试用通用行结构（含可选 children，供树形插件使用） */
export interface TestRow {
  id: number;
  name: string;
  age: number;
  children?: TestRow[];
}

/**
 * 构建插件测试用的 PluginContext：
 * 真实的 EventBus + StateStore，mock 掉 RenderEngine（仅用到 rendererRegistry.register / getLayoutHelper）
 */
export interface CreateContextOptions {
  /** mock 的 LayoutHelper（供 ColumnDragPlugin 等使用） */
  layoutHelper?: unknown;
  /** 自定义容器 getter */
  getContainer?: () => HTMLDivElement | null;
}

export function createContext<T extends Record<string, any>>(rowKey: keyof T, options: CreateContextOptions = {}) {
  const eventBus = new EventBus();
  const store = new StateStore<T>({ rowKey, eventBus });
  const renderEngine = {
    rendererRegistry: { register: vi.fn() },
    getLayoutHelper: () => options.layoutHelper ?? null,
  } as unknown as RenderEngine<T>;
  const ctx: PluginContext<T> = {
    eventBus,
    store,
    renderEngine,
    getContainer: options.getContainer ?? (() => null),
    getCanvas: () => null,
  };
  return { eventBus, store, ctx, renderEngine };
}

/**
 * stub 全局 window（node 环境无 window），
 * 捕获插件注册的 mousemove/mouseup 监听器以便手动触发
 */
export function stubWindow() {
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();
  vi.stubGlobal("window", { addEventListener, removeEventListener });
  return {
    addEventListener,
    removeEventListener,
    /** 取某事件类型最后一次注册的 handler */
    handler(type: string): (e: any) => void {
      const calls = addEventListener.mock.calls.filter((c) => c[0] === type);
      if (calls.length === 0) throw new Error(`No listener registered for "${type}"`);
      return calls[calls.length - 1][1];
    },
    /** 某事件类型是否注册过监听器 */
    has(type: string): boolean {
      return addEventListener.mock.calls.some((c) => c[0] === type);
    },
  };
}

/** 构造 mock 的鼠标原始事件 */
export function rawMouse(clientX: number) {
  return { clientX, stopPropagation: vi.fn(), preventDefault: vi.fn() } as unknown as MouseEvent;
}

/**
 * mock 的 CanvasRenderingContext2D：
 * - measureText 按 text.length * 10px 计算（确定性测量）
 * - 所有绘制方法记录调用参数，供断言
 */
export function createMockCtx(measureWidth: (text: string) => number = (t) => t.length * 10) {
  const calls: Record<string, any[][]> = {};
  const record =
    (name: string) =>
    (...args: any[]) => {
      (calls[name] ||= []).push(args);
    };
  const ctx = {
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    font: "",
    textAlign: "left",
    textBaseline: "alphabetic",
    lineCap: "butt",
    lineJoin: "miter",
    measureText: (text: string) => {
      record("measureText")(text);
      return { width: measureWidth(text) };
    },
    fillRect: record("fillRect"),
    strokeRect: record("strokeRect"),
    fillText: record("fillText"),
    beginPath: record("beginPath"),
    moveTo: record("moveTo"),
    lineTo: record("lineTo"),
    stroke: record("stroke"),
    fill: record("fill"),
    roundRect: record("roundRect"),
    setLineDash: record("setLineDash"),
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    calls,
    /** 某方法的全部调用参数 */
    of: (name: string) => calls[name] ?? [],
  };
}

/** 标准测试主题（与 ThemeManager.TableTheme 字段一致） */
export const mockTheme = {
  headerHeight: 40,
  rowHeight: 36,
  cellPaddingH: 8,
  headerBg: "#fafafa",
  headerTextColor: "#333333",
  headerFont: "12px sans-serif",
  headerBorderColor: "#e0e0e0",
  cellBg: "#ffffff",
  cellAltBg: "#fafafa",
  cellTextColor: "#333333",
  cellFont: "13px sans-serif",
  hoverBg: "#f5f5f5",
  selectedBg: "#e6f4ff",
  focusColor: "#1677ff",
  primaryColor: "#1677ff",
  borderColor: "#e0e0e0",
  sortIconColor: "#999999",
  dragActiveColor: "#1677ff",
  scrollbarTrackColor: "#f0f0f0",
  scrollbarThumbColor: "#c1c1c1",
};
