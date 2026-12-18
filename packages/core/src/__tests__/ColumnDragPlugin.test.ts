import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ColumnDragPlugin } from "../plugins/ColumnDragPlugin";
import type { Column, HeaderCell } from "../core/types";
import type { ColumnLayout } from "../render/Viewport";
import { createContext, rawMouse, stubWindow } from "./helpers";

interface Row {
  id: number;
  name: string;
  age: number;
  op: string;
}

/** 三列布局：左固定 id(100) + 滚动 name(150)/age(100) + 右固定 op(80) */
const COLS: Column<Row>[] = [
  { key: "id", title: "ID", width: 100, fixed: "left" },
  { key: "name", title: "姓名", width: 150 },
  { key: "age", title: "年龄", width: 100 },
  { key: "op", title: "操作", width: 80, fixed: "right" },
];

const SCROLL = { scrollTop: 0, scrollLeft: 0, clientWidth: 500, clientHeight: 300 };

/** HeaderCell mock：叶子列，命中区域即列区间 */
function leafCell(col: Column<Row>, x: number, width: number): HeaderCell<Row> {
  return {
    title: col.title,
    x,
    y: 0,
    width,
    height: 40,
    colSpan: 1,
    rowSpan: 1,
    depth: 0,
    isLeaf: true,
    column: col,
  };
}

/** LayoutHelper mock：getHeaderCells 返回叶子表头格，getLayout 返回与 Viewport 一致的布局 */
function makeLayoutHelper(cells: HeaderCell<Row>[]) {
  const layout: ColumnLayout = {
    leftFixed: [{ col: COLS[0], x: 0 }],
    rightFixed: [{ col: COLS[3], x: 420 }],
    scrollable: [
      { col: COLS[1], x: 0, colIndex: 1 },
      { col: COLS[2], x: 150, colIndex: 2 },
    ],
    leftFixedWidth: 100,
    rightFixedWidth: 80,
    totalWidth: 430,
    totalHeight: 0,
  };
  return {
    getHeaderCells: () => cells,
    getLayout: () => layout,
    getColumnNodes: () => null,
  };
}

/** mock 容器：getBoundingClientRect left=0，使 clientX 即为画布内坐标 */
const mockContainer = {
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 500, height: 300 }),
} as unknown as HTMLDivElement;

