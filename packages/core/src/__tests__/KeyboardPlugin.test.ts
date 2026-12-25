import { beforeEach, describe, expect, it, vi } from "vitest";
import { KeyboardPlugin } from "../plugins/KeyboardPlugin";
import type { Column } from "../core/types";
import { createContext } from "./helpers";

interface Row {
  id: number;
  name: string;
}

const COLS: Column<Row>[] = [
  { key: "selection", title: "", width: 40, renderer: "checkbox" },
  { key: "id", title: "ID", width: 80 },
];

const ROWS: Row[] = [
  { id: 1, name: "A" },
  { id: 2, name: "B" },
];

/** stub document.addEventListener 捕获 keydown handler */
function stubDocument() {
  const addEventListener = vi.fn();
  const removeEventListener = vi.fn();
  vi.stubGlobal("document", { addEventListener, removeEventListener });
  return {
    addEventListener,
    removeEventListener,
    keydown(): (e: any) => void {
      const calls = addEventListener.mock.calls.filter((c) => c[0] === "keydown");
      if (calls.length === 0) throw new Error("No keydown listener registered");
      return calls[calls.length - 1][1];
    },
  };
}

function setup(plugin: KeyboardPlugin<Row>) {
  const doc = stubDocument();
  const ctx = createContext<Row>("id");
  plugin.install(ctx.ctx);
  ctx.store.dispatch({ type: "SET_DATA", data: ROWS });
  ctx.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
  // 聚焦到某单元格
  ctx.store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 0 } });
  return { ...ctx, doc };
}

describe("KeyboardPlugin 空格键", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("默认 spaceAction=check：空格在 checkbox 列派发 cell:click + area.id=checkbox", () => {
    const { eventBus, doc } = setup(new KeyboardPlugin<Row>());
    const handler = vi.fn();
    eventBus.on("cell:click", handler);

    doc.keydown()({ key: " ", preventDefault: vi.fn() });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0]).toMatchObject({
      rowIndex: 0,
      colIndex: 0,
      row: ROWS[0],
      column: COLS[0],
      area: { id: "checkbox" },
    });
  });

  it("spaceAction=select：空格在 checkbox 列同样派发 cell:click + area（勾选/选中由插件处理）", () => {
    const { eventBus, doc } = setup(new KeyboardPlugin<Row>({ spaceAction: "select" }));
    const handler = vi.fn();
    eventBus.on("cell:click", handler);

    doc.keydown()({ key: " ", preventDefault: vi.fn() });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].area.id).toBe("checkbox");
  });

  it("spaceAction=none：空格在 checkbox 列不响应", () => {
    const { eventBus, doc } = setup(new KeyboardPlugin<Row>({ spaceAction: "none" }));
    const handler = vi.fn();
    eventBus.on("cell:click", handler);

    doc.keydown()({ key: " ", preventDefault: vi.fn() });

    expect(handler).not.toHaveBeenCalled();
  });

  it("rowSelection=true：空格在非 checkbox 列切换行选中", () => {
    const { store, doc } = setup(new KeyboardPlugin<Row>({ rowSelection: true }));
    store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 1 } }); // id 列

    doc.keydown()({ key: " ", preventDefault: vi.fn() });

    expect(store.getState().selectedRowKeys.has(1)).toBe(true);
    expect(store.getState().checkedRowKeys.size).toBe(0);
  });

  it("rowSelection=false：空格在非 checkbox 列不响应", () => {
    const { store, doc } = setup(new KeyboardPlugin<Row>());
    store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 1 } }); // id 列

    doc.keydown()({ key: " ", preventDefault: vi.fn() });

    expect(store.getState().selectedRowKeys.size).toBe(0);
    expect(store.getState().checkedRowKeys.size).toBe(0);
  });

  it("rowSelection=true + spaceAction=check：checkbox 列派发 cell:click，其他列选中", () => {
    const { store, eventBus, doc } = setup(new KeyboardPlugin<Row>({ rowSelection: true, spaceAction: "check" }));
    const handler = vi.fn();
    eventBus.on("cell:click", handler);

    // checkbox 列 → 派发 cell:click + area
    store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 0 } });
    doc.keydown()({ key: " ", preventDefault: vi.fn() });
    expect(handler).toHaveBeenCalledTimes(1);

    // 其他列 → 选中
    store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 1, colIndex: 1 } });
    doc.keydown()({ key: " ", preventDefault: vi.fn() });
    expect(store.getState().selectedRowKeys.has(2)).toBe(true);
  });

  it("destroy 后移除 keydown 监听", () => {
    const doc = stubDocument();
    const ctx = createContext<Row>("id");
    const plugin = new KeyboardPlugin<Row>();
    plugin.install(ctx.ctx);
    plugin.destroy();

    expect(doc.removeEventListener).toHaveBeenCalledWith("keydown", expect.any(Function));
  });
});
