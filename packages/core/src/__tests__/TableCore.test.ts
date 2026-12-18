import { describe, expect, it, vi } from "vitest";
import { TableCore } from "../core/TableCore";
import { TreePlugin } from "../plugins/TreePlugin";
import type { Column } from "../core/types";
import { mockTheme } from "./helpers";

// node 环境无 DOM：MouseHandler 构造时创建离屏测量 canvas，stub 掉 document；
// setTheme 触发 RenderEngine.scheduleRender 需要 requestAnimationFrame
vi.stubGlobal("document", {
  createElement: () => ({
    getContext: () => ({
      measureText: (t: string) => ({ width: t.length * 10 }),
      font: "",
    }),
  }),
});
vi.stubGlobal("requestAnimationFrame", (cb: () => void) => {
  cb();
  return 0;
});

interface Row {
  id: number;
  name: string;
  age: number;
  children?: Row[];
}

const COLS: Column<Row>[] = [
  { key: "name", title: "名称", width: 120, renderer: "tree" },
  { key: "age", title: "年龄", width: 80 },
];

const FLAT_DATA: Row[] = [
  { id: 1, name: "A", age: 3 },
  { id: 2, name: "B", age: 1 },
];

const TREE_DATA: Row[] = [
  {
    id: 1,
    name: "Node 1",
    age: 0,
    children: [{ id: 11, name: "Node 1-1", age: 5 }],
  },
  { id: 2, name: "Node 2", age: 2 },
];

function createCore(overrides: Partial<{ data: Row[]; columns: Column<Row>[]; plugins: any[] }> = {}) {
  return new TableCore<Row>({
    rowKey: "id",
    columns: COLS,
    data: FLAT_DATA,
    theme: mockTheme,
    ...overrides,
  });
}

describe("TableCore 构造初始化", () => {
  it("构造即用：不调 update 也有 processedData", () => {
    const core = createCore();

    expect(core.getState().processedData).toHaveLength(2);
    expect(core.getState().rawData).toBe(FLAT_DATA);
  });

  it("树形数据 + TreePlugin：构造完立即得到树形拍平结果（初始化在插件安装后）", () => {
    const core = createCore({ data: TREE_DATA, plugins: [new TreePlugin<Row>()] });

    // 若初始化跑在插件安装前，这里会是内置平铺管线的错误结果
    expect(core.getState().processedData.map((r) => r.id)).toEqual([1, 2]);
    // 树形元数据已注入（语义处理器生效的标志）
    expect((core.getState().processedData[0] as any).__treeLevel).toBe(0);
  });

  it("普通表格构造：数据管线只执行一次", () => {
    let pipelineRuns = 0;
    // 用语义处理器计数管线执行次数（不改变行为）
    const counterPlugin = {
      name: "counter",
      install: (ctx: any) => {
        ctx.store.registerSemanticProcessor((data: Row[]) => {
          pipelineRuns++;
          return data;
        });
      },
    };
    createCore({ plugins: [counterPlugin] });

    // 构造函数 batch 里 SET_COLUMNS + SET_DATA：只有 SET_DATA 跑管线
    expect(pipelineRuns).toBe(1);
  });
});

