import { describe, expect, it } from "vitest";
import { HitTest } from "../interaction/HitTest";
import type { Column, ScrollState } from "../core/types";
import type { ColumnLayout } from "../render/Viewport";

interface Row {
  id: number;
  name: string;
  op?: string;
}

const COLS: Column<Row>[] = [
  { key: "id", title: "ID", width: 100, fixed: "left" },
  { key: "name", title: "姓名", width: 150 },
];

const ROWS: Row[] = [
  { id: 1, name: "A" },
  { id: 2, name: "B" },
  { id: 3, name: "C" },
];

/** 布局：左固定 id(x=0,w=100)，滚动列 name(x=0,w=150)，leftFixedWidth=100 */
function makeLayout(overrides: Partial<ColumnLayout> = {}): ColumnLayout {
  return {
    leftFixed: [{ col: COLS[0], x: 0 }],
    rightFixed: [],
    scrollable: [{ col: COLS[1], x: 0, colIndex: 1 }],
    leftFixedWidth: 100,
    rightFixedWidth: 0,
    totalWidth: 250,
    totalHeight: 0,
    ...overrides,
  };
}

const SCROLL: ScrollState = { scrollTop: 0, scrollLeft: 0, clientWidth: 400, clientHeight: 300 };
const HEADER_H = 40;
const ROW_H = 36;

function hit(x: number, y: number, layout = makeLayout(), scroll = SCROLL, data = ROWS) {
  const ht = new HitTest<Row>();
  return ht.test(x, y, COLS, data, layout, scroll, HEADER_H, ROW_H);
}

