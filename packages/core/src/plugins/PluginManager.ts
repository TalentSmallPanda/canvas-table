// plugins/PluginManager.ts

import { Plugin, PluginContext } from "./Plugin";

export class PluginManager<T extends Record<string, any>> {
  private plugins: Plugin<T>[] = [];
  private context: PluginContext<T>;

  constructor(context: PluginContext<T>) {
    this.context = context;
  }

  use(plugin: Plugin<T>): this {
    if (this.plugins.some((p) => p.name === plugin.name)) {
      console.warn(`Plugin "${plugin.name}" is already installed`);
      return this;
    }
    plugin.install(this.context);
    this.plugins.push(plugin);
    return this;
  }

  remove(name: string): void {
    const idx = this.plugins.findIndex((p) => p.name === name);
    if (idx !== -1) {
      this.plugins[idx].destroy?.();
      this.plugins.splice(idx, 1);
    }
  }

  get(name: string): Plugin<T> | undefined {
    return this.plugins.find((p) => p.name === name);
  }

  destroyAll(): void {
    for (const p of this.plugins) {
      p.destroy?.();
    }
    this.plugins = [];
  }
}
