import { describe, expect, it, vi } from "vitest";
import { EventBus } from "../core/EventBus";

describe("EventBus", () => {
  it("on + emit：监听器收到 payload", () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on("sort:change", handler);

    bus.emit("sort:change", { key: "name", dir: "asc" });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(handler).toHaveBeenCalledWith({ key: "name", dir: "asc" });
  });

  it("同一事件多个监听器都触发", () => {
    const bus = new EventBus();
    const a = vi.fn();
    const b = vi.fn();
    bus.on("cell:click", a);
    bus.on("cell:click", b);

    bus.emit("cell:click", {
      rowIndex: 0,
      colIndex: 0,
      row: {},
      column: { key: "id", title: "ID", width: 10 },
      area: null,
      cellRect: { x: 0, y: 0, width: 0, height: 0 },
    });

    expect(a).toHaveBeenCalledTimes(1);
    expect(b).toHaveBeenCalledTimes(1);
  });

  it("不同事件互不干扰", () => {
    const bus = new EventBus();
    const sortHandler = vi.fn();
    const selectHandler = vi.fn();
    bus.on("sort:change", sortHandler);
    bus.on("selection:change", selectHandler);

    bus.emit("sort:change", { key: null, dir: null });

    expect(sortHandler).toHaveBeenCalledTimes(1);
    expect(selectHandler).not.toHaveBeenCalled();
  });

  it("on 返回的取消订阅函数生效", () => {
    const bus = new EventBus();
    const handler = vi.fn();
    const unsub = bus.on("row:expand", handler);

    unsub();
    bus.emit("row:expand", { rowKey: 1, expanded: true });

    expect(handler).not.toHaveBeenCalled();
  });

  it("off 移除指定监听器", () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on("row:expand", handler);

    bus.off("row:expand", handler);
    bus.emit("row:expand", { rowKey: 1, expanded: true });

    expect(handler).not.toHaveBeenCalled();
  });

  it("once 只触发一次", () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.once("after:render", handler);

    bus.emit("after:render", {});
    bus.emit("after:render", {});

    expect(handler).toHaveBeenCalledTimes(1);
  });

  it("监听器抛错不影响其他监听器", () => {
    const bus = new EventBus();
    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const bad = vi.fn(() => {
      throw new Error("boom");
    });
    const good = vi.fn();
    bus.on("state:changed", bad);
    bus.on("state:changed", good);

    bus.emit("state:changed", { prevState: null, nextState: {}, changedKeys: [] });

    expect(bad).toHaveBeenCalledTimes(1);
    expect(good).toHaveBeenCalledTimes(1);
    expect(errorSpy).toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it("clear 清空所有监听", () => {
    const bus = new EventBus();
    const handler = vi.fn();
    bus.on("sort:change", handler);

    bus.clear();
    bus.emit("sort:change", { key: null, dir: null });

    expect(handler).not.toHaveBeenCalled();
  });
});
