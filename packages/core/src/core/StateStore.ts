// core/StateStore.ts

import { Condition, Operator, QueryUtils, SortOrder, SortUtils } from "ts-toolkits";
import { EventBus } from "./EventBus";
import { TableAction, TableState } from "./types";

export interface StateStoreConfig<T> {
  rowKey: keyof T;
  eventBus: EventBus;
}

/**
 * 数据语义处理器：接收原始数据，返回加工后的数据。
 * 由插件通过 registerSemanticProcessor 注册，接管数据的结构语义（平铺/树形/分组/透视）。
 * 例：TreePlugin 注册"树形筛选→逐层排序→按展开状态拍平"处理器。
 */
export type DataProcessor<T> = (data: T[], state: TableState<T>) => T[];

export class StateStore<T extends Record<string, any>> {
  private state: TableState<T>;
  private config: StateStoreConfig<T>;
  private eventBus: EventBus;
  /**
   * 语义处理器槽位（0 或 1 个）：决定数据的结构语义。
   * 为空时使用内置的平铺筛选排序处理器。后注册者覆盖先注册者。
   */
  private semanticProcessor: DataProcessor<T> | null = null;

  // 用于批量更新：收集变更，一次性通知
  private batchDepth = 0;
  private pendingChangedKeys = new Set<string>();

  constructor(config: StateStoreConfig<T>) {
    this.config = config;
    this.eventBus = config.eventBus;
    this.state = this.createInitialState();
  }

  /**
   * 注册语义处理器（插件扩展点）：接管数据的结构语义。
   *
   * 同一时刻只有一种数据语义生效（平铺/树形/分组/透视互斥），
   * 因此后注册者覆盖先注册者（包括内置的平铺筛选排序）。
   * 返回取消注册函数，取消后恢复到之前的语义（内置或上一个插件）。
   */
  registerSemanticProcessor(fn: DataProcessor<T>): () => void {
    const prev = this.semanticProcessor;
    this.semanticProcessor = fn;
    return () => {
      if (this.semanticProcessor === fn) {
        this.semanticProcessor = prev;
      }
    };
  }

  private createInitialState(): TableState<T> {
    return {
      rawData: [],
      processedData: [],
      columns: [],
      sortKey: null,
      sortDir: null,
      filters: {},
      selectedRowKeys: new Set(),
      checkedRowKeys: new Set(),
      hoveredRowIndex: null,
      hoveredColIndex: null,
      focusedCell: null,
      editingCell: null,
      editingValue: "",
      expandedRowKeys: new Set(),
      dragging: null,
      scroll: { scrollTop: 0, scrollLeft: 0, clientWidth: 0, clientHeight: 0 },
      mergedCells: [],
      summaryRow: null,
    };
  }

  getState(): Readonly<TableState<T>> {
    return this.state;
  }

  getConfig(): Readonly<StateStoreConfig<T>> {
    return this.config;
  }

  // ======== 批量更新 ========
  batch(fn: () => void) {
    this.batchDepth++;
    try {
      fn();
    } finally {
      this.batchDepth--;
      if (this.batchDepth === 0 && this.pendingChangedKeys.size > 0) {
        this.notifyChange(Array.from(this.pendingChangedKeys));
        this.pendingChangedKeys.clear();
      }
    }
  }

  // ======== 派发动作 ========
  dispatch(action: TableAction<T>) {
    if (action.type === "BATCH") {
      this.batch(() => {
        for (const a of action.actions) this.dispatch(a);
      });
      return;
    }

    const changedKeys = this.reduce(action);

    if (changedKeys.length > 0) {
      if (this.batchDepth > 0) {
        changedKeys.forEach((k) => this.pendingChangedKeys.add(k));
      } else {
        this.notifyChange(changedKeys);
      }
    }
  }

  private notifyChange(changedKeys: string[]) {
    this.eventBus.emit("state:changed", {
      prevState: null, // 按需可保留
      nextState: this.state,
      changedKeys,
    });
  }

