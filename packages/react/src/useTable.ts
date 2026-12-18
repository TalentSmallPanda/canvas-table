// useTable.ts
// React 适配层 Hook：用 TableCore 管理核心，用 useState 订阅状态。
// 兼容 React StrictMode（double-invoke）。

import { useEffect, useRef, useState } from "react";
import {
  CellRenderer,
  Column,
  ColumnNode,
  MergeCell,
  Plugin,
  TableCore,
  TableState,
  TableTheme,
} from "canvas-table-core";

export interface UseTableOptions<T extends Record<string, any>> {
  rowKey: string;
  columns: Column<T>[];
  data: T[];
  theme?: Partial<TableTheme>;
  plugins?: Plugin<T>[];
  mergedCells?: MergeCell[];
  summaryRow?: Record<string, any> | null;
  columnNodes?: ColumnNode<T>[];
  renderers?: Record<string, CellRenderer>;
}

export interface UseTableResult<T extends Record<string, any>> {
  core: TableCore<T>;
  state: Readonly<TableState<T>>;
}

/**
 * 需要触发 React 重新渲染的状态 key。
 * 与 useSyncExternalStore 不同，StateStore 是可变对象（getState 返回同一引用），
 * 直接订阅无法让 React 感知变化。这里用 useState 保存浅拷贝快照，
 * 仅对"影响 DOM 渲染"的 key 触发 setState，避免滚动等高频变化导致过度渲染。
 */
const REACT_SENSITIVE_KEYS = [
  "columns",
  "processedData",
  "filters",
  "scroll",
  "editingCell",
  "editingValue",
  "selectedRowKeys",
  "checkedRowKeys",
  "summaryRow",
];

/**
 * React 适配层 Hook。
 *
 * 直接使用框架无关的 TableCore，用 useState 订阅状态变化驱动 React 重新渲染。
 *
 * 兼容 StrictMode：core 用 ref 持有，避免 double-invoke 时闭包捕获被销毁的旧实例。
 */
export function useTable<T extends Record<string, any>>(options: UseTableOptions<T>): UseTableResult<T> {
  const { rowKey, columns, data, theme, plugins, mergedCells, summaryRow, columnNodes, renderers } = options;

  // 创建 core（仅首次）
  const coreRef = useRef<TableCore<T> | null>(null);
  if (!coreRef.current) {
    coreRef.current = new TableCore<T>({
      rowKey,
      columns,
      data,
      theme,
      plugins,
      renderers,
    });
  }
  const core = coreRef.current;

  // 同步外部 props 到 core
  useEffect(() => {
    core.update({
      data,
      columns,
      columnNodes,
      theme,
      mergedCells,
      summaryRow,
    });
  }, [core, data, columns, columnNodes, theme, mergedCells, summaryRow]);

  // 用 useState 保存 state 快照（浅拷贝），驱动 React 渲染
  const [stateSnapshot, setStateSnapshot] = useState<TableState<T> | null>(null);

  // 订阅状态变化：仅对敏感 key 触发 setState（创建新引用，React 才能感知）
  useEffect(() => {
    const unsub = core.on("state:changed", ({ nextState, changedKeys }) => {
      if (changedKeys.some((k) => REACT_SENSITIVE_KEYS.includes(k))) {
        setStateSnapshot({ ...nextState });
      }
    });
    return unsub;
  }, [core]);

  // 用 snapshot 或 core.getState() 兜底
  const state = stateSnapshot || core.getState();

  // 清理：仅在组件真正卸载时销毁 core。
  // 注意：StrictMode 下 effect 会 double-invoke（mount→cleanup→mount），
  // 这里通过 coreRef 判断，避免销毁后无法重建。
  useEffect(() => {
    const current = coreRef.current;
    return () => {
      // 只有当前 ref 仍指向本 core 时才销毁（避免误杀新实例）
      if (current && coreRef.current === current) {
        current.destroy();
        coreRef.current = null;
      }
    };
  }, [core]);

  return { core, state };
}
