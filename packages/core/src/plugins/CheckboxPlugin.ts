// plugins/CheckboxPlugin.ts

import { Plugin, PluginContext } from "./Plugin";

export interface CheckboxPluginOptions {
  /**
   * 是否启用表头全选 checkbox（selection 列表头的全选/取消全选）。
   * 默认 false：只响应行勾选，不监听表头全选事件。
   */
  headerCheckbox?: boolean;
}

/**
 * 勾选插件：点击 checkbox 列（key: "selection"）切换行的勾选态。
 *
 * 勾选态（checkedRowKeys）独立于行选中态（selectedRowKeys）：
 * - 点 checkbox 只改勾选，不高亮行
 * - 行高亮由 selectedRowKeys 驱动，需要"点 checkbox 同时选中行"时
 *   由使用方自行监听 check:change 后 dispatch TOGGLE_SELECT 联动
 *
 * 可选：headerCheckbox 开启时，监听表头全选事件（全选/取消全选当前可见行）。
 */
export class CheckboxPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "checkbox";
  private unsubscribers: (() => void)[] = [];
  private rowKey: keyof T;
  private headerCheckbox: boolean;

  constructor(rowKey: keyof T, options?: CheckboxPluginOptions) {
    this.rowKey = rowKey;
    this.headerCheckbox = options?.headerCheckbox ?? false;
  }

  install(ctx: PluginContext<T>) {
    const unsub = ctx.eventBus.on("cell:click", ({ column, row }) => {
      if (column.key !== "selection") return;

      const key = (row as T)[this.rowKey];
      ctx.store.dispatch({ type: "TOGGLE_CHECK", rowKey: key });
      ctx.eventBus.emit("check:change", {
        checkedKeys: ctx.store.getState().checkedRowKeys,
      });
    });
    this.unsubscribers.push(unsub);

    // 表头全选 checkbox：全选/取消全选当前可见行（仅 headerCheckbox 开启时）
    if (this.headerCheckbox) {
      const unsubHeader = ctx.eventBus.on("header:checkbox-click", () => {
        const state = ctx.store.getState();
        const allKeys = state.processedData.map((r) => r[this.rowKey]);
        const allChecked = allKeys.length > 0 && allKeys.every((k) => state.checkedRowKeys.has(k));

        if (allChecked) {
          ctx.store.dispatch({ type: "CLEAR_CHECK" });
        } else {
          ctx.store.dispatch({ type: "CHECK_ALL", rowKeys: allKeys });
        }
        ctx.eventBus.emit("check:change", {
          checkedKeys: ctx.store.getState().checkedRowKeys,
        });
      });
      this.unsubscribers.push(unsubHeader);
    }
  }

  destroy() {
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
