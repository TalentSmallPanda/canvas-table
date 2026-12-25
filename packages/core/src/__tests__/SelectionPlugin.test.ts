import { beforeEach, describe, expect, it, vi } from "vitest";
import { CheckboxPlugin } from "../plugins/CheckboxPlugin";
import { SelectionPlugin } from "../plugins/SelectionPlugin";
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

describe("CheckboxPlugin", () => {
  let setup: ReturnType<typeof createContext<Row>>;

  beforeEach(() => {
    setup = createContext<Row>("id");
    new CheckboxPlugin<Row>("id").install(setup.ctx);
    setup.store.dispatch({ type: "SET_DATA", data: ROWS });
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
  });

  function clickCell(rowIndex: number, colIndex: number) {
    setup.eventBus.emit("cell:click", {
      rowIndex,
      colIndex,
      row: ROWS[rowIndex],
      column: COLS[colIndex],
      area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 },
      cellRect: { x: 0, y: 0, width: 0, height: 0 },
    });
  }

  it("点击 selection 列勾选行（checkedRowKeys）", () => {
    clickCell(0, 0);

    expect(setup.store.getState().checkedRowKeys.has(1)).toBe(true);
  });

  it("点击 checkbox 不改变行选中（selectedRowKeys）", () => {
    clickCell(0, 0);

    expect(setup.store.getState().selectedRowKeys.size).toBe(0);
  });

  it("再次点击取消勾选", () => {
    clickCell(0, 0);
    clickCell(0, 0);

    expect(setup.store.getState().checkedRowKeys.has(1)).toBe(false);
  });

  it("点击非 selection 列不改变勾选", () => {
    clickCell(0, 1);

    expect(setup.store.getState().checkedRowKeys.size).toBe(0);
  });

  it("多行独立勾选", () => {
    clickCell(0, 0);
    clickCell(1, 0);

    const keys = setup.store.getState().checkedRowKeys;
    expect(keys.has(1)).toBe(true);
    expect(keys.has(2)).toBe(true);
  });

  it("勾选时发出 check:change 且携带最新勾选集合", () => {
    const handler = vi.fn();
    setup.eventBus.on("check:change", handler);

    clickCell(0, 0);

    expect(handler).toHaveBeenCalledTimes(1);
    const payload = handler.mock.calls[0][0];
    expect(payload.checkedKeys.has(1)).toBe(true);
  });

  it("取消勾选同样发出 check:change", () => {
    const handler = vi.fn();
    setup.eventBus.on("check:change", handler);

    clickCell(0, 0);
    clickCell(0, 0);

    expect(handler).toHaveBeenCalledTimes(2);
    expect(handler.mock.calls[1][0].checkedKeys.size).toBe(0);
  });

  it("destroy 后点击不再改变勾选", () => {
    // 独立上下文，避免 beforeEach 安装的插件实例干扰
    const fresh = createContext<Row>("id");
    fresh.store.dispatch({ type: "SET_DATA", data: ROWS });
    fresh.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    const plugin = new CheckboxPlugin<Row>("id");
    plugin.install(fresh.ctx);
    plugin.destroy();

    fresh.eventBus.emit("cell:click", {
      rowIndex: 0,
      colIndex: 0,
      row: ROWS[0],
      column: COLS[0],
      area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 },
      cellRect: { x: 0, y: 0, width: 0, height: 0 },
    });

    expect(fresh.store.getState().checkedRowKeys.size).toBe(0);
  });

  it("headerCheckbox 关闭时：表头全选事件不响应", () => {
    // beforeEach 安装的 CheckboxPlugin 默认 headerCheckbox: false
    setup.eventBus.emit("header:click", { colIndex: 0, column: COLS[0], area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    expect(setup.store.getState().checkedRowKeys.size).toBe(0);
  });
});

