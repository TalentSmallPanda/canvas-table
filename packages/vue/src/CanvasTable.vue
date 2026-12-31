<!--
  CanvasTable.vue
  Vue 适配层组件：用 TableDOM 装配 DOM，用 useTable 管理核心。
  对应 React 适配层的 CanvasTable.tsx。
-->
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import {
  CellEditorHost,
  CellRenderer,
  CheckboxPlugin,
  ClipboardPlugin,
  Column,
  ColumnGroupResolver,
  ColumnNode,
  defaultTheme,
  EditorRect,
  getCheckboxMode,
  HeaderHitArea,
  isColumnGroup,
  MergeCell,
  Plugin,
  Rect,
  SelectionMode,
  SelectionPlugin,
  SpaceAction,
  TableDOM,
  TableTheme,
  TreeConfig,
  TreePlugin,
  ColumnDragPlugin,
  ColumnResizePlugin,
  EditPlugin,
  KeyboardPlugin,
  SortPlugin,
} from "canvas-table-core";
import { useTable } from "./useTable";
import FilterRow from "./components/FilterRow.vue";
import { FilterCellRenderer, FilterType } from "./components/filterRenderers";

/** 递归判断列（含分组子列）是否声明了 tree 渲染器 */
function hasTreeRenderer<T>(node: ColumnNode<T>): boolean {
  if (isColumnGroup(node)) {
    return node.children.some((c) => hasTreeRenderer(c));
  }
  return node.renderer === "tree";
}

/** 递归判断列（含分组子列）是否声明了业务受控 checkbox（renderer: "checkbox" 且带 checkedKey） */
function hasControlledCheckbox<T>(node: ColumnNode<T>): boolean {
  if (isColumnGroup(node)) {
    return node.children.some((c) => hasControlledCheckbox(c));
  }
  return getCheckboxMode(node) === "controlled";
}

/** 行选中配置 */
export interface RowSelectionConfig {
  /**
   * 选中模式：
   * - "single"（默认）：点击行替换选中（再点同一行取消），始终最多选中一行
   * - "multiple"：点击行切换选中/取消，可多选
   */
  mode?: SelectionMode;
  /** 注入的 checkbox 列宽度，默认 45 */
  width?: number;
  /** 注入的 checkbox 列固定位置，默认 "left" */
  fixed?: "left" | "right";
}

/** 表头点击回调的 payload */
export interface HeaderClickPayload<T extends Record<string, any>> {
  /** 叶子列索引 */
  colIndex: number;
  /** 命中的叶子列 */
  column: Column<T>;
  /** 命中的可点击区域（内置 sort/checkbox 或自定义 headerHitAreas），未命中为 null */
  area: HeaderHitArea | null;
  /** 表头单元格屏幕矩形 */
  cellRect: Rect;
}

/** 构建自动注入的 selection 功能列 */
function setChbxColumn(opts: { width?: number; fixed?: "left" | "right" }, headerCheckbox?: boolean): Column<any> {
  return {
    key: "selection",
    title: "",
    width: opts.width ?? 45,
    fixed: opts.fixed ?? "left",
    sortable: false,
    draggable: false,
    resizable: false,
    renderer: "checkbox",
    rendererParams: { headerCheckbox: !!headerCheckbox },
  };
}

const props = withDefaults(
  defineProps<{
    columns: (Column<any> | ColumnNode<any>)[];
    data: any[];
    rowKey: string;
    height?: number;
    theme?: Partial<TableTheme>;
    plugins?: Plugin<any>[];
    /** 树形表格配置（当某列声明 renderer: "tree" 时自动创建 TreePlugin） */
    treeConfig?: TreeConfig;
    mergedCells?: MergeCell[];
    disableDefaultPlugins?: string[];
    summaryRow?: Record<string, any> | null;
    showFilterRow?: boolean;
    /**
     * checkbox 勾选列开关：true
     */
    rowCheck?: boolean;
    /**
     * 表头全选 checkbox 开关
     * 传对象可微调注入列的 width/fixed
     */
    headerCheckbox?: boolean | { width?: number; fixed?: "left" | "right" };
    /**
     * 行选中配置：开启后点击行任意单元格（非 checkbox 列）切换行选中（行高亮）。
     * - true：单选模式（默认）
     * - 对象：{ mode?: "single" | "multiple" }
     * 与 row-check 完全独立，可同时开启：点 checkbox 只勾选，点行其他区域只选中。
     */
    rowSelection?: boolean | RowSelectionConfig;
    renderers?: Record<string, CellRenderer>;
    /** 自定义筛选控件注册表（覆盖默认原生控件，如 date → antd DatePicker） */
    filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<any>>>;
    onFilterChange?: (filters: Record<string, any>) => void;
    onRowClick?: (row: any, col: Column<any>) => void;
    onHeaderClick?: (payload: HeaderClickPayload<any>) => void;
    onCellEdit?: (rowIndex: number, colKey: string, oldValue: any, newValue: string) => void;
    onSortChange?: (key: string | null, dir: "asc" | "desc" | null) => void;
    onSelectionChange?: (selectedKeys: Set<any>) => void;
    onCheckChange?: (checkedKeys: Set<any>) => void;
    /** 业务受控 checkbox 点击回调：列声明 rendererParams.checkedKey 时触发，由使用方自行更新行数据 */
    onCheckboxToggle?: (payload: { row: any; column: Column<any>; checkedKey: string; checked: boolean }) => void;
    onContextMenu?: (row: any, x: number, y: number) => void;
  }>(),
  {
    height: 500,
    plugins: () => [],
    disableDefaultPlugins: () => [],
    showFilterRow: false,
  }
);