  // ======== Reducer ========
  private reduce(action: TableAction<T>): string[] {
    const changed: string[] = [];
    const s = this.state;

    switch (action.type) {
      case "SET_DATA": {
        s.rawData = action.data;
        s.processedData = this.computeProcessedData();
        changed.push("rawData", "processedData");
        break;
      }

      case "SET_COLUMNS": {
        s.columns = action.columns;
        changed.push("columns");
        break;
      }

      case "SET_SORT": {
        s.sortKey = action.key;
        s.sortDir = action.dir;
        s.processedData = this.computeProcessedData();
        changed.push("sortKey", "sortDir", "processedData");
        break;
      }

      case "SET_FILTER": {
        s.filters = { ...s.filters, [action.key]: action.value };
        s.processedData = this.computeProcessedData();
        changed.push("filters", "processedData");
        break;
      }

      case "CLEAR_FILTER": {
        if (action.key) {
          const rest = { ...s.filters };
          delete rest[action.key];
          s.filters = rest;
        } else {
          s.filters = {};
        }
        s.processedData = this.computeProcessedData();
        changed.push("filters", "processedData");
        break;
      }

      case "CLEAR_ALL_FILTER": {
        s.filters = {};
        s.processedData = this.computeProcessedData();
        changed.push("filters", "processedData");
        break;
      }

      case "SET_HOVER": {
        if (s.hoveredRowIndex !== action.rowIndex || s.hoveredColIndex !== action.colIndex) {
          s.hoveredRowIndex = action.rowIndex;
          s.hoveredColIndex = action.colIndex;
          changed.push("hoveredRowIndex", "hoveredColIndex");
        }
        break;
      }

      case "TOGGLE_SELECT": {
        const next = new Set(s.selectedRowKeys);
        if (next.has(action.rowKey)) {
          next.delete(action.rowKey);
        } else {
          next.add(action.rowKey);
        }
        s.selectedRowKeys = next;
        changed.push("selectedRowKeys");
        break;
      }

      case "SELECT_ROW": {
        // 单选语义：已选中则取消，否则替换为仅该行
        if (s.selectedRowKeys.has(action.rowKey)) {
          s.selectedRowKeys = new Set();
        } else {
          s.selectedRowKeys = new Set([action.rowKey]);
        }
        changed.push("selectedRowKeys");
        break;
      }

      case "SELECT_ALL": {
        s.selectedRowKeys = new Set(action.rowKeys);
        changed.push("selectedRowKeys");
        break;
      }

      case "CLEAR_SELECT": {
        s.selectedRowKeys = new Set();
        changed.push("selectedRowKeys");
        break;
      }

      case "TOGGLE_CHECK": {
        const next = new Set(s.checkedRowKeys);
        if (next.has(action.rowKey)) {
          next.delete(action.rowKey);
        } else {
          next.add(action.rowKey);
        }
        s.checkedRowKeys = next;
        changed.push("checkedRowKeys");
        break;
      }

      case "CHECK_ALL": {
        s.checkedRowKeys = new Set(action.rowKeys);
        changed.push("checkedRowKeys");
        break;
      }

      case "CLEAR_CHECK": {
        s.checkedRowKeys = new Set();
        changed.push("checkedRowKeys");
        break;
      }

      case "SET_FOCUSED_CELL": {
        s.focusedCell = action.cell;
        changed.push("focusedCell");
        break;
      }

      case "START_EDIT": {
        s.editingCell = action.cell;
        s.editingValue = action.value;
        changed.push("editingCell", "editingValue");
        break;
      }

      case "UPDATE_EDIT_VALUE": {
        s.editingValue = action.value;
        changed.push("editingValue");
        break;
      }

      case "COMMIT_EDIT": {
        const { editingCell, editingValue, processedData, columns } = s;
        s.editingCell = null;
        s.editingValue = "";
        changed.push("editingCell", "editingValue");
        if (editingCell) {
          const { rowIndex, colIndex } = editingCell;
          const col = columns[colIndex];
          if (col) {
            const row = processedData[rowIndex];
            const oldValue = row ? row[col.key] : undefined;
            this.eventBus.emit("edit:commit", {
              rowIndex,
              colIndex,
              oldValue,
              newValue: editingValue,
            });
          }
        }
        break;
      }

      case "CANCEL_EDIT": {
        s.editingCell = null;
        s.editingValue = "";
        changed.push("editingCell", "editingValue");
        break;
      }

      case "TOGGLE_EXPAND": {
        const next = new Set(s.expandedRowKeys);
        if (next.has(action.rowKey)) {
          next.delete(action.rowKey);
        } else {
          next.add(action.rowKey);
        }
        s.expandedRowKeys = next;
        s.processedData = this.computeProcessedData();
        changed.push("expandedRowKeys", "processedData");
        break;
      }

      case "SET_SCROLL": {
        s.scroll = action.scroll;
        changed.push("scroll");
        break;
      }

      case "RESIZE_COLUMN": {
        const col = s.columns[action.colIndex];
        if (col) {
          const min = col.minWidth ?? 40;
          const max = col.maxWidth ?? Infinity;
          const newCols = s.columns.map((c, i) =>
            i === action.colIndex ? { ...c, width: Math.max(min, Math.min(max, action.width)) } : c
          );
          s.columns = newCols;
          changed.push("columns");
        }
        break;
      }

      case "REORDER_COLUMNS": {
        const count = action.count ?? 1;
        const cols = [...s.columns];
        const items = cols.splice(action.fromIndex, count);
        cols.splice(action.toIndex, 0, ...items);
        s.columns = cols;
        changed.push("columns");
        break;
      }

      case "START_DRAG": {
        s.dragging = {
          sourceIndex: action.sourceIndex,
          currentX: action.x,
          targetIndex: action.sourceIndex,
          count: action.count ?? 1,
          dragTitle: action.dragTitle,
        };
        changed.push("dragging");
        break;
      }

      case "UPDATE_DRAG": {
        if (s.dragging) {
          s.dragging = { ...s.dragging, currentX: action.x, targetIndex: action.targetIndex };
          changed.push("dragging");
        }
        break;
      }

      case "END_DRAG": {
        s.dragging = null;
        changed.push("dragging");
        break;
      }

      case "SET_MERGED_CELLS": {
        s.mergedCells = action.cells;
        changed.push("mergedCells");
        break;
      }

      case "SET_SUMMARY_ROW": {
        s.summaryRow = action.summaryRow;
        changed.push("summaryRow");
        break;
      }
    }

    return changed;
  }