describe("CheckboxPlugin 表头全选（headerCheckbox: true）", () => {
  function setupWithHeader() {
    const s = createContext<Row>("id");
    new CheckboxPlugin<Row>("id", { headerCheckbox: true }).install(s.ctx);
    s.store.dispatch({ type: "SET_DATA", data: ROWS });
    s.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    return s;
  }

  it("点击表头全选：全选所有行", () => {
    const { store, eventBus } = setupWithHeader();
    eventBus.emit("header:click", { colIndex: 0, column: COLS[0], area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    const keys = store.getState().checkedRowKeys;
    expect(keys.has(1)).toBe(true);
    expect(keys.has(2)).toBe(true);
  });

  it("已全选时点击：取消全选", () => {
    const { store, eventBus } = setupWithHeader();
    eventBus.emit("header:click", { colIndex: 0, column: COLS[0], area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
    eventBus.emit("header:click", { colIndex: 0, column: COLS[0], area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    expect(store.getState().checkedRowKeys.size).toBe(0);
  });

  it("部分勾选时点击：补全为全选", () => {
    const { store, eventBus } = setupWithHeader();
    // 先勾选一行
    eventBus.emit("cell:click", {
      rowIndex: 0,
      colIndex: 0,
      row: ROWS[0],
      column: COLS[0],
      area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 },
      cellRect: { x: 0, y: 0, width: 0, height: 0 },
    });
    expect(store.getState().checkedRowKeys.size).toBe(1);

    // 点表头全选 → 补全为全选
    eventBus.emit("header:click", { colIndex: 0, column: COLS[0], area: { id: "checkbox", x: 0, y: 0, width: 16, height: 16 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    const keys = store.getState().checkedRowKeys;
    expect(keys.has(1)).toBe(true);
    expect(keys.has(2)).toBe(true);
  });
});

describe("SelectionPlugin（点行选中，与勾选解耦）", () => {
  it("multiple 模式：点击非 checkbox 列切换行选中（可多选）", () => {
    const setup = createContext<Row>("id");
    new SelectionPlugin<Row>("id").install(setup.ctx);
    setup.store.dispatch({ type: "SET_DATA", data: ROWS });
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    // 点击 id 列（非 selection 列）
    setup.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 1, row: ROWS[0], column: COLS[1], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
    setup.eventBus.emit("cell:click", { rowIndex: 1, colIndex: 1, row: ROWS[1], column: COLS[1], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    const keys = setup.store.getState().selectedRowKeys;
    expect(keys.has(1)).toBe(true);
    expect(keys.has(2)).toBe(true);
    expect(setup.store.getState().checkedRowKeys.size).toBe(0);
  });

  it("点击 checkbox 列不触发行选中（由 CheckboxPlugin 负责勾选）", () => {
    const setup = createContext<Row>("id");
    new SelectionPlugin<Row>("id").install(setup.ctx);
    setup.store.dispatch({ type: "SET_DATA", data: ROWS });
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    setup.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 0, row: ROWS[0], column: COLS[0], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    expect(setup.store.getState().selectedRowKeys.size).toBe(0);
  });

  it("single 模式：点击替换选中，始终最多一行", () => {
    const setup = createContext<Row>("id");
    new SelectionPlugin<Row>("id", { mode: "single" }).install(setup.ctx);
    setup.store.dispatch({ type: "SET_DATA", data: ROWS });
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    setup.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 1, row: ROWS[0], column: COLS[1], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
    expect(setup.store.getState().selectedRowKeys.has(1)).toBe(true);

    setup.eventBus.emit("cell:click", { rowIndex: 1, colIndex: 1, row: ROWS[1], column: COLS[1], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
    const keys = setup.store.getState().selectedRowKeys;
    expect(keys.size).toBe(1);
    expect(keys.has(2)).toBe(true);
    expect(keys.has(1)).toBe(false);
  });

  it("single 模式：再点同一行取消选中", () => {
    const setup = createContext<Row>("id");
    new SelectionPlugin<Row>("id", { mode: "single" }).install(setup.ctx);
    setup.store.dispatch({ type: "SET_DATA", data: ROWS });
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    setup.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 1, row: ROWS[0], column: COLS[1], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
    setup.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 1, row: ROWS[0], column: COLS[1], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    expect(setup.store.getState().selectedRowKeys.size).toBe(0);
  });
});
