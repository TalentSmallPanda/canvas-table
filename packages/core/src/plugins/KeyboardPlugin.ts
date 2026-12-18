// plugins/KeyboardPlugin.ts

import { Plugin, PluginContext } from "./Plugin";

/** 空格键在 selection 列的行为 */
export type SpaceAction = "check" | "select" | "none";

export interface KeyboardPluginOptions {
  /**
   * 空格键在 selection 列的行为：
   * - "check"（默认）：切换勾选态（checkedRowKeys）
   * - "select"：切换行选中态（selectedRowKeys，多选语义）
   * - "none"：不响应（如单选场景）
   */
  spaceAction?: SpaceAction;
  /**
   * 是否开启行选中：开启时，空格键在非 checkbox 列切换行选中态。
   * 与 spaceAction 配合：selection 列走 spaceAction，其他列走本开关。
   */
  rowSelection?: boolean;
}

export class KeyboardPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "keyboard";
  private unsubscribers: (() => void)[] = [];
  private spaceAction: SpaceAction;
  private rowSelection: boolean;

  constructor(options?: KeyboardPluginOptions) {
    this.spaceAction = options?.spaceAction ?? "check";
    this.rowSelection = options?.rowSelection ?? false;
  }

  install(ctx: PluginContext<T>) {
    const handler = (e: KeyboardEvent) => {
      const state = ctx.store.getState();
      if (state.editingCell) return;

      const { focusedCell } = state;
      if (!focusedCell) return;

      const totalRows = state.processedData.length;
      const totalCols = state.columns.length;

      const moves: Record<string, () => { rowIndex: number; colIndex: number }> = {
        ArrowUp: () => ({
          rowIndex: Math.max(0, focusedCell.rowIndex - 1),
          colIndex: focusedCell.colIndex,
        }),
        ArrowDown: () => ({
          rowIndex: Math.min(totalRows - 1, focusedCell.rowIndex + 1),
          colIndex: focusedCell.colIndex,
        }),
        ArrowLeft: () => ({
          rowIndex: focusedCell.rowIndex,
          colIndex: Math.max(0, focusedCell.colIndex - 1),
        }),
        ArrowRight: () => ({
          rowIndex: focusedCell.rowIndex,
          colIndex: Math.min(totalCols - 1, focusedCell.colIndex + 1),
        }),
        Home: () => ({ rowIndex: focusedCell.rowIndex, colIndex: 0 }),
        End: () => ({ rowIndex: focusedCell.rowIndex, colIndex: totalCols - 1 }),
      };

      const moveFn = moves[e.key];
      if (moveFn) {
        e.preventDefault();
        ctx.store.dispatch({ type: "SET_FOCUSED_CELL", cell: moveFn() });
      }

      if (e.key === "Enter" && !state.editingCell) {
        const col = state.columns[focusedCell.colIndex];
        if (col && col.editable !== false && col.key !== "selection") {
          const row = state.processedData[focusedCell.rowIndex];
          ctx.store.dispatch({
            type: "START_EDIT",
            cell: focusedCell,
            value: String(row[col.key] ?? ""),
          });
        }
      }

      if (e.key === " ") {
        const col = state.columns[focusedCell.colIndex];
        if (!col) return;
        const row = state.processedData[focusedCell.rowIndex];
        const rowKey = ctx.store.getConfig().rowKey;

        if (col.key === "selection") {
          // checkbox 列：按 spaceAction 处理（勾选/选中/不响应）
          if (this.spaceAction === "none") return;
          e.preventDefault();
          if (this.spaceAction === "select") {
            ctx.store.dispatch({ type: "TOGGLE_SELECT", rowKey: row[rowKey] });
            ctx.eventBus.emit("selection:change", {
              selectedKeys: ctx.store.getState().selectedRowKeys,
            });
          } else {
            ctx.store.dispatch({ type: "TOGGLE_CHECK", rowKey: row[rowKey] });
            ctx.eventBus.emit("check:change", {
              checkedKeys: ctx.store.getState().checkedRowKeys,
            });
          }
        } else if (this.rowSelection) {
          // 非 checkbox 列：行选中开启时切换选中
          e.preventDefault();
          ctx.store.dispatch({ type: "TOGGLE_SELECT", rowKey: row[rowKey] });
          ctx.eventBus.emit("selection:change", {
            selectedKeys: ctx.store.getState().selectedRowKeys,
          });
        }
      }
    };

    document.addEventListener("keydown", handler);
    this.unsubscribers.push(() => document.removeEventListener("keydown", handler));
  }

  destroy() {
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
