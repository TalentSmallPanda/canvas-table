import { beforeEach, describe, expect, it, vi } from "vitest";
import { SortPlugin } from "../plugins/SortPlugin";
import type { Column } from "../core/types";
import { createContext } from "./helpers";

interface Row {
  id: number;
  name: string;
}

const COLS: Column<Row>[] = [
  { key: "id", title: "ID", width: 80, sortable: true },
  { key: "name", title: "姓名", width: 120, sortable: false },
];

describe("SortPlugin", () => {
  let setup: ReturnType<typeof createContext<Row>>;

  beforeEach(() => {
    setup = createContext<Row>("id");
    new SortPlugin<Row>().install(setup.ctx);
    setup.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
  });

  function clickHeader(colIndex: number) {
    setup.eventBus.emit("header:click", { colIndex, column: COLS[colIndex], area: { id: "sort", x: 0, y: 0, width: 20, height: 30 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });
  }

  it("首次点击：asc", () => {
    clickHeader(0);

    const s = setup.store.getState();
    expect(s.sortKey).toBe("id");
    expect(s.sortDir).toBe("asc");
  });

  it("第二次点击：desc", () => {
    clickHeader(0);
    clickHeader(0);

    const s = setup.store.getState();
    expect(s.sortKey).toBe("id");
    expect(s.sortDir).toBe("desc");
  });

  it("第三次点击：取消排序", () => {
    clickHeader(0);
    clickHeader(0);
    clickHeader(0);

    const s = setup.store.getState();
    expect(s.sortKey).toBeNull();
    expect(s.sortDir).toBeNull();
  });

  it("sortable: false 的列点击不生效", () => {
    clickHeader(1);

    const s = setup.store.getState();
    expect(s.sortKey).toBeNull();
    expect(s.sortDir).toBeNull();
  });

  it("切换到另一列：直接 asc，不经过 desc", () => {
    clickHeader(0);
    clickHeader(0);
    // 点击另一列（即使它 sortable: false，插件只检查 sortable === false）
    const otherCol: Column<Row> = { key: "name", title: "姓名", width: 120 };
    setup.eventBus.emit("header:click", { colIndex: 1, column: otherCol, area: { id: "sort", x: 0, y: 0, width: 20, height: 30 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    const s = setup.store.getState();
    expect(s.sortKey).toBe("name");
    expect(s.sortDir).toBe("asc");
  });

  it("每次状态变化都发出 sort:change", () => {
    const handler = vi.fn();
    setup.eventBus.on("sort:change", handler);

    clickHeader(0);
    clickHeader(0);
    clickHeader(0);

    expect(handler).toHaveBeenCalledTimes(3);
    expect(handler).toHaveBeenNthCalledWith(1, { key: "id", dir: "asc" });
    expect(handler).toHaveBeenNthCalledWith(2, { key: "id", dir: "desc" });
    expect(handler).toHaveBeenNthCalledWith(3, { key: null, dir: null });
  });

  it("destroy 后不再响应 header:click", () => {
    // 独立上下文，避免 beforeEach 安装的插件实例干扰
    const fresh = createContext<Row>("id");
    fresh.store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    const plugin = new SortPlugin<Row>();
    plugin.install(fresh.ctx);
    plugin.destroy();

    fresh.eventBus.emit("header:click", { colIndex: 0, column: COLS[0], area: { id: "sort", x: 0, y: 0, width: 20, height: 30 }, cellRect: { x: 0, y: 0, width: 0, height: 0 } });

    expect(fresh.store.getState().sortKey).toBeNull();
  });

  it("排序状态变化驱动 processedData 重算", () => {
    const data: Row[] = [
      { id: 2, name: "B" },
      { id: 1, name: "A" },
    ];
    setup.store.dispatch({ type: "SET_DATA", data });
    clickHeader(0);

    expect(setup.store.getState().processedData.map((r) => r.id)).toEqual([1, 2]);
  });
});