const containerRef = ref<HTMLDivElement | null>(null);
const editInputRef = ref<HTMLInputElement | null>(null);
const filterRowRef = ref<HTMLDivElement | null>(null);
const domRef = ref<TableDOM<any> | null>(null);

// 解析列（分组 → 叶子列）
// 必须用 computed：props.columns 动态变化时（增删列/改分组），
// leafColumns / columnNodes / headerDepth 需要重新计算，
// useTable 内部的 watch 依赖这些值才能同步到 core。
// （对应 React 适配层 CanvasTable.tsx 中的 useMemo）
const groupResolver = new ColumnGroupResolver<any>();
const columnResolution = computed(() => {
  // 仅 rowCheck 注入 checkbox 列；rowSelection 不注入列（行选中通过点行触发）
  const injectOpts = (typeof props.headerCheckbox === "object" && props.headerCheckbox) || {};
  const effectiveColumns = props.rowCheck
    ? [setChbxColumn(injectOpts, !!props.headerCheckbox), ...props.columns]
    : props.columns;

  const hasGroups = effectiveColumns.some((c) => isColumnGroup(c));
  if (hasGroups) {
    return {
      leafColumns: groupResolver.getLeafColumns(effectiveColumns),
      columnNodes: effectiveColumns,
      headerDepth: groupResolver.getMaxDepth(effectiveColumns),
    };
  }
  return {
    leafColumns: effectiveColumns as Column<any>[],
    columnNodes: effectiveColumns,
    headerDepth: 1,
  };
});

// 默认插件（rowCheck 与 rowSelection 独立装配，可同时开启）
const defaultPlugins = computed<Plugin<any>[]>(() => {
  const all: Plugin<any>[] = [
    new SortPlugin(),
    new ColumnResizePlugin(),
    new ColumnDragPlugin(),
    new EditPlugin(),
    new ClipboardPlugin(),
  ];

  // 行选中配置归一化（与 rowCheck 完全独立）
  const selectionConfig: RowSelectionConfig | null = props.rowSelection
    ? typeof props.rowSelection === "object"
      ? props.rowSelection
      : {}
    : null;

  // rowCheck 或存在业务受控 checkbox 列：装 CheckboxPlugin
  // （点 checkbox 只勾选；业务受控列通过 checkedKey 派发 checkbox:toggle 由使用方处理）
  const hasControlledCheckboxCol = props.columns.some((c) => hasControlledCheckbox(c));
  if (props.rowCheck || hasControlledCheckboxCol) {
    all.push(new CheckboxPlugin(props.rowKey, { headerCheckbox: !!props.headerCheckbox }));
  }

  // rowSelection：装 SelectionPlugin（点行选中），空格键在非 checkbox 列切换选中
  if (selectionConfig) {
    const mode: SelectionMode = selectionConfig.mode ?? "single";
    all.push(new SelectionPlugin(props.rowKey, { mode }));
  }

  // 空格键：checkbox 列勾选（rowCheck 时），其他列选中（rowSelection 时）
  const spaceAction: SpaceAction = props.rowCheck ? "check" : "none";
  all.push(new KeyboardPlugin({ spaceAction, rowSelection: !!selectionConfig }));

  // 自动创建树形插件：当某列声明 renderer: "tree" 时
  // （用户已通过 plugins 传自定义 TreePlugin 则不重复创建）
  const hasTreeColumn = props.columns.some((c) => hasTreeRenderer(c));
  const hasUserTreePlugin = props.plugins.some((p) => p.name === "tree");
  if (hasTreeColumn && !hasUserTreePlugin) {
    all.push(new TreePlugin<any>(props.treeConfig));
  }

  return all.filter((p) => !props.disableDefaultPlugins.includes(p.name));
});

