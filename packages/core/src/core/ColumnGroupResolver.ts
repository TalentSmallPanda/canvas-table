// core/ColumnGroupResolver.ts

import { Column, ColumnNode, HeaderCell, isColumnGroup } from "./types";

export class ColumnGroupResolver<T = any> {
  /**
   * 获取最大嵌套深度
   */
  getMaxDepth(nodes: ColumnNode<T>[]): number {
    let max = 1;
    for (const node of nodes) {
      if (isColumnGroup(node)) {
        max = Math.max(max, 1 + this.getMaxDepth(node.children));
      }
    }
    return max;
  }

  /**
   * 提取所有叶子列（即实际数据列），保持顺序
   */
  getLeafColumns(nodes: ColumnNode<T>[]): Column<T>[] {
    const result: Column<T>[] = [];
    const walk = (list: ColumnNode<T>[]) => {
      for (const node of list) {
        if (isColumnGroup(node)) {
          walk(node.children);
        } else {
          result.push(node);
        }
      }
    };
    walk(nodes);
    return result;
  }

  /**
   * 计算分组节点的横跨宽度和列数
   */
  private measureGroup(node: ColumnNode<T>): { width: number; colSpan: number } {
    if (!isColumnGroup(node)) {
      // ★ 叶子节点：直接读 node.width（已被 syncColumnWidths 更新）
      return { width: node.width, colSpan: 1 };
    }
    let totalWidth = 0;
    let totalSpan = 0;
    for (const child of node.children) {
      const m = this.measureGroup(child);
      totalWidth += m.width;
      totalSpan += m.colSpan;
    }
    node._width = totalWidth;
    node._colSpan = totalSpan;
    return { width: totalWidth, colSpan: totalSpan };
  }

  /**
   * 核心：将树形列定义解析为扁平的 HeaderCell 列表，供渲染引擎直接绘制
   *
   * 示例：
   *   { title: "基本信息", children: [
   *     { key: "name", title: "姓名", width: 120 },
   *     { key: "age",  title: "年龄", width: 80 },
   *   ]},
   *   { key: "email", title: "邮箱", width: 200 }
   *
   * maxDepth = 2
   *
   * 解析结果：
   *   { title: "基本信息", x: 0,   y: 0, width: 200, height: 30, rowSpan: 1, depth: 0, isLeaf: false }
   *   { title: "姓名",    x: 0,   y: 30, width: 120, height: 30, rowSpan: 1, depth: 1, isLeaf: true }
   *   { title: "年龄",    x: 120, y: 30, width: 80,  height: 30, rowSpan: 1, depth: 1, isLeaf: true }
   *   { title: "邮箱",    x: 200, y: 0,  width: 200, height: 60, rowSpan: 2, depth: 0, isLeaf: true }
   *                                                               ↑ 没有父分组，纵向跨满
   */
  resolve(nodes: ColumnNode<T>[], headerRowHeight: number): HeaderCell<T>[] {
    const maxDepth = this.getMaxDepth(nodes);
    const cells: HeaderCell<T>[] = [];

    // ★ 每次 resolve 都重新测量（因为列宽可能变了）
    for (const node of nodes) {
      this.measureGroup(node);
    }

    const walk = (list: ColumnNode<T>[], depth: number, startX: number) => {
      let x = startX;
      for (const node of list) {
        if (isColumnGroup(node)) {
          const width = node._width!;
          cells.push({
            title: node.title,
            x,
            y: depth * headerRowHeight,
            width,
            height: headerRowHeight,
            colSpan: node._colSpan!,
            rowSpan: 1,
            depth,
            isLeaf: false,
            headerRenderer: node.headerRenderer,
            headerHitAreas: node.headerHitAreas,
            headerAlign: node.headerAlign,
          });
          walk(node.children, depth + 1, x);
          x += width;
        } else {
          const rowSpan = maxDepth - depth;
          cells.push({
            title: node.title,
            x,
            y: depth * headerRowHeight,
            width: node.width,
            height: rowSpan * headerRowHeight,
            colSpan: 1,
            rowSpan,
            depth,
            isLeaf: true,
            column: node,
            headerRenderer: node.headerRenderer,
            headerAlign: node.headerAlign,
          });
          x += node.width;
        }
      }
    };

    walk(nodes, 0, 0);
    return cells;
  }
}
