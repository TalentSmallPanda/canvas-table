// render/DirtyManager.ts

export type DirtyRegion =
  | { type: "full" }
  | { type: "rows"; indices: number[] }
  | { type: "cells"; cells: { row: number; col: number }[] }
  | { type: "header" }
  | { type: "overlay" }; // 拖拽浮层等

export class DirtyManager {
  private regions: DirtyRegion[] = [];
  private isFull = false;

  markFull() {
    this.isFull = true;
    this.regions = [{ type: "full" }];
  }

  markRows(indices: number[]) {
    if (this.isFull) return;
    // 合并已有的行脏区
    const existing = this.regions.find((r) => r.type === "rows");
    if (existing) {
      existing.indices.push(...indices);
      // 去重
      existing.indices = [...new Set(existing.indices)];
    } else {
      this.regions.push({ type: "rows", indices: [...indices] });
    }

    // 如果脏行过多，自动升级为全量
    if (existing && existing.indices.length > 20) {
      this.markFull();
    }
  }

  markHeader() {
    if (this.isFull) return;
    if (!this.regions.some((r) => r.type === "header")) {
      this.regions.push({ type: "header" });
    }
  }

  markOverlay() {
    if (this.isFull) return;
    if (!this.regions.some((r) => r.type === "overlay")) {
      this.regions.push({ type: "overlay" });
    }
  }

  /**
   * 消费所有脏区域并重置
   */
  flush(): DirtyRegion[] {
    const result = this.regions;
    this.regions = [];
    this.isFull = false;
    return result;
  }

  hasDirty(): boolean {
    return this.regions.length > 0;
  }
}
