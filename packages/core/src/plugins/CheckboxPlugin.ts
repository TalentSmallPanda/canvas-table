// plugins/CheckboxPlugin.ts

import { Plugin, PluginContext } from "./Plugin";
import { getCheckboxMode, getCheckedKey } from "./checkbox";

export interface CheckboxPluginOptions {
  /**
   * 是否启用表头全选 checkbox（selection 列表头的全选/取消全选）。
   * 默认 false：只响应行勾选，不监听表头全选事件。
   */
  headerCheckbox?: boolean;
}

/**
 * 勾选插件：统一处理 checkbox 列的点击（由 MouseHandler / KeyboardPlugin 派发 cell:click + area.id === "checkbox"）。
 *
 * 勾选态（checkedRowKeys）独立于行选中态（selectedRowKeys）：
 * - 点 checkbox 只改勾选，不高亮行
 * - 行高亮由 selectedRowKeys 驱动，需要"点 checkbox 同时选中行"时
 *   由使用方自行监听 check:change 后 dispatch TOGGLE_SELECT 联动
 *
 * 根据列模式（getCheckboxMode）分派：
 * - "controlled"：列声明了 rendererParams.checkedKey，勾选态绑定行数据字段，
 *   点击只派发 checkbox:toggle 事件，由使用方自行更新行数据（不操作全局 checkedRowKeys）
 * - "global"    ：操作全局 checkedRowKeys（selection 列）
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
    const unsub = ctx.eventBus.on("cell:click", ({ column, row, area }) => {
      if (area?.id !== "checkbox") return;
      const mode = getCheckboxMode(column);
      if (mode === "none") return;

      // 业务受控勾选：勾选态绑定行数据字段，派发 checkbox:toggle 由使用方处理
      if (mode === "controlled") {
        const checkedKey = getCheckedKey(column)!;
        ctx.eventBus.emit("checkbox:toggle", {
          row,
          column,
          checkedKey,
          checked: !!row[checkedKey as keyof T],
        });
        return;
      }

      // 全局勾选：操作 checkedRowKeys（mode === "global" 即 checkbox 列且无 checkedKey）
      const key = (row as T)[this.rowKey];
      ctx.store.dispatch({ type: "TOGGLE_CHECK", rowKey: key });
      ctx.eventBus.emit("check:change", {
        checkedKeys: ctx.store.getState().checkedRowKeys,
      });
    });
    this.unsubscribers.push(unsub);

    // 表头全选 checkbox：全选/取消全选当前可见行（仅 headerCheckbox 开启时）
    if (this.headerCheckbox) {
      const unsubHeader = ctx.eventBus.on("header:click", ({ area }) => {
        // 仅命中全选 checkbox 区域时触发
        if (area?.id !== "checkbox") return;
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
