// plugins/TreePlugin.ts

import { ChildQueryMode, Condition, Operator, QueryUtils, SortOrder, SortUtils } from "ts-toolkits";
import { TreeCellRenderer } from "../render/renderers/TreeCellRenderer";
import { Plugin, PluginContext } from "./Plugin";
import { isCheckboxColumn } from "./checkbox";

export interface TreeConfig {
  /** 子节点字段名，默认 "children" */
  childrenKey?: string;
  /** 每层缩进像素，默认 20 */
  indentSize?: number;
  /** 是否绘制连接线，默认 true */
  showLine?: boolean;
  /** 连接线是否使用虚线，默认 false */
  dashedLine?: boolean;
}

export class TreePlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "tree";
  private config: Required<TreeConfig>;
  private unsubscribers: (() => void)[] = [];
  private unregisterProcessor: (() => void) | null = null;
  private ctx!: PluginContext<T>;

  constructor(config: TreeConfig = {}) {
    this.config = {
      childrenKey: config.childrenKey ?? "children",
      indentSize: config.indentSize ?? 20,
      showLine: config.showLine ?? true,
      dashedLine: config.dashedLine ?? false,
    };
  }

  install(ctx: PluginContext<T>) {
    this.ctx = ctx;

    // 1. 向 StateStore 注册树形语义处理器，接管数据加工：
    this.unregisterProcessor = ctx.store.registerSemanticProcessor((data, state) => {
      const rowKey = ctx.store.getConfig().rowKey;
      // 1. 树形筛选（保留匹配节点及其祖先）
      const filteredTree = this.filterTree(data, state.filters);
      // 2. 再对树的每一层排序（不破坏树结构）
      const sortedTree = this.sortTree(filteredTree, state.sortKey, state.sortDir);
      // 3. 再拍平（根据展开状态）
      return this.flattenTree(sortedTree, state.expandedRowKeys, rowKey);
    });

    // 2. 点击展开/折叠
    const unsub1 = ctx.eventBus.on("cell:click", ({ colIndex, row }) => {
      const treeColIdx = this.getTreeColumnIndex(ctx);
      if (colIndex !== treeColIdx) return;

      const children = (row as T)[this.config.childrenKey] as Array<T>;
      if (!children || children.length === 0) return;

      const rowKey = ctx.store.getConfig().rowKey;
      const key = (row as T)[rowKey];
      ctx.store.dispatch({ type: "TOGGLE_EXPAND", rowKey: key });

      ctx.eventBus.emit("row:expand", {
        rowKey: key,
        expanded: ctx.store.getState().expandedRowKeys.has(key),
      });
    });

    // 3. 注册树形渲染器
    ctx.renderEngine.rendererRegistry.register("tree", new TreeCellRenderer(this.config));

    this.unsubscribers.push(unsub1);
  }

  /**
   * 树形列索引：以 `renderer: "tree"` 列为唯一事实来源（与图标/画线渲染保持一致）。
   * 若没有列声明 tree 渲染器，回退到第一个非固定非 selection 列。
   */
  private getTreeColumnIndex(ctx: PluginContext<T>): number {
    const cols = ctx.store.getState().columns;
    const treeCol = cols.findIndex((c) => c.renderer === "tree");
    if (treeCol >= 0) return treeCol;
    return cols.findIndex((c) => !c.fixed && !isCheckboxColumn(c));
  }

  /**
   * 树形筛选：保留匹配节点及其祖先（保持树结构）
   */
  private filterTree(rows: T[], filters: Record<string, any>): T[] {
    if (!rows || rows.length === 0) return [];

    const conditions = this.buildFilterConditions(filters);
    if (conditions.length === 0) return rows;

    return QueryUtils.queryChunk(rows, conditions, "AND", {
      queryChild: true,
      childField: this.config.childrenKey as keyof T,
      childQueryMode: ChildQueryMode.PARENT_AND_CHILD,
      onItemMatch: ({ isMatch, isMatchChild }) => isMatch || isMatchChild,
    });
  }

  /**
   * 将 filters 转换为 QueryUtils 的条件结构（与 StateStore 保持一致）
   */
  private buildFilterConditions(filters: Record<string, any>): Condition<T>[] {
    const cols = this.ctx.store.getState().columns;
    return Object.entries(filters)
      .filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== 0 && v !== false)
      .map(([key, filterValue]) => {
        const col = cols.find((c) => c.key === key);

        // 自定义筛选函数 → compare 回调
        const filterFn = col?.filterFn;
        if (filterFn) {
          return {
            field: key as keyof T,
            operator: Operator.EQUAL,
            compare: (itemValue: any, value: any, item: T) => filterFn(itemValue, value, item),
          };
        }
        // 数组 → IN
        if (Array.isArray(filterValue)) {
          return { field: key as keyof T, operator: Operator.IN, value: filterValue };
        }
        // 字符串 → CONTAINS（忽略大小写）
        if (typeof filterValue === "string") {
          return { field: key as keyof T, operator: Operator.CONTAINS, value: filterValue, ignoreCase: true };
        }
        // 其他（number/boolean 等）→ EQUAL 精确匹配
        return { field: key as keyof T, operator: Operator.EQUAL, value: filterValue };
      });
  }

  /**
   * 递归排序树的每一层
   *
   * 有排序时用 SortUtils.sort（sortKeys + sortChild 递归排序子节点）；
   * 无排序时直接返回原始顺序（rawData 由 ts-toolkits 保证不被污染）。
   */
  private sortTree(rows: T[], sortKey: string | null, sortDir: "asc" | "desc" | null): T[] {
    if (!rows || rows.length === 0) return [];

    // 无排序：直接返回原始顺序
    if (!sortKey || !sortDir) {
      return rows;
    }

    const cols = this.ctx.store.getState().columns;
    const sortCol = cols.find((c) => c.key === sortKey);
    const sorter = sortCol?.sorter;
    const order = sortDir === "asc" ? SortOrder.ASC : SortOrder.DESC;

    return SortUtils.sort(rows, {
      sortKeys: [
        {
          key: sortKey as keyof T,
          order,
          ...(sorter ? { compare: sorter } : {}),
        },
      ],
      sortChild: true,
      childField: this.config.childrenKey as keyof T,
    });
  }

  /**
   * 递归拍平树结构，注入层级信息
   *
   * 注入的元数据：
   *   __treeLevel   - 当前层级 (0-based)
   *   __hasChildren - 是否有子节点
   *   __expanded    - 是否已展开
   *   __isLastChild - 是否是父节点的最后一个子节点（用于画 └ vs ├）
   *   __treeLines   - 哪些祖先层级需要画贯穿竖线（该层级的祖先还有后续兄弟）
   */
  private flattenTree(
    rows: T[],
    expandedKeys: Set<any>,
    rowKey: keyof T,
    level: number = 0,
    parentLines: number[] = []
  ): T[] {
    const result: T[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i];
      const isLast = i === rows.length - 1;
      const children = row[this.config.childrenKey];
      const hasChildren = Array.isArray(children) && children.length > 0;
      const key = row[rowKey];
      const expanded = expandedKeys.has(key);

      // 当前行需要画贯穿竖线的层级 = 祖先中有后续兄弟的层级
      const treeLines = [...parentLines];

      // 注入树形元信息
      const treeRow = {
        ...row,
        __treeLevel: level,
        __hasChildren: hasChildren,
        __expanded: expanded,
        __isLastChild: isLast,
        __treeLines: treeLines,
      };

      result.push(treeRow as T);

      // 展开状态下，递归处理子节点
      if (hasChildren && expanded) {
        // 子节点的 parentLines：子节点必须继承当前层级 (level) 用于连向父节点；
        // 如果当前节点是最后一个子节点，则父级的兄弟导向线 (level - 1) 在此处截止不再向下传播。
        const childLines = isLast ? [...parentLines.filter((L) => L !== level - 1), level] : [...parentLines, level];
        result.push(...this.flattenTree(children, expandedKeys, rowKey, level + 1, childLines));
      }
    }

    return result;
  }

  destroy() {
    this.unregisterProcessor?.();
    this.unregisterProcessor = null;
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
