// plugins/Plugin.ts

import { EventBus } from "../core/EventBus";
import { StateStore } from "../core/StateStore";
import { RenderEngine } from "../render/RenderEngine";

export interface PluginContext<T extends Record<string, any>> {
  eventBus: EventBus;
  store: StateStore<T>;
  renderEngine: RenderEngine<T>;
  getContainer: () => HTMLDivElement | null;
  getCanvas: () => HTMLCanvasElement | null;
}

export interface Plugin<T extends Record<string, any>> {
  name: string;
  install(context: PluginContext<T>): void;
  destroy?(): void;
}
