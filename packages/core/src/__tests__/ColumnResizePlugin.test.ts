import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColumnResizePlugin } from "../plugins/ColumnResizePlugin";
import type { Column } from "../core/types";
import { createContext, rawMouse, stubWindow } from "./helpers";

interface Row {
  id: number;
  name: string;
  op: string;
}

const COLS: Column<Row>[] = [
  { key: "id", title: "ID", width: 100, fixed: "left" },
  { key: "name", title: "姓名", width: 150 },
  { key: "op", title: "操作", width: 80, fixed: "right" },
];

const SCROLL = { scrollTop: 0, scrollLeft: 0, clientWidth: 400, clientHeight: 300 };

describe("ColumnResizePlugin", () => {
  let win: ReturnType<typeof stubWindow>;
  let setup: ReturnType<typeof createContext<Row>>;

  beforeEach(() => {
    win = stubWindow();
    setup = createContext<Row>("id");
    new ColumnResizePlugin<Row>().install(setup.ctx);
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    setup.store.dispatch({ type: "SET_SCROLL", scroll: SCROLL });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** 布局常量（与 findResizeHandle 的累计逻辑一致）：
   *  左固定 id: [0,100]，右边缘 100
   *  滚动 name: [100,250]，右边缘 250
   *  右固定 op: contentWidth=min(400,330)=330，x=[250,330]，右边缘 330
   */
  function mouseDown(x: number) {
    setup.eventBus.emit("mouse:down", { x, y: 20, rawEvent: rawMouse(x), isHeader: true });
  }

  function mouseMove(clientX: number) {
    win.handler("mousemove")({ clientX });
  }

  function mouseUp() {
    win.handler("mouseup")({});
  }

  it("在左固定列右边缘按下，注册 mousemove/mouseup", () => {
    mouseDown(100);

    expect(win.has("mousemove")).toBe(true);
    expect(win.has("mouseup")).toBe(true);
  });

  it("不在任何手柄区按下，不注册监听器", () => {
    mouseDown(150);

    expect(win.has("mousemove")).toBe(false);
  });

  it("非表头区域按下不触发", () => {
    setup.eventBus.emit("mouse:down", { x: 100, y: 100, rawEvent: rawMouse(100), isHeader: false });

    expect(win.has("mousemove")).toBe(false);
  });

  it("拖动改变列宽：右移 50 → 150", () => {
    mouseDown(100);
    mouseMove(150);
    mouseUp();

    expect(setup.store.getState().columns[0].width).toBe(150);
  });

  it("拖动遵守 minWidth（默认 40）", () => {
    mouseDown(100);
    mouseMove(0); // delta = -100 → 100-100 = 0 → clamp 到 40
    mouseUp();

    expect(setup.store.getState().columns[0].width).toBe(40);
  });

  it("拖动遵守列的 minWidth 配置", () => {
    const cols: Column<Row>[] = [{ ...COLS[0], minWidth: 60 }, ...COLS.slice(1)];
    setup.store.dispatch({ type: "SET_COLUMNS", columns: cols });

    mouseDown(100);
    mouseMove(0);
    mouseUp();

    expect(setup.store.getState().columns[0].width).toBe(60);
  });

  it("拖动遵守 maxWidth 配置", () => {
    const cols: Column<Row>[] = [{ ...COLS[0], maxWidth: 200 }, ...COLS.slice(1)];
    setup.store.dispatch({ type: "SET_COLUMNS", columns: cols });

    mouseDown(100);
    mouseMove(500); // 100+500=600 → clamp 到 200
    mouseUp();

    expect(setup.store.getState().columns[0].width).toBe(200);
  });

  it("滚动列右边缘可触发 resize", () => {
    mouseDown(250);
    mouseMove(300);
    mouseUp();

    expect(setup.store.getState().columns[1].width).toBe(200); // 150+50
  });

  it("右固定列右边缘可触发 resize", () => {
    mouseDown(330);
    mouseMove(380);
    mouseUp();

    expect(setup.store.getState().columns[2].width).toBe(130); // 80+50
  });

  it("resizable: false 的列不触发 resize", () => {
    const cols: Column<Row>[] = [{ ...COLS[0], resizable: false }, ...COLS.slice(1)];
    setup.store.dispatch({ type: "SET_COLUMNS", columns: cols });

    mouseDown(100);

    expect(win.has("mousemove")).toBe(false);
  });

  it("mouseup 后发出 column:resize 事件并携带最终宽度", () => {
    const handler = vi.fn();
    setup.eventBus.on("column:resize", handler);

    mouseDown(100);
    mouseMove(150);
    mouseUp();

    expect(handler).toHaveBeenCalledWith({ colIndex: 0, width: 150 });
  });

  it("mouseup 后移除 window 监听器", () => {
    mouseDown(100);
    mouseMove(150);
    mouseUp();

    expect(win.removeEventListener).toHaveBeenCalledWith("mousemove", expect.any(Function));
    expect(win.removeEventListener).toHaveBeenCalledWith("mouseup", expect.any(Function));
  });

  it("scrollLeft 影响滚动列手柄位置", () => {
    // scrollLeft=50：name 列屏幕区间 [50,200)，右边缘 200
    setup.store.dispatch({ type: "SET_SCROLL", scroll: { ...SCROLL, scrollLeft: 50 } });

    mouseDown(200);
    mouseMove(250);
    mouseUp();

    expect(setup.store.getState().columns[1].width).toBe(200);
  });

  it("destroy 后 mouse:down 不再注册监听器", () => {
    // 独立上下文，避免 beforeEach 安装的插件实例干扰
    const fresh = createContext<Row>("id");
    fresh.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    fresh.store.dispatch({ type: "SET_SCROLL", scroll: SCROLL });
    const plugin = new ColumnResizePlugin<Row>();
    plugin.install(fresh.ctx);
    plugin.destroy();

    fresh.eventBus.emit("mouse:down", { x: 100, y: 20, rawEvent: rawMouse(100), isHeader: true });

    expect(win.has("mousemove")).toBe(false);
  });

  it("mouseup 丢失后再次 mouse:down：先解绑旧监听器，不叠加", () => {
    // 第一次拖拽（模拟 mouseup 丢失：不触发 mouseup）
    mouseDown(100);
    expect(win.handler("mousemove")).toBeDefined();

    const firstMoveHandler = win.handler("mousemove");

    // 第二次按下（同手柄）：旧监听器应被解绑
    mouseDown(100);

    // addEventListener 注册了两次，但 removeEventListener 也被调用过一次（清理旧的）
    expect(win.removeEventListener).toHaveBeenCalledWith("mousemove", firstMoveHandler);

    // 当前生效的监听器只有一套：移动一次，宽度只变一次
    mouseMove(150);
    expect(setup.store.getState().columns[0].width).toBe(150);
  });

  it("destroy 时清理残留的拖拽监听器", () => {
    const fresh = createContext<Row>("id");
    fresh.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    fresh.store.dispatch({ type: "SET_SCROLL", scroll: SCROLL });
    const plugin = new ColumnResizePlugin<Row>();
    plugin.install(fresh.ctx);

    fresh.eventBus.emit("mouse:down", { x: 100, y: 20, rawEvent: rawMouse(100), isHeader: true });
    expect(win.has("mousemove")).toBe(true);

    // 未 mouseup 直接 destroy：监听器应被清理
    plugin.destroy();
    expect(win.removeEventListener).toHaveBeenCalledWith("mousemove", expect.any(Function));
    expect(win.removeEventListener).toHaveBeenCalledWith("mouseup", expect.any(Function));
  });
});