// 核心 Hook
const { core, state } = useTable<any>(
  computed(() => {
    return {
      rowKey: props.rowKey,
      columns: columnResolution.value.leafColumns,
      data: props.data,
      theme: props.theme,
      plugins: [...defaultPlugins.value, ...props.plugins],
      mergedCells: props.mergedCells,
      summaryRow: props.summaryRow,
      columnNodes: columnResolution.value.columnNodes,
      renderers: props.renderers,
    };
  })
);

const mergedTheme = computed<TableTheme>(() => {
  return { ...defaultTheme, ...(props.theme || {}) };
});
const headerHeight = computed(() => mergedTheme.value.headerHeight * columnResolution.value.headerDepth);

// 编辑态 editorHost（Vue 原生 input）
const editorHost: CellEditorHost = {
  show: (cell, value, rect: EditorRect) => {
    const input = editInputRef.value;
    if (!input) return;
    input.style.display = "block";
    input.style.left = `${rect.x}px`;
    input.style.top = `${rect.y}px`;
    input.style.width = `${rect.width}px`;
    input.style.height = `${rect.height}px`;
    input.value = value;
    input.focus();
  },
  hide: () => {
    const input = editInputRef.value;
    if (input) input.style.display = "none";
  },
  isVisible: () => {
    const input = editInputRef.value;
    return !!input && input.style.display !== "none";
  },
};

// 挂载 TableDOM
onMounted(() => {
  const container = containerRef.value;
  if (!container) return;

  const dom = new TableDOM<any>({
    core,
    theme: mergedTheme.value,
    editorHost,
    headerDepth: columnResolution.value.headerDepth,
    showFilterRow: props.showFilterRow,
  });
  dom.mount(container);
  domRef.value = dom;

  // 绑定滚动：同步筛选行中间列的 transform + 固定列阴影显隐（直接 DOM 操作，零延迟）
  const scrollContainer = dom.getScrollContainer();
  const onScroll = () => {
    if (!scrollContainer || !filterRowRef.value) return;
    const middle = filterRowRef.value.querySelector("[data-filter-middle]");
    if (middle instanceof HTMLElement) {
      middle.style.transform = `translateX(${-scrollContainer.scrollLeft}px)`;
    }
    // 固定列阴影显隐（与 canvas drawFixedColumnShadows 条件一致）
    const { scrollLeft, clientWidth } = scrollContainer;
    const totalWidth = core.getState().columns.reduce((sum, col) => sum + (col.width || 0), 0);
    const hasHScroll = totalWidth > clientWidth;
    const maxScrollLeft = totalWidth - clientWidth;
    const leftShadow = filterRowRef.value.querySelector("[data-filter-shadow='left']");
    const rightShadow = filterRowRef.value.querySelector("[data-filter-shadow='right']");
    if (leftShadow instanceof HTMLElement) {
      leftShadow.style.opacity = hasHScroll && scrollLeft > 0 ? "1" : "0";
    }
    if (rightShadow instanceof HTMLElement) {
      rightShadow.style.opacity = hasHScroll && scrollLeft < maxScrollLeft ? "1" : "0";
    }
  };
  scrollContainer?.addEventListener("scroll", onScroll);

  // 初始同步一次（挂载时 scrollLeft 可能非 0）
  onScroll();

  // 清理
  onBeforeUnmount(() => {
    scrollContainer?.removeEventListener("scroll", onScroll);
    dom.destroy();
    domRef.value = null;
  });
});