  // ======== 计算加工数据 ========
  /**
   * 执行数据管线：语义处理器（插件接管 或 内置平铺筛选排序）。
   * processedData 只在此处写入，通知只由 dispatch/notifyChange 发出。
   */
  private computeProcessedData(): T[] {
    const semantic =
      this.semanticProcessor ?? ((data: T[], state: TableState<T>) => this.applyFilterAndSort(data, state));
    return semantic(this.state.rawData.slice(), this.state);
  }

  /**
   * 内置语义处理器：筛选 + 排序（平铺数据语义，与历史行为一致）。
   * 当插件通过 registerSemanticProcessor 接管数据语义时，本处理器不再执行。
   */
  private applyFilterAndSort(data: T[], state: TableState<T>): T[] {
    let result = data;
    const { filters, columns, sortKey, sortDir } = state;

    // 1. 先应用筛选
    if (filters && Object.keys(filters).length > 0) {
      // 过滤掉空值条件（空值表示不过滤），并转换为 QueryUtils 的条件结构
      const conditions: Condition<T>[] = Object.entries(filters)
        .filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== 0 && v !== false)
        .map(([key, filterValue]) => {
          const col = columns.find((c) => c.key === key);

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
          // 字符串 → CONTAINS（忽略大小写，与原有模糊匹配一致）
          if (typeof filterValue === "string") {
            return { field: key as keyof T, operator: Operator.CONTAINS, value: filterValue, ignoreCase: true };
          }
          // 其他（number/boolean 等）→ EQUAL 精确匹配
          return { field: key as keyof T, operator: Operator.EQUAL, value: filterValue };
        });

      if (conditions.length > 0) {
        result = QueryUtils.queryChunk(result, conditions, "AND");
      }
    }

    // 2. 再应用排序
    if (sortKey && sortDir) {
      const sortCol = columns.find((c) => c.key === sortKey);
      const sorter = sortCol?.sorter;
      const order = sortDir === "asc" ? SortOrder.ASC : SortOrder.DESC;
      result = SortUtils.sort(result, {
        sortKeys: [
          {
            key: sortKey as keyof T,
            order,
            ...(sorter ? { compare: sorter } : {}),
          },
        ],
      });
    }

    return result;
  }
}
