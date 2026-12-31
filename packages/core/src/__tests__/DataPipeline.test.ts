import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../core/EventBus";
import { StateStore } from "../core/StateStore";
import type { Column } from "../core/types";

interface Row {
  id: number;
  name: string;
  age: number;
  children?: Row[];
}

function createStore() {
  const eventBus = new EventBus();
  const store = new StateStore<Row>({ rowKey: "id", eventBus });
  return { eventBus, store };
}

const COLS: Column<Row>[] = [
  { key: "name", title: "名称", width: 120 },
  { key: "age", title: "年龄", width: 80 },
];

const DATA: Row[] = [
  { id: 1, name: "A", age: 3 },
  { id: 2, name: "B", age: 1 },
  { id: 3, name: "C", age: 2 },
];

describe("StateStore 数据管线：内置语义（无插件注册时）", () => {
  it("默认管线：筛选 + 排序（平铺语义，与历史行为一致）", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_SORT", key: "age", dir: "asc" });

    expect(store.getState().processedData.map((r) => r.age)).toEqual([1, 2, 3]);
  });

  it("默认管线：筛选生效", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_FILTER", key: "name", value: "a" });

    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A"]);
  });
});

describe("StateStore 数据管线：语义处理器（registerSemanticProcessor）", () => {
  it("注册语义处理器后，内置平铺筛选排序不再执行", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-tree" })));

    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_SORT", key: "age", dir: "asc" });

    // 若内置排序仍执行，age 会变成升序 [1,2,3]；语义接管后应保持原始顺序
    expect(store.getState().processedData.map((r) => r.age)).toEqual([3, 1, 2]);
    // 且语义处理器的加工生效
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A-tree", "B-tree", "C-tree"]);
  });

  it("语义处理器全权负责筛选排序：树形筛选保留祖先（内置平铺筛选不破坏树）", () => {
    const { store } = createStore();
    const TREE: Row[] = [
      {
        id: 1,
        name: "Parent-X",
        age: 0,
        children: [{ id: 11, name: "Target-Child", age: 5 }],
      },
      { id: 2, name: "Other", age: 9 },
    ];
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });
    store.dispatch({ type: "SET_DATA", data: TREE });

    // 模拟 TreePlugin 的语义处理器：树形筛选（保留匹配节点的祖先）+ 拍平
    store.registerSemanticProcessor((data, state) => {
      const filter = state.filters["name"] as string | undefined;
      const match = (r: Row): boolean => !filter || r.name.toLowerCase().includes(filter.toLowerCase());
      // 保留匹配节点及其祖先
      const keepTree = (rows: Row[]): Row[] =>
        rows.flatMap((r) => {
          const kids = r.children ? keepTree(r.children) : [];
          if (match(r) || kids.length > 0) return [{ ...r, children: kids.length > 0 ? kids : r.children }];
          return [];
        });
      const kept = keepTree(data);
      // 拍平
      const flat: Row[] = [];
      const walk = (rows: Row[]) => rows.forEach((r) => (flat.push(r), r.children && walk(r.children)));
      walk(kept);
      return flat;
    });

    // 筛选 "target"：只有 Child 匹配，但其祖先 Parent-X 必须保留
    store.dispatch({ type: "SET_FILTER", key: "name", value: "target" });

    const rows = store.getState().processedData;
    expect(rows.map((r) => r.id)).toEqual([1, 11]);
  });

  it("后注册的语义处理器覆盖先注册的（数据只能有一种结构语义）", () => {
    const { store } = createStore();

    store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-tree" })));
    store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-group" })));

    store.dispatch({ type: "SET_DATA", data: DATA });

    // 只有后注册的 group 处理器生效，tree 处理器被覆盖
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A-group", "B-group", "C-group"]);
  });

  it("取消语义注册后恢复到上一个语义（链式回退）", () => {
    const { store } = createStore();

    const unTree = store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-tree" })));
    const unGroup = store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-group" })));

    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A-group", "B-group", "C-group"]);

    // 取消 group → 回退到 tree
    unGroup();
    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A-tree", "B-tree", "C-tree"]);

    // 取消 tree → 回退到内置平铺（原始顺序）
    unTree();
    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A", "B", "C"]);
  });

  it("取消时若自己已被覆盖，不影响当前语义", () => {
    const { store } = createStore();

    const unTree = store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-tree" })));
    store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-group" })));

    // 取消已被覆盖的 tree：当前 group 语义不受影响
    unTree();
    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A-group", "B-group", "C-group"]);
  });

  it("重复取消同一个注册函数是安全的（幂等）", () => {
    const { store } = createStore();

    const unTree = store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-tree" })));
    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A-tree", "B-tree", "C-tree"]);

    unTree();
    unTree(); // 第二次取消不应报错，也不应把语义槽置回错误状态
    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(store.getState().processedData.map((r) => r.name)).toEqual(["A", "B", "C"]);
  });

  it("语义处理器能读到最新 state（expandedRowKeys/filters/sortKey）", () => {
    const { store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    const seenStates: { expanded: number; filters: number; sortKey: string | null }[] = [];
    store.registerSemanticProcessor((_data, state) => {
      seenStates.push({
        expanded: state.expandedRowKeys.size,
        filters: Object.keys(state.filters).length,
        sortKey: state.sortKey,
      });
      return _data;
    });

    store.dispatch({ type: "TOGGLE_EXPAND", rowKey: 1 });
    store.dispatch({ type: "SET_FILTER", key: "name", value: "A" });
    store.dispatch({ type: "SET_SORT", key: "age", dir: "asc" });

    expect(seenStates).toEqual([
      { expanded: 1, filters: 0, sortKey: null },
      { expanded: 1, filters: 1, sortKey: null },
      { expanded: 1, filters: 1, sortKey: "age" },
    ]);
  });

  it("语义接管后排序状态变化只触发语义处理器（内置不补刀）", () => {
    const { store } = createStore();
    let semanticRuns = 0;
    store.registerSemanticProcessor((data) => {
      semanticRuns++;
      return data;
    });

    store.dispatch({ type: "SET_DATA", data: DATA });
    expect(semanticRuns).toBe(1);

    store.dispatch({ type: "SET_SORT", key: "age", dir: "asc" });
    expect(semanticRuns).toBe(2);

    // 排序结果由语义处理器决定：它没排序，数据保持原序
    expect(store.getState().processedData.map((r) => r.age)).toEqual([3, 1, 2]);
  });

  it("语义处理器收到的是 rawData 的数组浅拷贝（push/pop 不影响 rawData）", () => {
    const { store } = createStore();

    store.registerSemanticProcessor((data) => {
      // 数组级操作安全：slice 拷贝了数组结构
      data.push({ id: 99, name: "Injected", age: 0 });
      data.shift();
      return data;
    });

    store.dispatch({ type: "SET_DATA", data: DATA });

    // rawData 的数组结构不受影响
    expect(store.getState().rawData).toHaveLength(3);
    expect(store.getState().rawData.map((r) => r.id)).toEqual([1, 2, 3]);
    // processedData 是变换后的结果
    expect(store.getState().processedData).toHaveLength(3);
    expect(store.getState().processedData[0].id).toBe(2);
  });

  it("约定：处理器应以不可变方式变换行对象（map 新对象），而非原地修改", () => {
    const { store } = createStore();

    // 正确姿势：map 返回新对象，不碰原行引用
    store.registerSemanticProcessor((data) => data.map((r) => ({ ...r, name: r.name + "-x" })));

    store.dispatch({ type: "SET_DATA", data: DATA });

    // rawData 行对象未被触碰
    expect(store.getState().rawData[0].name).toBe("A");
    // processedData 是新对象
    expect(store.getState().processedData[0].name).toBe("A-x");
    // 两者不是同一个引用
    expect(store.getState().processedData[0]).not.toBe(store.getState().rawData[0]);
  });
});