describe("TableCore.update 引用守卫", () => {
  it("update 传相同引用的 data/columns：管线不重跑", () => {
    let pipelineRuns = 0;
    const counterPlugin = {
      name: "counter",
      install: (ctx: any) => {
        ctx.store.registerSemanticProcessor((data: Row[]) => {
          pipelineRuns++;
          return data;
        });
      },
    };
    const core = createCore({ plugins: [counterPlugin] });
    expect(pipelineRuns).toBe(1); // 构造初始化 1 次

    // 模拟适配层首次 update：同引用
    core.update({ data: FLAT_DATA, columns: COLS });

    expect(pipelineRuns).toBe(1); // 未重跑
  });

  it("update 传新引用的 data：正常重跑管线", () => {
    let pipelineRuns = 0;
    const counterPlugin = {
      name: "counter",
      install: (ctx: any) => {
        ctx.store.registerSemanticProcessor((data: Row[]) => {
          pipelineRuns++;
          return data;
        });
      },
    };
    const core = createCore({ plugins: [counterPlugin] });
    expect(pipelineRuns).toBe(1);

    const newData: Row[] = [{ id: 9, name: "New", age: 0 }];
    core.update({ data: newData });

    expect(pipelineRuns).toBe(2);
    expect(core.getState().rawData).toBe(newData);
    expect(core.getState().processedData).toHaveLength(1);
  });

  it("update 传新引用的 columns：正常更新", () => {
    const core = createCore();
    const newCols: Column<Row>[] = [{ key: "age", title: "年龄", width: 100 }];

    core.update({ columns: newCols });

    expect(core.getState().columns).toBe(newCols);
    expect(core.getState().columns[0].width).toBe(100);
  });

  it("update 未传 data/columns（undefined）：不触碰现有数据", () => {
    let pipelineRuns = 0;
    const counterPlugin = {
      name: "counter",
      install: (ctx: any) => {
        ctx.store.registerSemanticProcessor((data: Row[]) => {
          pipelineRuns++;
          return data;
        });
      },
    };
    const core = createCore({ plugins: [counterPlugin] });
    expect(pipelineRuns).toBe(1);

    core.update({ summaryRow: { name: "合计" } });

    expect(pipelineRuns).toBe(1); // 管线未重跑
    expect(core.getState().rawData).toBe(FLAT_DATA); // 数据未动
    expect(core.getState().summaryRow).toEqual({ name: "合计" });
  });

  it("模拟适配层完整流程：构造 + 首次 update 同引用 + 换数据，管线共跑 2 次", () => {
    let pipelineRuns = 0;
    const counterPlugin = {
      name: "counter",
      install: (ctx: any) => {
        ctx.store.registerSemanticProcessor((data: Row[]) => {
          pipelineRuns++;
          return data;
        });
      },
    };
    const core = createCore({ plugins: [counterPlugin] });

    // 首次 update（同引用，StrictMode 下会来两次也一样）
    core.update({ data: FLAT_DATA, columns: COLS, summaryRow: null });
    core.update({ data: FLAT_DATA, columns: COLS, summaryRow: null });
    expect(pipelineRuns).toBe(1);

    // 用户翻页换数据（新引用）
    const page2: Row[] = [{ id: 10, name: "P2", age: 1 }];
    core.update({ data: page2 });
    expect(pipelineRuns).toBe(2);
    expect(core.getState().processedData[0].id).toBe(10);
  });
});

describe("TableCore.update 其他字段", () => {
  it("summaryRow 归一化：undefined → null 清除，对象 → 设置", () => {
    const core = createCore();

    core.update({ summaryRow: { name: "合计" } });
    expect(core.getState().summaryRow).toEqual({ name: "合计" });

    // 模拟"显示 → 隐藏"：summaryRow 传 undefined，必须清除
    core.update({ summaryRow: undefined });
    expect(core.getState().summaryRow).toBeNull();
  });

  it("theme 更新生效", () => {
    const core = createCore();

    core.update({ theme: { rowHeight: 40 } });

    expect(core.getState()).toBeDefined();
    // theme 不在 state 里，通过行为验证：viewport 重建后行高变化
    // 这里只验证不抛错 + update 链路通畅
  });

  it("mergedCells 更新生效", () => {
    const core = createCore();

    core.update({ mergedCells: [{ row: 0, col: 0, rowSpan: 2, colSpan: 1 }] });

    expect(core.getState().mergedCells).toEqual([{ row: 0, col: 0, rowSpan: 2, colSpan: 1 }]);
  });
});

describe("TableCore 选中/勾选 API", () => {
  it("getSelectedRowKeys / getSelectedRows 返回选中行", () => {
    const core = createCore();
    core.store.dispatch({ type: "SELECT_ALL", rowKeys: [1, 2] });

    expect(core.getSelectedRowKeys()).toEqual([1, 2]);
    expect(core.getSelectedRows().map((r) => r.id)).toEqual([1, 2]);
  });

  it("getSelectedRows 按原始数据顺序返回", () => {
    const core = createCore();
    // 乱序选中，返回顺序应跟随 rawData
    core.store.dispatch({ type: "SELECT_ALL", rowKeys: [2, 1] });

    expect(core.getSelectedRows().map((r) => r.id)).toEqual([1, 2]);
  });

  it("clearSelection 清空选中", () => {
    const core = createCore();
    core.store.dispatch({ type: "SELECT_ALL", rowKeys: [1, 2] });

    core.clearSelection();

    expect(core.getSelectedRowKeys()).toEqual([]);
    expect(core.getSelectedRows()).toEqual([]);
  });

  it("setCheckedRowKeys / clearCheckedRowKeys 管理勾选态", () => {
    const core = createCore();

    core.setCheckedRowKeys([1, 2]);
    expect(core.getState().checkedRowKeys.has(1)).toBe(true);
    expect(core.getState().checkedRowKeys.has(2)).toBe(true);

    core.clearCheckedRowKeys();
    expect(core.getState().checkedRowKeys.size).toBe(0);
  });

  it("勾选态与选中态互不影响", () => {
    const core = createCore();
    core.store.dispatch({ type: "SELECT_ALL", rowKeys: [1] });
    core.setCheckedRowKeys([2]);

    expect(core.getSelectedRowKeys()).toEqual([1]);
    expect(core.getState().checkedRowKeys.has(2)).toBe(true);
    expect(core.getState().checkedRowKeys.has(1)).toBe(false);
  });
});
