import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ClipboardPlugin } from "../plugins/ClipboardPlugin";
import type { Column } from "../core/types";
import { createContext } from "./helpers";

interface Row {
  id: number;
  name: string;
  age: number;
}

const COLS: Column<Row>[] = [
  { key: "selection", title: "", width: 40, renderer: "checkbox" },
  { key: "name", title: "姓名", width: 120 },
  { key: "age", title: "年龄", width: 80 },
];

const DATA: Row[] = [
  { id: 1, name: "Alice", age: 25 },
  { id: 2, name: "Bob", age: 30 },
  { id: 3, name: "Carol", age: 35 },
];

/** 模拟 copy 事件：捕获 setData 的内容 */
function makeCopyEvent() {
  const data = new Map<string, string>();
  return {
    event: {
      preventDefault: vi.fn(),
      clipboardData: {
        setData: (type: string, value: string) => data.set(type, value),
      },
    } as unknown as ClipboardEvent,
    getText: () => data.get("text/plain") ?? null,
  };
}

describe("ClipboardPlugin", () => {
  let addSpy: ReturnType<typeof vi.fn>;
  let removeSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // 先 stub document（node 环境无 DOM），再 install
    addSpy = vi.fn();
    removeSpy = vi.fn();
    vi.stubGlobal("document", {
      addEventListener: addSpy,
      removeEventListener: removeSpy,
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /** 创建已安装插件的上下文，返回 copy 处理器和 store 操作入口 */
  function setup(config?: ConstructorParameters<typeof ClipboardPlugin<Row>>[0]) {
    const ctx = createContext<Row>("id");
    const plugin = new ClipboardPlugin<Row>(config);
    plugin.install(ctx.ctx);
    ctx.store.dispatch({ type: "SET_DATA", data: DATA });
    ctx.store.dispatch({ type: "SET_COLUMNS", columns: COLS });

    const calls = addSpy.mock.calls.filter((c) => c[0] === "copy");
    const handler = calls[calls.length - 1][1] as (e: ClipboardEvent) => void;
    return { ...ctx, handler, plugin };
  }

  describe("复制范围推导", () => {
    it("无选中无焦点：不拦截，放行默认行为", () => {
      const { handler } = setup();
      const { event, getText } = makeCopyEvent();

      handler(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
      expect(getText()).toBeNull();
    });

    it("选中单行：复制该行全部数据列（排除 selection 列）", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 2 });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(event.preventDefault).toHaveBeenCalled();
      expect(getText()).toBe("Bob\t30");
    });

    it("选中多行：每行一条记录，\\n 分隔", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "SELECT_ALL", rowKeys: [1, 3] });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(getText()).toBe("Alice\t25\nCarol\t35");
    });

    it("选中行按 processedData 顺序输出（非选中顺序）", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "SELECT_ALL", rowKeys: [3, 1] });

      const { event, getText } = makeCopyEvent();
      handler(event);

      // processedData 顺序是 1,2,3，选中 1 和 3 → Alice 行在前
      expect(getText()).toBe("Alice\t25\nCarol\t35");
    });

    it("选中项不在当前数据中（如筛选后）：放行默认行为", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 99 });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
      expect(getText()).toBeNull();
    });

    it("无选中但有焦点单元格：复制单格值", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 1, colIndex: 2 } });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(getText()).toBe("30");
    });

    it("焦点指向 selection 列：不复制（功能列无业务值）", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 0 } });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
      expect(getText()).toBeNull();
    });

    it("选中优先于焦点：两者都存在时复制选中行", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "SET_FOCUSED_CELL", cell: { rowIndex: 0, colIndex: 1 } });
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 3 });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(getText()).toBe("Carol\t35");
    });
  });

  describe("编辑态", () => {
    it("编辑中不拦截：input 内原生复制正常工作", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });
      store.dispatch({ type: "START_EDIT", cell: { rowIndex: 0, colIndex: 1 }, value: "Alice" });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(event.preventDefault).not.toHaveBeenCalled();
      expect(getText()).toBeNull();
    });
  });

  describe("TSV 格式", () => {
    it("写入 text/plain 类型", () => {
      const { store, handler } = setup();
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });

      const dataMap = new Map<string, string>();
      const event = {
        preventDefault: vi.fn(),
        clipboardData: { setData: (t: string, v: string) => dataMap.set(t, v) },
      } as unknown as ClipboardEvent;
      handler(event);

      expect(dataMap.get("text/plain")).toBe("Alice\t25");
    });

    it("null/undefined 值序列化为空字符串", () => {
      const { store, handler } = setup();
      const data = [{ id: 1, name: null, age: undefined } as unknown as Row];
      store.dispatch({ type: "SET_DATA", data });
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(getText()).toBe("\t");
    });

    it("includeHeader: true 时首行为列标题", () => {
      const { store, handler } = setup({ includeHeader: true });
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(getText()).toBe("姓名\t年龄\nAlice\t25");
    });

    it("formatCell 自定义序列化生效", () => {
      const { store, handler } = setup({
        formatCell: (value, _row, colKey) => (colKey === "age" ? `${value}岁` : String(value ?? "")),
      });
      store.dispatch({ type: "TOGGLE_SELECT", rowKey: 1 });

      const { event, getText } = makeCopyEvent();
      handler(event);

      expect(getText()).toBe("Alice\t25岁");
    });
  });

  describe("生命周期", () => {
    it("install 时注册 copy 监听器", () => {
      setup();

      expect(addSpy).toHaveBeenCalledWith("copy", expect.any(Function));
    });

    it("destroy 后解绑 copy 监听器", () => {
      const { plugin } = setup();

      plugin.destroy();

      expect(removeSpy).toHaveBeenCalledWith("copy", expect.any(Function));
    });
  });
});
