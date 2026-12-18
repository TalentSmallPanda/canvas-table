import { describe, expect, it } from "vitest";
import { MergeCellManager } from "../core/MergeCellManager";

describe("MergeCellManager", () => {
  /** 2x2 合并：起始 (1,1)，跨 2 行 2 列 */
  const MERGES = [{ row: 1, col: 1, rowSpan: 2, colSpan: 2 }];

  it("setMerges 后起始格可查到合并信息", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.getMerge(1, 1)).toEqual({ row: 1, col: 1, rowSpan: 2, colSpan: 2 });
  });

  it("起始格不算被覆盖", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.isCovered(1, 1)).toBe(false);
  });

  it("合并区域内非起始格被标记覆盖", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.isCovered(1, 2)).toBe(true);
    expect(m.isCovered(2, 1)).toBe(true);
    expect(m.isCovered(2, 2)).toBe(true);
  });

  it("合并区域外的格子不受影响", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.isCovered(0, 0)).toBe(false);
    expect(m.isCovered(3, 3)).toBe(false);
    expect(m.isCovered(1, 0)).toBe(false);
    expect(m.isCovered(0, 1)).toBe(false);
  });

  it("getOriginCell：被覆盖格归一化到起始格", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.getOriginCell(2, 2)).toEqual({ row: 1, col: 1 });
    expect(m.getOriginCell(1, 2)).toEqual({ row: 1, col: 1 });
    expect(m.getOriginCell(2, 1)).toEqual({ row: 1, col: 1 });
  });

  it("getOriginCell：普通格返回自身坐标", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.getOriginCell(0, 0)).toEqual({ row: 0, col: 0 });
    expect(m.getOriginCell(5, 5)).toEqual({ row: 5, col: 5 });
  });

  it("getOriginCell：起始格返回自身", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.getOriginCell(1, 1)).toEqual({ row: 1, col: 1 });
  });

  it("多个合并且互不干扰", () => {
    const m = new MergeCellManager();
    m.setMerges([
      { row: 0, col: 0, rowSpan: 2, colSpan: 1 },
      { row: 0, col: 2, rowSpan: 1, colSpan: 2 },
    ]);

    expect(m.getOriginCell(1, 0)).toEqual({ row: 0, col: 0 });
    expect(m.getOriginCell(0, 3)).toEqual({ row: 0, col: 2 });
    expect(m.isCovered(1, 2)).toBe(false);
  });

  it("getAllMerges 返回全部规则", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);

    expect(m.getAllMerges()).toEqual(MERGES);
  });

  it("setMerges 全量替换旧规则", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);
    m.setMerges([{ row: 0, col: 0, rowSpan: 1, colSpan: 1 }]);

    expect(m.getAllMerges()).toEqual([{ row: 0, col: 0, rowSpan: 1, colSpan: 1 }]);
    // 旧合并的覆盖标记被清除
    expect(m.isCovered(2, 2)).toBe(false);
    expect(m.getMerge(1, 1)).toBeUndefined();
  });

  it("setMerges 空数组清空全部", () => {
    const m = new MergeCellManager();
    m.setMerges(MERGES);
    m.setMerges([]);

    expect(m.getAllMerges()).toEqual([]);
    expect(m.isCovered(1, 2)).toBe(false);
  });

  describe("getVisibleMerges", () => {
    const m = new MergeCellManager();
    m.setMerges([
      { row: 0, col: 0, rowSpan: 3, colSpan: 1 }, // 跨 [0,2]
      { row: 5, col: 0, rowSpan: 1, colSpan: 1 }, // [5,5]
      { row: 8, col: 0, rowSpan: 2, colSpan: 1 }, // [8,9]
    ]);

    it("可见范围 [3,6)：跨入范围的合并（0+3=2 不在，5 在）", () => {
      // 合并1 结束于 row2 < 3，不可见；合并2 [5,5] 可见；合并3 [8,9] 不可见
      expect(m.getVisibleMerges(3, 6)).toEqual([{ row: 5, col: 0, rowSpan: 1, colSpan: 1 }]);
    });

    it("起始行在范围外但跨越到范围内（虚拟滚动场景）", () => {
      // 可见 [2,4)：合并1 起始 0 < 2 但结束 2 >= 2 → 可见
      expect(m.getVisibleMerges(2, 4)).toEqual([{ row: 0, col: 0, rowSpan: 3, colSpan: 1 }]);
    });

    it("空范围返回空", () => {
      expect(m.getVisibleMerges(20, 30)).toEqual([]);
    });
  });
});