describe("StateStore 数据管线：通知行为", () => {
  it("TOGGLE_EXPAND 触发管线重跑：一次 dispatch 一次通知，无中间态", () => {
    const { eventBus, store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });
    store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    const notifications: string[][] = [];
    eventBus.on("state:changed", ({ changedKeys }) => notifications.push(changedKeys));

    store.dispatch({ type: "TOGGLE_EXPAND", rowKey: 1 });

    // 只有一次通知，且 processedData 与 expandedRowKeys 同批变更
    expect(notifications).toEqual([["expandedRowKeys", "processedData", "computedSummaryRow"]]);
  });

  it("语义注册/取消本身不触发通知（数据未变）", () => {
    const { eventBus, store } = createStore();
    store.dispatch({ type: "SET_DATA", data: DATA });

    const handler = vi.fn();
    eventBus.on("state:changed", handler);

    const un = store.registerSemanticProcessor((data) => data);
    un();

    expect(handler).not.toHaveBeenCalled();
  });

  it("batch 内多次 dispatch：管线重跑多次但通知合并为一次", () => {
    const { eventBus, store } = createStore();
    let pipelineRuns = 0;
    store.registerSemanticProcessor((data) => {
      pipelineRuns++;
      return data;
    });

    const handler = vi.fn();
    eventBus.on("state:changed", handler);

    store.batch(() => {
      store.dispatch({ type: "SET_DATA", data: DATA });
      store.dispatch({ type: "SET_SORT", key: "age", dir: "asc" });
      store.dispatch({ type: "SET_FILTER", key: "name", value: "A" });
    });

    // 管线跑了 3 次（每个 dispatch 一次），但通知只有 1 次
    expect(pipelineRuns).toBe(3);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("语义处理器抛错不会静默吞掉：错误向上传播（由 EventBus 捕获通知层错误，管线错误属于编程错误）", () => {
    const { store } = createStore();
    store.registerSemanticProcessor(() => {
      throw new Error("processor bug");
    });

    // dispatch 时管线执行，错误直接抛出（编程错误不应被吞）
    expect(() => store.dispatch({ type: "SET_DATA", data: DATA })).toThrow("processor bug");
  });
});