describe("HitTest", () => {
  describe("表头区域", () => {
    it("命中左固定列表头", () => {
      const r = hit(50, 20);
      expect(r).toMatchObject({ zone: "header", colIndex: 0, isResizeHandle: false });
    });

    it("命中滚动列表头（未滚动时）", () => {
      const r = hit(150, 20);
      expect(r).toMatchObject({ zone: "header", colIndex: 1, isResizeHandle: false });
    });

    it("表头右边缘 6px 内识别为 resize 手柄", () => {
      // 左固定列右边缘 x=100，95~105 都算手柄
      const r = hit(103, 20);
      expect(r).toMatchObject({ zone: "header", colIndex: 0, isResizeHandle: true });
    });

    it("resizable: false 的列不出现 resize 手柄", () => {
      const cols: Column<Row>[] = [{ ...COLS[0], resizable: false }, COLS[1]];
      const ht = new HitTest<Row>();
      // x=103 在手柄区但该列禁用 resize → 回落为普通列命中；103 同时落在滚动列 [100,250) 内
      const r = ht.test(103, 20, cols, ROWS, makeLayout(), SCROLL, HEADER_H, ROW_H);
      expect(r).toMatchObject({ zone: "header", colIndex: 1, isResizeHandle: false });
    });

    it("表头空白区域返回 outside", () => {
      const r = hit(300, 20);
      expect(r).toEqual({ zone: "outside" });
    });
  });

  describe("表体区域", () => {
    it("命中单元格：行号按 scrollTop 折算", () => {
      // y = 40(表头) + 36(第2行) + 10 → rowIndex 1
      const r = hit(50, HEADER_H + ROW_H + 10);
      expect(r).toMatchObject({ zone: "cell", rowIndex: 1, colIndex: 0 });
      expect((r as any).row).toEqual(ROWS[1]);
    });

    it("滚动后行号补偿 scrollTop", () => {
      const scroll = { ...SCROLL, scrollTop: ROW_H * 2 };
      // y = 40 + 10，虚拟上对应第 2 行
      const r = hit(50, HEADER_H + 10, makeLayout(), scroll);
      expect(r).toMatchObject({ zone: "cell", rowIndex: 2 });
    });

    it("滚动后命中滚动列（screenX 补偿 scrollLeft）", () => {
      const scroll = { ...SCROLL, scrollLeft: 50 };
      // name 列屏幕区间 [100, 250)，scrollLeft=50 后实际命中数据 x=100+50=150 处的列
      const r = hit(120, HEADER_H + 10, makeLayout(), scroll);
      expect(r).toMatchObject({ zone: "cell", rowIndex: 0, colIndex: 1 });
    });

    it("行号超出数据范围返回 outside", () => {
      const r = hit(50, HEADER_H + ROW_H * 10);
      expect(r).toEqual({ zone: "outside" });
    });

    it("x 超出所有列返回 outside", () => {
      const r = hit(400, HEADER_H + 10);
      expect(r).toEqual({ zone: "outside" });
    });
  });

  describe("右固定列", () => {
    const opCol: Column<Row> = { key: "op", title: "操作", width: 80 };
    const layoutWithRight = makeLayout({
      rightFixed: [{ col: opCol, x: 320 }],
      rightFixedWidth: 80,
      totalWidth: 330,
    });
    const colsWithRight: Column<Row>[] = [...COLS, opCol];
    // clientWidth=400，右固定列 x = 400-80 = 320

    it("命中右固定列", () => {
      const ht = new HitTest<Row>();
      const r = ht.test(350, HEADER_H + 10, colsWithRight, ROWS, layoutWithRight, SCROLL, HEADER_H, ROW_H);
      expect(r).toMatchObject({ zone: "cell", colIndex: 2 });
    });

    it("右固定列右边缘识别 resize 手柄", () => {
      const ht = new HitTest<Row>();
      // 右固定列 x=320, width=80，右边缘 = 400，394~406 为手柄区
      const r = ht.test(398, 20, colsWithRight, ROWS, layoutWithRight, SCROLL, HEADER_H, ROW_H);
      expect(r).toMatchObject({ zone: "header", isResizeHandle: true });
    });
  });

  describe("表头全选 checkbox 命中", () => {
    const selCol: Column<Row> = {
      key: "selection",
      title: "",
      width: 45,
      fixed: "left",
      renderer: "checkbox",
      rendererParams: { headerCheckbox: true },
    };
    const selCols: Column<Row>[] = [selCol, COLS[1]];
    const selLayout: ColumnLayout = {
      leftFixed: [{ col: selCol, x: 0 }],
      rightFixed: [],
      scrollable: [{ col: COLS[1], x: 0, colIndex: 1 }],
      leftFixedWidth: 45,
      rightFixedWidth: 0,
      totalWidth: 195,
      totalHeight: 0,
    };

    it("headerCheckbox 开启：点在 checkbox 区域命中 isHeaderCheckbox", () => {
      const ht = new HitTest<Row>();
      // checkbox 16px 居中于 45px 列：x∈[14.5,30.5]，y∈[12,28]
      const r = ht.test(22, 20, selCols, ROWS, selLayout, SCROLL, HEADER_H, ROW_H);
      expect(r).toMatchObject({ zone: "header", colIndex: 0, isHeaderCheckbox: true });
    });

    it("headerCheckbox 开启：点在 checkbox 区域外不命中", () => {
      const ht = new HitTest<Row>();
      // x=40 在列内但超出 checkbox 区域
      const r = ht.test(40, 20, selCols, ROWS, selLayout, SCROLL, HEADER_H, ROW_H);
      expect(r.zone).toBe("header");
      expect((r as any).isHeaderCheckbox).toBe(false);
    });

    it("headerCheckbox 关闭：即使点在 checkbox 区域也不命中", () => {
      const noHeaderCol = { ...selCol, rendererParams: { headerCheckbox: false } };
      const noHeaderCols: Column<Row>[] = [noHeaderCol, COLS[1]];
      const layout: ColumnLayout = { ...selLayout, leftFixed: [{ col: noHeaderCol, x: 0 }] };
      const ht = new HitTest<Row>();
      const r = ht.test(22, 20, noHeaderCols, ROWS, layout, SCROLL, HEADER_H, ROW_H);
      expect(r.zone).toBe("header");
      expect((r as any).isHeaderCheckbox).toBe(false);
    });

    it("未设置 rendererParams：不命中", () => {
      const noParamsCol = { ...selCol, rendererParams: undefined };
      const noParamsCols: Column<Row>[] = [noParamsCol, COLS[1]];
      const layout: ColumnLayout = { ...selLayout, leftFixed: [{ col: noParamsCol, x: 0 }] };
      const ht = new HitTest<Row>();
      const r = ht.test(22, 20, noParamsCols, ROWS, layout, SCROLL, HEADER_H, ROW_H);
      expect(r.zone).toBe("header");
      expect((r as any).isHeaderCheckbox).toBe(false);
    });
  });

  describe("合并单元格归一化", () => {
    it("命中合并区域时归一化到起始格", () => {
      const ht = new HitTest<Row>();
      ht.setMergeManager({
        getOriginCell: (_row: number, _col: number) => ({ row: 0, col: 0 }),
      } as any);
      const r = ht.test(50, HEADER_H + ROW_H + 5, COLS, ROWS, makeLayout(), SCROLL, HEADER_H, ROW_H);
      expect(r).toMatchObject({ zone: "cell", rowIndex: 0, colIndex: 0 });
    });
  });
});
