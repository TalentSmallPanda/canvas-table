// useTable.ts
// Vue 适配层组合式 Hook：用 TableCore 管理核心，用 shallowRef 订阅状态。
// 与 React 适配层（useTable.ts）逻辑对应，只是把 useState 换成 shallowRef + watch。

import { ComputedRef, onBeforeUnmount, shallowRef, watch, type Ref } from "vue";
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
  state: Ref<Readonly<TableState<T>>>;
}

/**
 * 需要触发 Vue 重新渲染的状态 key。
 * 与 React 适配层一致：StateStore 是可变对象（getState 返回同一引用），
 * 直接订阅无法让 Vue 感知变化。这里用 shallowRef 保存浅拷贝快照，
 * 仅对"影响 DOM 渲染"的 key 触发更新，避免滚动等高频变化导致过度渲染。
 */
const VUE_SENSITIVE_KEYS = [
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
 * Vue 适配层组合式 Hook。
 *
 * 直接使用框架无关的 TableCore，用 shallowRef 订阅状态变化驱动 Vue 重新渲染。
 */
export function useTable<T extends Record<string, any>>(options: ComputedRef<UseTableOptions<T>>): UseTableResult<T> {
  const { rowKey, columns, data, theme, plugins, renderers } = options.value;

  // 创建 core（仅首次）
  const core = new TableCore<T>({
    rowKey,
    columns,
    data,
    theme,
    plugins,
    renderers,
  });

  // 用 shallowRef 保存 state 快照（浅拷贝），驱动 Vue 渲染
  const state = shallowRef<Readonly<TableState<T>>>(core.getState());

  // 订阅状态变化：仅对敏感 key 触发更新（创建新引用，Vue 才能感知）
  const unsub = core.on("state:changed", ({ nextState, changedKeys }) => {
    if (changedKeys.some((k) => VUE_SENSITIVE_KEYS.includes(k))) {
      state.value = { ...nextState };
    }
  });

  // 同步外部 props 到 core
  const stopWatch = watch(
    () =>
      [
        options.value.data,
        options.value.columns,
        options.value.columnNodes,
        options.value.theme,
        options.value.mergedCells,
        options.value.summaryRow,
      ] as const,
    ([d, c, cn, t, mc, sr]) => {
      core.update({
        data: d,
        columns: c,
        columnNodes: cn,
        theme: t,
        mergedCells: mc,
        summaryRow: sr,
      });
    },
    { immediate: true }
  );

  // 清理：组件卸载时销毁 core 和订阅
  onBeforeUnmount(() => {
    stopWatch();
    unsub();
    core.destroy();
  });

  return { core, state };
}
