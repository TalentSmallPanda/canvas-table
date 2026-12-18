// core/MergeCellManager.ts

import { MergeCell } from "./types";

/**
 * 职责：
 * 1. 维护合并规则
 * 2. 快速查询某个格子是否被合并覆盖
 * 3. 返回合并起始格的合并信息
 */
export class MergeCellManager {
  // "rowIndex-colIndex" → MergeCell（合并起始格）
  private mergeMap = new Map<string, MergeCell>();

  // "rowIndex-colIndex" → 被哪个合并起始格覆盖
  private coveredMap = new Map<string, string>();

  private key(row: number, col: number): string {
    return `${row}-${col}`;
  }

  /**
   * 设置合并规则（全量替换）
   */
  setMerges(merges: MergeCell[]) {
    this.mergeMap.clear();
    this.coveredMap.clear();

    for (const mc of merges) {
      const originKey = this.key(mc.row, mc.col);
      this.mergeMap.set(originKey, mc);

      // 标记所有被覆盖的格子
      for (let r = mc.row; r < mc.row + mc.rowSpan; r++) {
        for (let c = mc.col; c < mc.col + mc.colSpan; c++) {
          if (r === mc.row && c === mc.col) continue; // 起始格本身不标记为覆盖
          this.coveredMap.set(this.key(r, c), originKey);
        }
      }
    }
  }

  /**
   * 判断是否被覆盖（应跳过渲染）
   */
  isCovered(rowIndex: number, colIndex: number): boolean {
    return this.coveredMap.has(this.key(rowIndex, colIndex));
  }

  /**
   * 获取合并信息（仅合并起始格有值）
   */
  getMerge(rowIndex: number, colIndex: number): MergeCell | undefined {
    return this.mergeMap.get(this.key(rowIndex, colIndex));
  }

  /**
   * 点击命中时：如果点击的是被覆盖的格子，返回它所属的合并起始格
   */
  getOriginCell(rowIndex: number, colIndex: number): { row: number; col: number } {
    const covered = this.coveredMap.get(this.key(rowIndex, colIndex));
    if (covered) {
      const mc = this.mergeMap.get(covered)!;
      return { row: mc.row, col: mc.col };
    }
    return { row: rowIndex, col: colIndex };
  }

  /**
   * 返回所有合并规则
   */
  getAllMerges(): MergeCell[] {
    return Array.from(this.mergeMap.values());
  }

  /**
   * 给定可见行范围，返回所有"起始行在范围内 或 跨越到范围内"的合并格
   */
  getVisibleMerges(startRow: number, endRow: number): MergeCell[] {
    const result: MergeCell[] = [];
    for (const mc of this.mergeMap.values()) {
      const mergeEnd = mc.row + mc.rowSpan - 1;
      // 合并区域与可见区域有交集
      if (mergeEnd >= startRow && mc.row < endRow) {
        result.push(mc);
      }
    }
    return result;
  }
}
