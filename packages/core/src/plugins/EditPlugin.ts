// plugins/EditPlugin.ts

import { Plugin, PluginContext } from "./Plugin";
import { isCheckboxColumn } from "./checkbox";

export class EditPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "edit";
  private unsubscribers: (() => void)[] = [];

  install(ctx: PluginContext<T>) {
    const unsub = ctx.eventBus.on("cell:dblclick", ({ rowIndex, colIndex, column, row }) => {
      if (!column.editable) return;
      if (isCheckboxColumn(column)) return;

      const value = String((row as T)[column.key as keyof T] ?? "");
      ctx.store.dispatch({
        type: "START_EDIT",
        cell: { rowIndex, colIndex },
        value,
      });
    });

    this.unsubscribers.push(unsub);
  }

  destroy() {
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
