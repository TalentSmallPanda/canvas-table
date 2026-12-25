// plugins/SortPlugin.ts

import { Plugin, PluginContext } from "./Plugin";

export class SortPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "sort";
  private unsubscribers: (() => void)[] = [];

  install(ctx: PluginContext<T>) {
    const unsub = ctx.eventBus.on("header:click", ({ column, area }) => {
      if (column.sortable === false) return;
      if (area?.id !== "sort") return;

      const state = ctx.store.getState();
      let nextKey: string | null = column.key as string;
      let nextDir: "asc" | "desc" | null = "asc";

      if (state.sortKey === column.key) {
        if (state.sortDir === "asc") {
          nextDir = "desc";
        } else if (state.sortDir === "desc") {
          nextKey = null;
          nextDir = null;
        }
      }

      ctx.store.dispatch({ type: "SET_SORT", key: nextKey, dir: nextDir });
      ctx.eventBus.emit("sort:change", { key: nextKey, dir: nextDir });
    });

    this.unsubscribers.push(unsub);
  }

  destroy() {
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