// 外部回调绑定
watch(
  () =>
    [
      props.onRowClick,
      props.onHeaderClick,
      props.onSortChange,
      props.onSelectionChange,
      props.onCheckChange,
      props.onCheckboxToggle,
      props.onContextMenu,
      props.onCellEdit,
    ] as const,
  ([
    onRowClick,
    onHeaderClick,
    onSortChange,
    onSelectionChange,
    onCheckChange,
    onCheckboxToggle,
    onContextMenu,
    onCellEdit,
  ]) => {
    const unsubs: (() => void)[] = [];
    if (onRowClick) {
      unsubs.push(
        core.eventBus.on("cell:click", ({ row, column }) => {
          onRowClick(row, column);
        })
      );
    }
    if (onHeaderClick) {
      unsubs.push(
        core.eventBus.on("header:click", ({ colIndex, column, area, cellRect }) => {
          onHeaderClick({ colIndex, column, area, cellRect });
        })
      );
    }
    if (onSortChange) {
      unsubs.push(
        core.eventBus.on("sort:change", ({ key, dir }) => {
          onSortChange(key, dir);
        })
      );
    }
    if (onSelectionChange) {
      unsubs.push(
        core.eventBus.on("selection:change", ({ selectedKeys }) => {
          onSelectionChange(selectedKeys);
        })
      );
    }
    if (onCheckChange) {
      unsubs.push(
        core.eventBus.on("check:change", ({ checkedKeys }) => {
          onCheckChange(checkedKeys);
        })
      );
    }
    if (onCheckboxToggle) {
      unsubs.push(
        core.eventBus.on("checkbox:toggle", ({ row, column, checkedKey, checked }) => {
          onCheckboxToggle({ row, column, checkedKey, checked });
        })
      );
    }
    if (onContextMenu) {
      unsubs.push(
        core.eventBus.on("cell:contextmenu", ({ row, x, y }) => {
          onContextMenu(row, x, y);
        })
      );
    }
    if (onCellEdit) {
      unsubs.push(
        core.eventBus.on("edit:commit", ({ rowIndex, colIndex, oldValue, newValue }) => {
          const col = state.value.columns[colIndex];
          if (col) {
            onCellEdit(rowIndex, col.key as string, oldValue, newValue);
          }
        })
      );
    }
    return () => unsubs.forEach((fn) => fn());
  },
  { immediate: true }
);

// 筛选变化回调
watch(
  () => props.onFilterChange,
  (onFilterChange) => {
    if (!onFilterChange) return;
    const unsub = core.eventBus.on("state:changed", ({ changedKeys }) => {
      if (changedKeys.includes("filters")) {
        onFilterChange(core.getState().filters);
      }
    });
    return () => unsub();
  },
  { immediate: true }
);

// 筛选行容器宽度：取列宽总和与容器宽度的最小值
const totalWidth = computed(() => state.value.columns.reduce((sum, col) => sum + (col.width || 0), 0));
watch(
  () => [totalWidth.value, state.value.scroll.clientWidth] as const,
  ([tw, cw]) => {
    const filterRow = filterRowRef.value;
    if (filterRow) {
      const w = Math.min(tw, cw);
      filterRow.style.width = `${w}px`;
    }
  },
  { immediate: true }
);

// 编辑态 input 事件
function handleEditInput(e: Event) {
  core.store.dispatch({ type: "UPDATE_EDIT_VALUE", value: (e.target as HTMLInputElement).value });
}
function handleEditKeyDown(e: KeyboardEvent) {
  if (e.key === "Enter") {
    e.preventDefault();
    core.store.dispatch({ type: "COMMIT_EDIT" });
  }
  if (e.key === "Escape") {
    e.preventDefault();
    core.store.dispatch({ type: "CANCEL_EDIT" });
  }
}
function handleEditBlur() {
  core.store.dispatch({ type: "COMMIT_EDIT" });
}
</script>

<template>
  <div style="background: #fff; border: 1px solid #e8e8e8; user-select: none; border-radius: 2px">
    <div :style="{ position: 'relative', height: height + 'px', overflow: 'hidden' }">
      <!-- TableDOM 会在此容器内创建 canvas + 滚动容器 -->
      <div ref="containerRef" style="position: absolute; inset: 0" />

      <!-- 编辑态 input（Vue 原生，不依赖 UI 库） -->
      <input
        ref="editInputRef"
        :style="{
          position: 'absolute',
          zIndex: 3,
          boxSizing: 'border-box',
          outline: 'none',
          display: 'none',
          border: `1px solid ${mergedTheme.primaryColor}`,
          background: mergedTheme.cellBg,
          color: mergedTheme.cellTextColor,
          padding: '0 8px',
          fontSize: '14px',
        }"
        @input="handleEditInput"
        @keydown="handleEditKeyDown"
        @blur="handleEditBlur"
      />

      <!-- 筛选行（DOM 层，放在 canvas 之上，absolute 定位） -->
      <div
        v-if="showFilterRow"
        ref="filterRowRef"
        :style="{
          position: 'absolute',
          top: headerHeight + 'px',
          left: 0,
          zIndex: 20,
          pointerEvents: 'auto',
          overflow: 'hidden',
        }"
      >
        <FilterRow
          :columns="state.columns"
          :filters="state.filters"
          :filter-renderers="filterRenderers"
          :on-filter-change="(key, value) => core.store.dispatch({ type: 'SET_FILTER', key, value })"
        />
      </div>
    </div>
  </div>
</template>
