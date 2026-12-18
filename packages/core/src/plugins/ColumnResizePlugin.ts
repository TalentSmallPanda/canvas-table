// plugins/ColumnResizePlugin.ts

import { Column, TableState } from "../core/types";
import { Plugin, PluginContext } from "./Plugin";

export class ColumnResizePlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "column-resize";
  private unsubscribers: (() => void)[] = [];
  /** 当前拖拽的清理函数（解绑 window 监听器），防止 mouseup 丢失导致监听器叠加 */
  private cleanup: (() => void) | null = null;

  install(ctx: PluginContext<T>) {
    const unsub = ctx.eventBus.on("mouse:down", ({ x, rawEvent, isHeader }) => {
      if (!isHeader) return;

      const state = ctx.store.getState();
      const colIndex = this.findResizeHandle(x, state);
      if (colIndex === -1) return;

      rawEvent.stopPropagation();
      rawEvent.preventDefault();

      // 上一次拖拽的监听器若未清理（mouseup 丢失），先解绑，避免叠加
      this.teardown();

      const startX = rawEvent.clientX;
      const startWidth = state.columns[colIndex].width;

      const onMove = (me: MouseEvent) => {
        const delta = me.clientX - startX;
        const minWidth = state.columns[colIndex].minWidth ?? 40;
        const maxWidth = state.columns[colIndex].maxWidth ?? Infinity;
        const newWidth = Math.max(minWidth, Math.min(maxWidth, startWidth + delta));

        ctx.store.dispatch({
          type: "RESIZE_COLUMN",
          colIndex,
          width: newWidth,
        });
      };

      const onUp = () => {
        this.teardown();

        ctx.eventBus.emit("column:resize", {
          colIndex,
          width: ctx.store.getState().columns[colIndex].width,
        });
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      this.cleanup = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
    });

    this.unsubscribers.push(unsub);
  }

  private teardown() {
    this.cleanup?.();
    this.cleanup = null;
  }

  private findResizeHandle(x: number, state: TableState<T>): number {
    const { columns, scroll } = state;
    const hw = 6;

    // 1. 左固定列
    let accX = 0;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      if (col.fixed === "left") {
        accX += col.width;
        if (Math.abs(x - accX) <= hw && col.resizable !== false) return i;
      }
    }

    // 2. 滚动列
    const fixedWidth = columns
      .filter((c: Column<T>) => c.fixed === "left")
      .reduce((s: number, c: Column<T>) => s + (c.width || 0), 0);

    let scrollAccX = fixedWidth - scroll.scrollLeft;
    for (let i = 0; i < columns.length; i++) {
      const col = columns[i];
      if (col.fixed) continue;
      scrollAccX += col.width;
      if (scrollAccX > fixedWidth && Math.abs(x - scrollAccX) <= hw && col.resizable !== false) {
        return i;
      }
    }

    // 3. 右固定列（从右往左遍历，位置与 Viewport.computeColumnLayout 一致）
    const rightFixedWidth = columns
      .filter((c: Column<T>) => c.fixed === "right")
      .reduce((s: number, c: Column<T>) => s + (c.width || 0), 0);
    const scrollableWidth = columns
      .filter((c: Column<T>) => !c.fixed)
      .reduce((s: number, c: Column<T>) => s + (c.width || 0), 0);
    const contentWidth = Math.min(scroll.clientWidth || 0, fixedWidth + scrollableWidth + rightFixedWidth);

    let rightAcc = 0;
    for (let i = columns.length - 1; i >= 0; i--) {
      const col = columns[i];
      if (col.fixed !== "right") continue;
      rightAcc += col.width;
      const rightEdge = contentWidth - rightAcc + col.width;
      if (Math.abs(x - rightEdge) <= hw && col.resizable !== false) return i;
    }

    return -1;
  }

  destroy() {
    this.teardown();
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
