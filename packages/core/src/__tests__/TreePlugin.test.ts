import { beforeEach, describe, expect, it, vi } from "vitest";
import { TreePlugin } from "../plugins/TreePlugin";
import type { Column } from "../core/types";
import { createContext } from "./helpers";

interface Row {
  id: number;
  name: string;
  children?: Row[];
}

const COLS: Column<Row>[] = [
  { key: "name", title: "名称", width: 200, renderer: "tree" },
  { key: "id", title: "ID", width: 80 },
];

const TREE: Row[] = [
  {
    id: 1,
    name: "Node 1",
    children: [
      { id: 11, name: "Node 1-1" },
      {
        id: 12,
        name: "Node 1-2",
        children: [{ id: 121, name: "Node 1-2-1" }],
      },
    ],
  },
  { id: 2, name: "Node 2" },
];

describe("TreePlugin", () => {
  let setup: ReturnType<typeof createContext<Row>>;

  beforeEach(() => {
    setup = createContext<Row>("id");
    new TreePlugin<Row>().install(setup.ctx);
    setup.store.dispatch({ type: "SET_DATA", data: TREE });
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
  });

  /** 模拟点击树形列（colIndex 0） */
  function clickTreeCell(row: Row) {
    setup.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 0, row, column: COLS[0], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
  }

  it("初始只显示根节点（全部折叠）", () => {
    const rows = setup.store.getState().processedData;
    expect(rows.map((r) => r.id)).toEqual([1, 2]);
  });

  it("拍平后注入树形元数据", () => {
    const rows = setup.store.getState().processedData;
    const first = rows[0] as Row & Record<string, any>;
    expect(first.__treeLevel).toBe(0);
    expect(first.__hasChildren).toBe(true);
    expect(first.__expanded).toBe(false);
  });

  it("叶子节点 __hasChildren 为 false", () => {
    const rows = setup.store.getState().processedData;
    const leaf = rows[1] as Row & Record<string, any>;
    expect(leaf.id).toBe(2);
    expect(leaf.__hasChildren).toBe(false);
  });

  it("点击有子节点的行展开，子节点插入其后", () => {
    clickTreeCell(TREE[0]);

    const rows = setup.store.getState().processedData as (Row & Record<string, any>)[];
    expect(rows.map((r) => r.id)).toEqual([1, 11, 12, 2]);
    expect(rows[1].__treeLevel).toBe(1);
    expect(rows[1].__expanded).toBe(false);
  });

  it("展开后孙节点保持折叠，需逐层展开", () => {
    clickTreeCell(TREE[0]);
    // 点击子节点 12（有 children）
    clickTreeCell({ id: 12, name: "Node 1-2", children: [{ id: 121, name: "Node 1-2-1" }] });

    const rows = setup.store.getState().processedData as (Row & Record<string, any>)[];
    expect(rows.map((r) => r.id)).toEqual([1, 11, 12, 121, 2]);
    expect(rows[3].__treeLevel).toBe(2);
  });

  it("再次点击折叠，子节点收起", () => {
    clickTreeCell(TREE[0]);
    clickTreeCell(TREE[0]);

    const rows = setup.store.getState().processedData;
    expect(rows.map((r) => r.id)).toEqual([1, 2]);
  });

  it("点击叶子节点无效果", () => {
    clickTreeCell(TREE[1]);

    const rows = setup.store.getState().processedData;
    expect(rows.map((r) => r.id)).toEqual([1, 2]);
  });

  it("展开时发出 row:expand 且 expanded 为 true", () => {
    const handler = vi.fn();
    setup.eventBus.on("row:expand", handler);

    clickTreeCell(TREE[0]);

    expect(handler).toHaveBeenCalledWith({ rowKey: 1, expanded: true });
  });

  it("折叠时发出 row:expand 且 expanded 为 false", () => {
    const handler = vi.fn();
    setup.eventBus.on("row:expand", handler);

    clickTreeCell(TREE[0]);
    clickTreeCell(TREE[0]);

    expect(handler).toHaveBeenLastCalledWith({ rowKey: 1, expanded: false });
  });

  it("注册 tree 渲染器", () => {
    expect(setup.renderEngine.rendererRegistry.register).toHaveBeenCalledWith("tree", expect.anything());
  });

  it("每层独立排序：子节点排序不影响父节点顺序", () => {
    setup.store.dispatch({ type: "SET_SORT", key: "id", dir: "desc" });

    const rows = setup.store.getState().processedData;
    // 根层按 id 降序：2, 1；Node 1 折叠，其子层不显示
    expect(rows.map((r) => r.id)).toEqual([2, 1]);
  });

  it("展开状态下排序，子层也按序排列", () => {
    clickTreeCell(TREE[0]);
    setup.store.dispatch({ type: "SET_SORT", key: "id", dir: "desc" });

    const rows = setup.store.getState().processedData as (Row & Record<string, any>)[];
    // 根层降序：2, 1；Node 1 的子层降序：12, 11
    expect(rows.map((r) => r.id)).toEqual([2, 1, 12, 11]);
    expect(rows[2].__treeLevel).toBe(1);
  });

  it("自定义 childrenKey 生效", () => {
    const setup2 = createContext<Row>("id");
    new TreePlugin<Row>({ childrenKey: "kids" }).install(setup2.ctx);
    setup2.store.dispatch({
      type: "SET_DATA",
      data: [{ id: 1, name: "P", kids: [{ id: 11, name: "C" }] } as any],
    });
    setup2.store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    const rows = setup2.store.getState().processedData as (Row & Record<string, any>)[];
    // kids 未展开，只显示根
    expect(rows.map((r) => r.id)).toEqual([1]);
    expect((rows[0] as any).__hasChildren).toBe(true);
  });

  it("destroy 后点击不再展开", () => {
    const setup2 = createContext<Row>("id");
    const plugin = new TreePlugin<Row>();
    plugin.install(setup2.ctx);
    setup2.store.dispatch({ type: "SET_DATA", data: TREE });
    setup2.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    plugin.destroy();

    setup2.eventBus.emit("cell:click", { rowIndex: 0, colIndex: 0, row: TREE[0], column: COLS[0], area: null, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    expect(setup2.store.getState().processedData.map((r) => r.id)).toEqual([1, 2]);
  });
});
