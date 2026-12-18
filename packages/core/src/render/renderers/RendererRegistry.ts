// render/renderers/RendererRegistry.ts

import { CellRenderer } from "./CellRenderer";
import { CheckboxRenderer } from "./CheckboxRenderer";
import { TextRenderer } from "./TextRenderer";

export class RendererRegistry {
  private renderers = new Map<string, CellRenderer>();

  constructor() {
    // 注册内置渲染器
    this.register("text", new TextRenderer());
    this.register("checkbox", new CheckboxRenderer());
  }

  register(name: string, renderer: CellRenderer): void {
    this.renderers.set(name, renderer);
  }

  get(name: string): CellRenderer {
    return this.renderers.get(name) || this.renderers.get("text")!;
  }

  has(name: string): boolean {
    return this.renderers.has(name);
  }
}
