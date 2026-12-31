import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../core/EventBus";
import { StateStore } from "../core/StateStore";
import type { Column } from "../core/types";

interface Row {
  id: number;
  name: string;
  age: number;
}

function createStore() {
  const eventBus = new EventBus();
  const store = new StateStore<Row>({ rowKey: "id", eventBus });
  return { eventBus, store };
}

const COLS: Column<Row>[] = [
  { key: "id", title: "ID", width: 80 },
  { key: "name", title: "姓名", width: 120 },
  { key: "age", title: "年龄", width: 80 },
];

const DATA: Row[] = [
  { id: 3, name: "Charlie", age: 30 },
  { id: 1, name: "Alice", age: 25 },
  { id: 2, name: "Bob", age: 35 },
];

describe("StateStore", () => {
  it("初始状态正确", () => {
    const { store } = createStore();
    const s = store.getState();
    expect(s.rawData).toEqual([]);
    expect(s.processedData).toEqual([]);
    expect(s.sortKey).toBeNull();
    expect(s.sortDir).toBeNull();
    expect(s.selectedRowKeys.size).toBe(0);
    expect(s.expandedRowKeys.size).toBe(0);
  });

  it("SET_DATA 写入 rawData 并生成 processedData", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });

    expect(store.getState().rawData).toBe(DATA);
    expect(store.getState().processedData).toEqual(DATA);
  });

  it("SET_SORT asc 按字段升序", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_SORT", key: "age", dir: "asc" });

    expect(store.getState().processedData.map((r) => r.age)).toEqual([25, 30, 35]);
  });

  it("SET_SORT desc 按字段降序", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_SORT", key: "age", dir: "desc" });

    expect(store.getState().processedData.map((r) => r.age)).toEqual([35, 30, 25]);
  });

  it("SET_SORT 使用列自定义 sorter", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [
      { key: "id", title: "ID", width: 80 },
      { key: "name", title: "姓名", width: 120, sorter: (a, b) => String(a).length - String(b).length },
    ];
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: cols });
    store.dispatch({ type: "SET_SORT", key: "name", dir: "asc" });

    // 按名字长度排序：Bob(3) < Alice(5) < Charlie(7)
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["Bob", "Alice", "Charlie"]);
  });

  it("SET_FILTER 字符串走 CONTAINS 忽略大小写", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "name", value: "ali" });

    expect(store.getState().processedData.map((r) => r.name)).toEqual(["Alice"]);
  });

  it("自动聚合：列声明 summary 时基于 processedData 计算 computedSummaryRow", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [
      { key: "id", title: "ID", width: 80 },
      { key: "age", title: "年龄", width: 80, summary: "sum" },
    ];
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: cols });

    // 30 + 25 + 35 = 90
    expect(store.getState().computedSummaryRow).toEqual({ age: 90 });
  });

  it("自动聚合：筛选后基于可见数据重算（所见即所合）", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [
      { key: "id", title: "ID", width: 80 },
      { key: "age", title: "年龄", width: 80, summary: "sum" },
    ];
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: cols });

    // 筛选后只剩 Alice(25)
    store.dispatch({ type: "SET_FILTER", key: "name", value: "ali" });
    expect(store.getState().computedSummaryRow).toEqual({ age: 25 });
  });

  it("自动聚合：支持 avg/max/min/count 与自定义函数", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [
      { key: "id", title: "ID", width: 80, summary: "count" },
      { key: "age", title: "年龄", width: 80, summary: (rows) => Math.max(...rows.map((r) => r.age)) },
    ];
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: cols });

    expect(store.getState().computedSummaryRow).toEqual({ id: 3, age: 35 });
  });

  it("自动聚合：无列声明 summary 时 computedSummaryRow 为 null", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    expect(store.getState().computedSummaryRow).toBeNull();
  });

  it("SET_FILTER 数字走 EQUAL 精确匹配", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "age", value: 25 });

    expect(store.getState().processedData.map((r) => r.name)).toEqual(["Alice"]);
  });

  it("SET_FILTER 数组走 IN 匹配", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "age", value: [25, 35] });

    expect(
      store
        .getState()
        .processedData.map((r) => r.name)
        .sort()
    ).toEqual(["Alice", "Bob"]);
  });

  it("SET_FILTER number 走 BETWEEN 闭区间", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [
      { key: "id", title: "ID", width: 80 },
      { key: "age", title: "年龄", width: 80, filterType: "number" },
    ];
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: cols });

    // [25, 30] 闭区间：Alice(25) + Charlie(30)
    store.dispatch({ type: "SET_FILTER", key: "age", value: [25, 30] });
    expect(
      store
        .getState()
        .processedData.map((r) => r.name)
        .sort()
    ).toEqual(["Alice", "Charlie"]);
  });

  it("SET_FILTER number 单边补全（只填 min 或 max）", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [
      { key: "id", title: "ID", width: 80 },
      { key: "age", title: "年龄", width: 80, filterType: "number" },
    ];
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: cols });

    // 只填 min=30 → >= 30：Charlie(30) + Bob(35)
    store.dispatch({ type: "SET_FILTER", key: "age", value: [30, undefined] });
    expect(
      store
        .getState()
        .processedData.map((r) => r.name)
        .sort()
    ).toEqual(["Bob", "Charlie"]);

    // 只填 max=25 → <= 25：Alice(25)
    store.dispatch({ type: "SET_FILTER", key: "age", value: [undefined, 25] });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["Alice"]);
  });

  it("空值筛选条件被忽略（不过滤）", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "name", value: "" });

    expect(store.getState().processedData).toHaveLength(3);
  });

  it("CLEAR_FILTER 移除单个筛选", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "name", value: "ali" });
    store.dispatch({ type: "CLEAR_FILTER", key: "name" });

    expect(store.getState().filters).toEqual({});
    expect(store.getState().processedData).toHaveLength(3);
  });

  it("CLEAR_ALL_FILTER 清空全部筛选", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "name", value: "ali" });
    store.dispatch({ type: "SET_FILTER", key: "age", value: 25 });
    store.dispatch({ type: "CLEAR_ALL_FILTER" });

    expect(store.getState().processedData).toHaveLength(3);
  });

  it("TOGGLE_SELECT 切换选中/取消", () => {
    const { store } = createStore();
    store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });
    expect(store.getState().selectedRowKeys.has(1)).toBe(true);

    store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });
    expect(store.getState().selectedRowKeys.has(1)).toBe(false);
  });

  it("TOGGLE_SELECT 不影响其他已选行", () => {
    const { store } = createStore();
    store.dispatch({ type: "SELECT_ALL", rowKeys: [1, 2] });
    store.dispatch({ type: "TOGGLE_SELECT", rowKey: 2 });

    const keys = store.getState().selectedRowKeys;
    expect(keys.has(1)).toBe(true);
    expect(keys.has(2)).toBe(false);
  });

  it("SELECT_ROW 单选：未选中时仅选中该行", () => {
    const { store } = createStore();
    store.dispatch({ type: "SELECT_ALL", rowKeys: [1, 2] });
    store.dispatch({ type: "SELECT_ROW", rowKey: 3 });

    const keys = store.getState().selectedRowKeys;
    expect(keys.size).toBe(1);
    expect(keys.has(3)).toBe(true);
  });

  it("SELECT_ROW 单选：已选中时取消", () => {
    const { store } = createStore();
    store.dispatch({ type: "SELECT_ROW", rowKey: 1 });
    store.dispatch({ type: "SELECT_ROW", rowKey: 1 });

    expect(store.getState().selectedRowKeys.size).toBe(0);
  });

  it("SELECT_ALL / CLEAR_SELECT", () => {
    const { store } = createStore();
    store.dispatch({ type: "SELECT_ALL", rowKeys: [1, 2, 3] });
    expect(store.getState().selectedRowKeys.size).toBe(3);

    store.dispatch({ type: "CLEAR_SELECT" });
    expect(store.getState().selectedRowKeys.size).toBe(0);
  });

  it("TOGGLE_CHECK 切换勾选/取消（独立于行选中）", () => {
    const { store } = createStore();
    store.dispatch({ type: "TOGGLE_CHECK", rowKey: 1 });
    expect(store.getState().checkedRowKeys.has(1)).toBe(true);
    expect(store.getState().selectedRowKeys.size).toBe(0);

    store.dispatch({ type: "TOGGLE_CHECK", rowKey: 1 });
    expect(store.getState().checkedRowKeys.has(1)).toBe(false);
  });

  it("CHECK_ALL / CLEAR_CHECK", () => {
    const { store } = createStore();
    store.dispatch({ type: "CHECK_ALL", rowKeys: [1, 2, 3] });
    expect(store.getState().checkedRowKeys.size).toBe(3);

    store.dispatch({ type: "CLEAR_CHECK" });
    expect(store.getState().checkedRowKeys.size).toBe(0);
  });

  it("勾选与行选中互不影响", () => {
    const { store } = createStore();
    store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });
    store.dispatch({ type: "TOGGLE_CHECK", rowKey: 2 });

    expect(store.getState().selectedRowKeys.has(1)).toBe(true);
    expect(store.getState().checkedRowKeys.has(2)).toBe(true);
    expect(store.getState().selectedRowKeys.has(2)).toBe(false);
    expect(store.getState().checkedRowKeys.has(1)).toBe(false);
  });

  it("RESIZE_COLUMN 遵守 minWidth/maxWidth", () => {
    const { store } = createStore();
    const cols: Column<Row>[] = [{ key: "id", title: "ID", width: 100, minWidth: 60, maxWidth: 200 }];
    store.dispatch({ type: "SET_COLUMNS", columns: cols });

    store.dispatch({ type: "RESIZE_COLUMN", colIndex: 0, width: 10 });
    expect(store.getState().columns[0].width).toBe(60);

    store.dispatch({ type: "RESIZE_COLUMN", colIndex: 0, width: 999 });
    expect(store.getState().columns[0].width).toBe(200);

    store.dispatch({ type: "RESIZE_COLUMN", colIndex: 0, width: 150 });
    expect(store.getState().columns[0].width).toBe(150);
  });

  it("RESIZE_COLUMN 无 minWidth 时默认 40", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    store.dispatch({ type: "RESIZE_COLUMN", colIndex: 0, width: 5 });
    expect(store.getState().columns[0].width).toBe(40);
  });

  it("REORDER_COLUMNS 移动单列", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "REORDER_COLUMNS", fromIndex: 0, toIndex: 2 });

    expect(store.getState().columns.map((c) => c.key)).toEqual(["name", "age", "id"]);
  });

  it("REORDER_COLUMNS 支持多列 count", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "REORDER_COLUMNS", fromIndex: 0, toIndex: 1, count: 2 });

    expect(store.getState().columns.map((c) => c.key)).toEqual(["age", "id", "name"]);
  });

  it("dispatch 后通过 state:changed 通知变更键", () => {
    const { eventBus, store } = createStore();
    const handler = vi.fn();
    eventBus.on("state:changed", handler);

    store.dispatch({ type: "SET_DATA", data: DATA });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler.mock.calls[0][0].changedKeys).toEqual(["rawData", "processedData", "computedSummaryRow"]);
  });

  it("SET_HOVER 值未变化时不通知", () => {
    const { eventBus, store } = createStore();
    const handler = vi.fn();
    eventBus.on("state:changed", handler);

    store.dispatch({ type: "SET_HOVER", rowIndex: 1, colIndex: 2 });
    store.dispatch({ type: "SET_HOVER", rowIndex: 1, colIndex: 2 });

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("batch 合并多次 dispatch 为一次通知", () => {
    const { eventBus, store } = createStore();
    const handler = vi.fn();
    eventBus.on("state:changed", handler);

    store.batch(() => {
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 2 });
      store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 0 } });
    });

    expect(handler).toHaveBeenCalledTimes(1);
    const keys: string[] = handler.mock.calls[0][0].changedKeys;
    expect(keys).toContain("selectedRowKeys");
    expect(keys).toContain("focusedCell");
  });

  it("BATCH action 同样合并通知", () => {
    const { eventBus, store } = createStore();
    const handler = vi.fn();
    eventBus.on("state:changed", handler);

    store.dispatch({
      type: "BATCH",
      actions: [
        { type: "TOGGLE_SELECT", rowKey: 1 },
        { type: "TOGGLE_SELECT", rowKey: 1 },
      ],
    });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(store.getState().selectedRowKeys.size).toBe(0);
  });

  it("COMMIT_EDIT 清空编辑态并发出 edit:commit", () => {
    const { eventBus, store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    const commitHandler = vi.fn();
    eventBus.on("edit:commit", commitHandler);

    store.dispatch({ type: "START_EDIT", cell: { rowIndex: 0, colIndex: 1 }, value: "old" });
    store.dispatch({ type: "UPDATE_EDIT_VALUE", value: "new" });
    store.dispatch({ type: "COMMIT_EDIT" });

    expect(commitHandler).toHaveBeenCalledWith({ rowIndex: 0, colIndex: 1, oldValue: "Charlie", newValue: "new" });
    expect(store.getState().editingCell).toBeNull();
    expect(store.getState().editingValue).toBe("");
  });

  it("CANCEL_EDIT 清空编辑态且不发出 edit:commit", () => {
    const { eventBus, store } = createStore();
    const commitHandler = vi.fn();
    eventBus.on("edit:commit", commitHandler);

    store.dispatch({ type: "START_EDIT", cell: { rowIndex: 0, colIndex: 0 }, value: "x" });
    store.dispatch({ type: "CANCEL_EDIT" });

    expect(commitHandler).not.toHaveBeenCalled();
    expect(store.getState().editingCell).toBeNull();
  });

  it("TOGGLE_EXPAND 维护展开集合", () => {
    const { store } = createStore();
    store.dispatch({ type: "TOGGLE_EXPAND", rowKey: 1 });
    expect(store.getState().expandedRowKeys.has(1)).toBe(true);

    store.dispatch({ type: "TOGGLE_EXPAND", rowKey: 1 });
    expect(store.getState().expandedRowKeys.has(1)).toBe(false);
  });
});
