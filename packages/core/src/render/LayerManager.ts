// render/LayerManager.ts

/**
 * 两层 Canvas 架构：
 *
 * Layer 0 (content)     - 表头、文字、图标、单元格内容、列竖线
 *                         变化频率：中（滚动时需更新）
 *
 * Layer 1 (overlay)     - hover 高亮、焦点框、拖拽浮层、阴影、合计行
 *                         变化频率：高（鼠标移动时更新）
 *
 * 最终由 compose() 合成到主 Canvas 上
 */

export type LayerName = "content" | "overlay";

interface LayerInfo {
  canvas: OffscreenCanvas | HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;
  dirty: boolean;
}

export class LayerManager {
  private layers = new Map<LayerName, LayerInfo>();
  private width = 0;
  private height = 0;
  private dpr = 1;
  private useOffscreen: boolean;

  constructor() {
    this.useOffscreen = typeof OffscreenCanvas !== "undefined";
  }

  /**
   * 初始化/调整画布尺寸
   */
  resize(width: number, height: number, dpr: number) {
    // 尺寸未变且 layers 已存在时跳过；若 layers 被 destroy 清空（如 TableDOM 重建），需重新创建
    if (this.width === width && this.height === height && this.dpr === dpr && this.layers.size > 0) return;

    this.width = width;
    this.height = height;
    this.dpr = dpr;

    const names: LayerName[] = ["content", "overlay"];
    for (const name of names) {
      const canvas = this.createCanvas(width * dpr, height * dpr);
      const ctx = canvas.getContext("2d")!;
      (ctx as CanvasRenderingContext2D).scale(dpr, dpr);

      this.layers.set(name, { canvas, ctx, dirty: true });
    }
  }

  private createCanvas(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
    if (this.useOffscreen) {
      return new OffscreenCanvas(w, h);
    }
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    return canvas;
  }

  /**
   * 获取指定层的 context（用于绘制）
   */
  getContext(name: LayerName): CanvasRenderingContext2D {
    const layer = this.layers.get(name);
    if (!layer) throw new Error(`Layer "${name}" not found`);
    return layer.ctx as CanvasRenderingContext2D;
  }

  /**
   * 标记某层为脏
   */
  markDirty(name: LayerName) {
    const layer = this.layers.get(name);
    if (layer) layer.dirty = true;
  }

  markAllDirty() {
    for (const layer of this.layers.values()) {
      layer.dirty = true;
    }
  }

  isDirty(name: LayerName): boolean {
    return this.layers.get(name)?.dirty ?? false;
  }

  /**
   * 清除指定层
   */
  clear(name: LayerName) {
    const layer = this.layers.get(name);
    if (layer) {
      layer.ctx.clearRect(0, 0, this.width, this.height);
    }
  }

  /**
   * 标记某层已完成绘制
   */
  markClean(name: LayerName) {
    const layer = this.layers.get(name);
    if (layer) layer.dirty = false;
  }

  /**
   * 将所有层按顺序合成到目标 Canvas
   */
  compose(targetCtx: CanvasRenderingContext2D) {
    targetCtx.clearRect(0, 0, this.width, this.height);

    const order: LayerName[] = ["content", "overlay"];
    for (const name of order) {
      const layer = this.layers.get(name);
      if (layer) {
        targetCtx.drawImage(layer.canvas, 0, 0, this.width, this.height);
      }
    }
  }

  /**
   * 判断是否有任何层需要重绘
   */
  hasAnyDirty(): boolean {
    for (const layer of this.layers.values()) {
      if (layer.dirty) return true;
    }
    return false;
  }

  destroy() {
    this.layers.clear();
  }
}
