// plugins/SelectionPlugin.ts

import { Plugin, PluginContext } from "./Plugin";
import { isCheckboxColumn } from "./checkbox";

/** 行选中模式 */
export type SelectionMode = "multiple" | "single";

export interface SelectionPluginOptions {
  /**
   * 选中模式：
   * - "multiple"（默认）：点击行切换选中/取消，可多选
   * - "single"：点击行替换选中（再点同一行取消），始终最多选中一行
   */
  mode?: SelectionMode;
}

/**
 * 行选中插件：点击行任意单元格（非 checkbox 列）切换行选中态（行高亮）。
 *
 * 与勾选（CheckboxPlugin / checkedRowKeys）完全解耦：
 * - 本插件监听非 selection 列的 cell:click → 选中行
 * - CheckboxPlugin 监听 selection 列的 cell:click → 勾选
 * - 两者可同时安装，互不干扰：点 checkbox 只勾选，点行其他区域只选中
 */
export class SelectionPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "selection";
  private unsubscribers: (() => void)[] = [];
  private rowKey: keyof T;
  private mode: SelectionMode;

  constructor(rowKey: keyof T, options?: SelectionPluginOptions) {
    this.rowKey = rowKey;
    this.mode = options?.mode ?? "multiple";
  }

  install(ctx: PluginContext<T>) {
    const unsub = ctx.eventBus.on("cell:click", ({ column, row }) => {
      // 排除 checkbox 列：checkbox 列由 CheckboxPlugin 负责勾选，不参与行选中
      if (isCheckboxColumn(column)) return;

      const key = (row as T)[this.rowKey];
      if (this.mode === "single") {
        ctx.store.dispatch({ type: "SELECT_ROW", rowKey: key });
      } else {
        ctx.store.dispatch({ type: "TOGGLE_SELECT", rowKey: key });
      }
      ctx.eventBus.emit("selection:change", {
        selectedKeys: ctx.store.getState().selectedRowKeys,
      });
    });

    this.unsubscribers.push(unsub);
  }

  destroy() {
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