describe("ColumnDragPlugin", () => {
  let win: ReturnType<typeof stubWindow>;
  let setup: ReturnType<typeof createContext<Row>>;

  beforeEach(() => {
    win = stubWindow();
    // 表头格：id[0,100) name[100,250) age[250,350) op[420,500)
    const cells = [
      leafCell(COLS[0], 0, 100),
      leafCell(COLS[1], 100, 150),
      leafCell(COLS[2], 250, 100),
      leafCell(COLS[3], 420, 80),
    ];
    setup = createContext<Row>("id", {
      layoutHelper: makeLayoutHelper(cells),
      getContainer: () => mockContainer,
    });
    new ColumnDragPlugin<Row>().install(setup.ctx);
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    setup.store.dispatch({ type: "SET_SCROLL", scroll: SCROLL });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** 布局：id[0,100) name[100,250) age[250,350) op[420,500)，手柄区为各列右边缘 ±6 */
  function mouseDown(x: number, clientX = x) {
    setup.eventBus.emit("mouse:down", { x, y: 20, rawEvent: rawMouse(clientX), isHeader: true });
  }

  function mouseMove(clientX: number) {
    win.handler("mousemove")({ clientX });
  }

  function mouseUp() {
    win.handler("mouseup")({});
  }

  it("按下可拖列的表头并移动超过阈值，进入拖拽状态", () => {
    mouseDown(150, 150);
    mouseMove(160); // 移动 10px > 5px 阈值

    const dragging = setup.store.getState().dragging;
    expect(dragging).toMatchObject({ sourceIndex: 1, count: 1, dragTitle: "姓名" });
  });

  it("移动未超过 5px 阈值不启动拖拽", () => {
    mouseDown(150, 150);
    mouseMove(153); // 3px < 5px

    expect(setup.store.getState().dragging).toBeNull();
  });

  it("按下但未移动，mouseup 后无任何状态变化", () => {
    mouseDown(150, 150);
    mouseUp();

    expect(setup.store.getState().dragging).toBeNull();
    expect(setup.store.getState().columns.map((c) => c.key)).toEqual(["id", "name", "age", "op"]);
  });

  it("左固定列不可拖拽（mouse:down 即被拦截，不注册监听器）", () => {
    mouseDown(50, 50);

    expect(win.has("mousemove")).toBe(false);
    expect(setup.store.getState().dragging).toBeNull();
  });

  it("右固定列不可拖拽（mouse:down 即被拦截）", () => {
    mouseDown(450, 450);

    expect(win.has("mousemove")).toBe(false);
    expect(setup.store.getState().dragging).toBeNull();
  });

  it("draggable: false 的列不可拖拽（mouse:down 即被拦截）", () => {
    const cols: Column<Row>[] = [...COLS.slice(0, 1), { ...COLS[1], draggable: false }, ...COLS.slice(2)];
    setup.store.dispatch({ type: "SET_COLUMNS", columns: cols });

    mouseDown(150, 150);

    expect(win.has("mousemove")).toBe(false);
    expect(setup.store.getState().dragging).toBeNull();
  });

  it("resize 手柄区按下不触发拖拽（列边缘 ±6px）", () => {
    // x=248 距 name 列右边缘 250 差 2px，在手柄区内
    mouseDown(248, 248);

    expect(win.has("mousemove")).toBe(false);
    expect(setup.store.getState().dragging).toBeNull();
  });

  it("拖到目标列释放，触发 REORDER_COLUMNS", () => {
    mouseDown(150, 150); // name 列
    mouseMove(360); // 移到 age 列右边缘附近（目标索引判定基于列边缘距离）
    mouseUp();

    const s = setup.store.getState();
    expect(s.dragging).toBeNull();
    expect(s.columns.map((c) => c.key)).toEqual(["id", "age", "name", "op"]);
  });

  it("拖拽释放后发出 column:reorder 事件", () => {
    const handler = vi.fn();
    setup.eventBus.on("column:reorder", handler);

    mouseDown(150, 150);
    mouseMove(360);
    mouseUp();

    expect(handler).toHaveBeenCalledWith({ fromIndex: 1, toIndex: 2, count: 1 });
  });

  it("拖回原位释放，不触发 reorder", () => {
    const handler = vi.fn();
    setup.eventBus.on("column:reorder", handler);

    mouseDown(150, 150);
    mouseMove(160); // 启动拖拽但目标仍是原位
    mouseUp();

    expect(handler).not.toHaveBeenCalled();
    expect(setup.store.getState().columns.map((c) => c.key)).toEqual(["id", "name", "age", "op"]);
  });

  it("向左拖动：name 拖到 age 前面再拖回，列序还原", () => {
    mouseDown(300, 300); // age 列
    mouseMove(120); // 拖到 name 列左侧
    mouseUp();

    expect(setup.store.getState().columns.map((c) => c.key)).toEqual(["id", "age", "name", "op"]);
  });

  it("mouseup 后移除 window 监听器", () => {
    mouseDown(150, 150);
    mouseMove(160);
    mouseUp();

    expect(win.removeEventListener).toHaveBeenCalledWith("mousemove", expect.any(Function));
    expect(win.removeEventListener).toHaveBeenCalledWith("mouseup", expect.any(Function));
  });

  it("destroy 后 mouse:down 不再注册监听器", () => {
    // 独立上下文，避免 beforeEach 安装的插件实例干扰
    const cells = [
      leafCell(COLS[0], 0, 100),
      leafCell(COLS[1], 100, 150),
      leafCell(COLS[2], 250, 100),
      leafCell(COLS[3], 420, 80),
    ];
    const fresh = createContext<Row>("id", {
      layoutHelper: makeLayoutHelper(cells),
      getContainer: () => mockContainer,
    });
    fresh.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    fresh.store.dispatch({ type: "SET_SCROLL", scroll: SCROLL });
    const plugin = new ColumnDragPlugin<Row>();
    plugin.install(fresh.ctx);
    plugin.destroy();

    fresh.eventBus.emit("mouse:down", { x: 150, y: 20, rawEvent: rawMouse(150), isHeader: true });

    expect(win.has("mousemove")).toBe(false);
  });

  it("mouseup 丢失后再次 mouse:down：先解绑旧监听器，不叠加", () => {
    // 第一次按下可拖列（模拟 mouseup 丢失：不触发 mouseup）
    mouseDown(150, 150);
    const firstMoveHandler = win.handler("mousemove");

    // 第二次按下：旧监听器应被解绑
    mouseDown(150, 150);

    expect(win.removeEventListener).toHaveBeenCalledWith("mousemove", firstMoveHandler);
  });

  it("destroy 时清理残留的拖拽监听器", () => {
    const cells = [
      leafCell(COLS[0], 0, 100),
      leafCell(COLS[1], 100, 150),
      leafCell(COLS[2], 250, 100),
      leafCell(COLS[3], 420, 80),
    ];
    const fresh = createContext<Row>("id", {
      layoutHelper: makeLayoutHelper(cells),
      getContainer: () => mockContainer,
    });
    fresh.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    fresh.store.dispatch({ type: "SET_SCROLL", scroll: SCROLL });
    const plugin = new ColumnDragPlugin<Row>();
    plugin.install(fresh.ctx);

    fresh.eventBus.emit("mouse:down", { x: 150, y: 20, rawEvent: rawMouse(150), isHeader: true });
    expect(win.has("mousemove")).toBe(true);

    // 未 mouseup 直接 destroy：监听器应被清理
    plugin.destroy();
    expect(win.removeEventListener).toHaveBeenCalledWith("mousemove", expect.any(Function));
    expect(win.removeEventListener).toHaveBeenCalledWith("mouseup", expect.any(Function));
  });
});
