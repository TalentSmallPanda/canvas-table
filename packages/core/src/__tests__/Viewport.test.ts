import { describe, expect, it } from "vitest";
import { Viewport } from "../render/Viewport";
import type { Column, ScrollState } from "../core/types";

interface Row {
  id: number;
  name: string;
  age: number;
  op: string;
}

const COLS: Column<Row>[] = [
  { key: "id", title: "ID", width: 100, fixed: "left" },
  { key: "name", title: "姓名", width: 150 },
  { key: "age", title: "年龄", width: 100 },
  { key: "op", title: "操作", width: 80, fixed: "right" },
];

const SCROLL: ScrollState = { scrollTop: 0, scrollLeft: 0, clientWidth: 400, clientHeight: 300 };

describe("Viewport", () => {
  const vp = new Viewport(40, 36); // headerHeight=40, rowHeight=36

  describe("getVisibleRows", () => {
    it("未滚动：从第 0 行开始，可见数 = ceil(300/36)+1 = 10", () => {
      const r = vp.getVisibleRows(SCROLL, 100);
      expect(r).toEqual({ start: 0, end: 10 });
    });

    it("滚动后起始行按 rowHeight 折算", () => {
      const scroll = { ...SCROLL, scrollTop: 360 }; // 360/36 = 10
      const r = vp.getVisibleRows(scroll, 100);
      expect(r).toEqual({ start: 10, end: 20 });
    });

    it("非整数 scrollTop 向下取整", () => {
      const scroll = { ...SCROLL, scrollTop: 370 }; // 370/36 = 10.27 → 10
      const r = vp.getVisibleRows(scroll, 100);
      expect(r.start).toBe(10);
    });

    it("end 不超过总行数", () => {
      const r = vp.getVisibleRows(SCROLL, 5);
      expect(r).toEqual({ start: 0, end: 5 });
    });

    it("滚动到底部附近：start 不为负，end 封顶", () => {
      const scroll = { ...SCROLL, scrollTop: 3599 }; // 3599/36 = 99.97 → 99
      const r = vp.getVisibleRows(scroll, 100);
      expect(r).toEqual({ start: 99, end: 100 });
    });
  });

  describe("computeColumnLayout", () => {
    it("左固定列 x 依次累加", () => {
      const layout = vp.computeColumnLayout(COLS, SCROLL);

      expect(layout.leftFixed).toEqual([{ col: COLS[0], x: 0 }]);
      expect(layout.leftFixedWidth).toBe(100);
    });

    it("滚动列 x 相对滚动区累加，colIndex 为原始索引", () => {
      const layout = vp.computeColumnLayout(COLS, SCROLL);

      expect(layout.scrollable).toEqual([
        { col: COLS[1], x: 0, colIndex: 1 },
        { col: COLS[2], x: 150, colIndex: 2 },
      ]);
    });

    it("右固定列贴容器右侧（总宽 > 容器宽）", () => {
      const layout = vp.computeColumnLayout(COLS, SCROLL);

      // contentWidth = min(400, 430) = 400，右固定 x = 400-80 = 320
      expect(layout.rightFixed).toEqual([{ col: COLS[3], x: 320 }]);
      expect(layout.rightFixedWidth).toBe(80);
    });

    it("总宽小于容器宽时，右固定列紧跟滚动列（不贴边）", () => {
      const narrowCols: Column<Row>[] = [
        { key: "id", title: "ID", width: 100, fixed: "left" },
        { key: "name", title: "姓名", width: 100 },
        { key: "op", title: "操作", width: 80, fixed: "right" },
      ];
      const layout = vp.computeColumnLayout(narrowCols, SCROLL);

      // contentWidth = min(400, 280) = 280，右固定 x = 280-80 = 200
      expect(layout.rightFixed[0].x).toBe(200);
    });

    it("totalWidth = 左固定 + 滚动 + 右固定", () => {
      const layout = vp.computeColumnLayout(COLS, SCROLL);
      expect(layout.totalWidth).toBe(430);
    });

    it("无固定列时全部为滚动列", () => {
      const plain: Column<Row>[] = [COLS[1], COLS[2]];
      const layout = vp.computeColumnLayout(plain, SCROLL);

      expect(layout.leftFixed).toHaveLength(0);
      expect(layout.rightFixed).toHaveLength(0);
      expect(layout.scrollable).toHaveLength(2);
      expect(layout.leftFixedWidth).toBe(0);
    });
  });

  describe("getVisibleScrollCols", () => {
    // 滚动列：name(x=0,w=150) age(x=150,w=100)
    const layout = vp.computeColumnLayout(COLS, SCROLL);

    it("未滚动：可见 [0, 2)（全部 + 缓冲）", () => {
      const r = vp.getVisibleScrollCols(layout.scrollable, SCROLL, layout.leftFixedWidth);
      expect(r).toEqual({ start: 0, end: 2 });
    });

    it("横向滚动后裁剪可见列并加缓冲", () => {
      // scrollLeft=160：name 右边缘 150 < 160 不可见，age [150,250) 可见
      const scroll = { ...SCROLL, scrollLeft: 160 };
      const r = vp.getVisibleScrollCols(layout.scrollable, scroll, layout.leftFixedWidth);
      // start = 1-1 = 0（缓冲），end = 2+1 = 2
      expect(r).toEqual({ start: 0, end: 2 });
    });

    it("缓冲不越界（start 不为负，end 不超列数）", () => {
      const scroll = { ...SCROLL, scrollLeft: 0 };
      const r = vp.getVisibleScrollCols(layout.scrollable, scroll, layout.leftFixedWidth);
      expect(r.start).toBeGreaterThanOrEqual(0);
      expect(r.end).toBeLessThanOrEqual(layout.scrollable.length);
    });
  });

  describe("getRowScreenY", () => {
    it("未滚动：行 Y = rowIndex * rowHeight + headerHeight", () => {
      expect(vp.getRowScreenY(0, 0)).toBe(40);
      expect(vp.getRowScreenY(2, 0)).toBe(112); // 2*36+40
    });

    it("滚动后补偿 scrollTop", () => {
      expect(vp.getRowScreenY(10, 360)).toBe(40); // 10*36-360+40
    });

    it("滚出视口顶部的行 Y 为负", () => {
      expect(vp.getRowScreenY(0, 360)).toBe(-320);
    });
  });
});
