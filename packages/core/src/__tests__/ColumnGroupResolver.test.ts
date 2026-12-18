import { describe, expect, it } from "vitest";
import { ColumnGroupResolver } from "../core/ColumnGroupResolver";
import type { Column, ColumnGroup, ColumnNode } from "../core/types";

interface Row {
  name: string;
  age: number;
  email: string;
  id: number;
}

const NAME: Column<Row> = { key: "name", title: "姓名", width: 120 };
const AGE: Column<Row> = { key: "age", title: "年龄", width: 80 };
const EMAIL: Column<Row> = { key: "email", title: "邮箱", width: 200 };
const ID: Column<Row> = { key: "id", title: "ID", width: 100 };

/** 两级结构：基本信息(姓名+年龄) + 邮箱（叶子跨满两层） */
function twoLevelNodes(): ColumnNode<Row>[] {
  const group: ColumnGroup<Row> = { title: "基本信息", children: [NAME, AGE] };
  return [group, EMAIL];
}

describe("ColumnGroupResolver", () => {
  const resolver = new ColumnGroupResolver<Row>();

  describe("getMaxDepth", () => {
    it("纯叶子列深度为 1", () => {
      expect(resolver.getMaxDepth([NAME, AGE])).toBe(1);
    });

    it("两级分组深度为 2", () => {
      expect(resolver.getMaxDepth(twoLevelNodes())).toBe(2);
    });

    it("三级嵌套分组 + 叶子层：表头总行数为 4", () => {
      // getMaxDepth 语义 = 表头总行数：L1/L2/L3 三层分组 + 叶子层 = 4
      const deep: ColumnGroup<Row> = {
        title: "L1",
        children: [{ title: "L2", children: [{ title: "L3", children: [NAME] }] }],
      };
      expect(resolver.getMaxDepth([deep])).toBe(4);
    });

    it("混合结构取最大深度", () => {
      // 一级叶子 + 两级分组 → 最大 2
      expect(resolver.getMaxDepth([ID, ...twoLevelNodes()])).toBe(2);
    });
  });

  describe("getLeafColumns", () => {
    it("提取叶子列并保持顺序", () => {
      expect(resolver.getLeafColumns(twoLevelNodes())).toEqual([NAME, AGE, EMAIL]);
    });

    it("深层嵌套也按序提取", () => {
      const nodes: ColumnNode<Row>[] = [{ title: "G", children: [NAME, { title: "Sub", children: [AGE] }] }, EMAIL];
      expect(resolver.getLeafColumns(nodes)).toEqual([NAME, AGE, EMAIL]);
    });

    it("空数组返回空", () => {
      expect(resolver.getLeafColumns([])).toEqual([]);
    });
  });

  describe("resolve", () => {
    it("两级表头：分组格 + 2 个叶子格 + 跨行叶子格 = 4 格", () => {
      const cells = resolver.resolve(twoLevelNodes(), 30);

      expect(cells).toHaveLength(4);

      // 分组格：第 0 层，横跨 200（120+80）
      const groupCell = cells[0];
      expect(groupCell).toMatchObject({
        title: "基本信息",
        x: 0,
        y: 0,
        width: 200,
        height: 30,
        depth: 0,
        isLeaf: false,
        colSpan: 2,
        rowSpan: 1,
      });

      // 叶子格：第 1 层
      expect(cells[1]).toMatchObject({
        title: "姓名",
        x: 0,
        y: 30,
        width: 120,
        height: 30,
        depth: 1,
        isLeaf: true,
        column: NAME,
      });
      expect(cells[2]).toMatchObject({
        title: "年龄",
        x: 120,
        y: 30,
        width: 80,
        depth: 1,
        isLeaf: true,
        column: AGE,
      });
    });

    it("无分组的叶子纵向跨满所有层（rowSpan = maxDepth）", () => {
      const cells = resolver.resolve(twoLevelNodes(), 30);
      const emailCell = cells.find((c) => c.title === "邮箱")!;

      expect(emailCell).toMatchObject({
        x: 200,
        y: 0,
        width: 200,
        height: 60, // 2 层 × 30
        rowSpan: 2,
        depth: 0,
        isLeaf: true,
        column: EMAIL,
      });
    });

    it("单层表头：所有叶子 rowSpan = 1，x 依次累加", () => {
      const cells = resolver.resolve([NAME, AGE, EMAIL], 30);

      expect(cells).toHaveLength(3);
      expect(cells.map((c) => c.x)).toEqual([0, 120, 200]);
      expect(cells.every((c) => c.rowSpan === 1 && c.isLeaf)).toBe(true);
    });

    it("headerRowHeight 影响 y 和 height", () => {
      const cells = resolver.resolve(twoLevelNodes(), 50);

      expect(cells[0]).toMatchObject({ y: 0, height: 50 });
      expect(cells[1]).toMatchObject({ y: 50, height: 50 });
    });

    it("列宽变化后重新 resolve 反映新宽度", () => {
      const nodes = twoLevelNodes();
      resolver.resolve(nodes, 30);

      // 模拟列宽调整
      const wideName: Column<Row> = { ...NAME, width: 300 };
      const nodes2: ColumnNode<Row>[] = [{ title: "基本信息", children: [wideName, AGE] }, EMAIL];
      const cells2 = resolver.resolve(nodes2, 30);

      expect(cells2[0].width).toBe(380); // 300+80
    });

    it("resolve 会回写分组节点的 _width/_colSpan", () => {
      const group: ColumnGroup<Row> = { title: "基本信息", children: [NAME, AGE] };
      resolver.resolve([group, EMAIL], 30);

      expect(group._width).toBe(200);
      expect(group._colSpan).toBe(2);
    });
  });
});
