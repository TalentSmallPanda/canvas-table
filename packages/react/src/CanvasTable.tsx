// CanvasTable.tsx
// React 适配层组件：用 TableDOM 装配 DOM，用 useTable 管理核心。

import React, { useEffect, useMemo, useRef } from "react";
import {
  CellEditorHost,
  CellRenderer,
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
} from "canvas-table-core";
import { useTable } from "./useTable";
import { FilterRow, FilterCellRenderer, FilterType } from "./components/FilterRow";

// 默认插件
import {
  CheckboxPlugin,
  ColumnDragPlugin,
  ColumnResizePlugin,
  EditPlugin,
  KeyboardPlugin,
  SortPlugin,
} from "canvas-table-core";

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

export interface CanvasTableProps<T extends Record<string, any>> {
  columns: (Column<T> | ColumnNode<T>)[];
  data: T[];
  rowKey: string;
  height?: number;
  theme?: Partial<TableTheme>;
  plugins?: Plugin<T>[];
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
   * 表头全选 checkbox 开关，
   * 传对象可微调注入列的 width/fixed。
   */
  headerCheckbox?: boolean | { width?: number; fixed?: "left" | "right" };
  /**
   * 行选中配置：开启后点击行任意单元格（非 checkbox 列）切换行选中（行高亮）。
   * - true：单选模式（默认）
   * - 对象：{ mode?: "single" | "multiple" } 微调选中模式
   * 与 rowCheck 完全独立，可同时开启：点 checkbox 只勾选，点行其他区域只选中。
   */
  rowSelection?: boolean | RowSelectionConfig;
  renderers?: Record<string, CellRenderer>;
  /** 自定义筛选控件注册表（覆盖默认原生控件，如 date → antd DatePicker） */
  filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<T>>>;
  onFilterChange?: (filters: Record<string, any>) => void;

  // 回调
  onRowClick?: (row: T, col: Column<T>) => void;
  onHeaderClick?: (payload: HeaderClickPayload<T>) => void;
  onCellEdit?: (rowIndex: number, colKey: string, oldValue: any, newValue: string) => void;
  onSortChange?: (key: string | null, dir: "asc" | "desc" | null) => void;
  onSelectionChange?: (selectedKeys: Set<any>) => void;
  onCheckChange?: (checkedKeys: Set<any>) => void;
  onCheckboxToggle?: (payload: { row: T; column: Column<T>; checkedKey: string; checked: boolean }) => void;
  onContextMenu?: (row: T, x: number, y: number) => void;
}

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

/** 构建自动注入的 selection 功能列 */
function setChbxColumn<T>(opts: { width?: number; fixed?: "left" | "right" }, headerCheckbox?: boolean): Column<T> {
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

export function CanvasTable<T extends Record<string, any>>(props: CanvasTableProps<T>) {
  const {
    columns: rawColumns,
    data,
    rowKey,
    height = 500,
    theme,
    plugins: userPlugins = [],
    treeConfig,
    mergedCells,
    disableDefaultPlugins = [],
    summaryRow,
    showFilterRow = false,
    rowCheck,
    headerCheckbox,
    rowSelection,
    renderers,
    filterRenderers,
    onFilterChange,
    onRowClick,
    onHeaderClick,
    onCellEdit,
    onSortChange,
    onSelectionChange,
    onContextMenu,
    onCheckChange,
    onCheckboxToggle,
  } = props;

  const containerRef = useRef<HTMLDivElement>(null);
  const editInputRef = useRef<HTMLInputElement>(null);
  const domRef = useRef<TableDOM<T> | null>(null);
  const filterRowRef = useRef<HTMLDivElement>(null);

  // 行选中配置归一化（与 rowCheck 完全独立）
  const selectionConfig = useMemo<RowSelectionConfig | null>(() => {
    if (!rowSelection) return null;
    return typeof rowSelection === "object" ? rowSelection : {};
  }, [rowSelection]);
  const selectionMode = selectionConfig?.mode ?? "single";

  // 解析列（分组 → 叶子列）+ rowCheck 自动注入 checkbox 列
  const groupResolver = useMemo(() => new ColumnGroupResolver<T>(), []);
  const { leafColumns, columnNodes, headerDepth } = useMemo(() => {
    // 仅 rowCheck 注入 checkbox 列；rowSelection 不注入列（行选中通过点行触发）
    const injectOpts = (typeof headerCheckbox === "object" && headerCheckbox) || {};
    const effectiveColumns = rowCheck ? [setChbxColumn<T>(injectOpts, !!headerCheckbox), ...rawColumns] : rawColumns;

    const hasGroups = effectiveColumns.some((c) => isColumnGroup(c));
    if (hasGroups) {
      return {
        leafColumns: groupResolver.getLeafColumns(effectiveColumns),
        columnNodes: effectiveColumns,
        headerDepth: groupResolver.getMaxDepth(effectiveColumns),
      };
    }
    return {
      leafColumns: effectiveColumns as Column<T>[],
      columnNodes: effectiveColumns,
      headerDepth: 1,
    };
  }, [rawColumns, rowCheck, headerCheckbox, groupResolver]);

  // 默认插件（rowCheck 与 rowSelection 独立装配，可同时开启）
  const defaultPlugins = useMemo<Plugin<T>[]>(() => {
    const all: Plugin<T>[] = [
      new SortPlugin(),
      new ColumnResizePlugin(),
      new ColumnDragPlugin(),
      new EditPlugin(),
      new ClipboardPlugin(),
    ];

    // rowCheck 或存在业务受控 checkbox 列：装 CheckboxPlugin
    // （点 checkbox 只勾选；业务受控列通过 checkedKey 派发 checkbox:toggle 由使用方处理）
    const hasControlledCheckboxCol = rawColumns.some((c) => hasControlledCheckbox(c));
    if (rowCheck || hasControlledCheckboxCol) {
      all.push(new CheckboxPlugin(rowKey, { headerCheckbox: !!headerCheckbox }));
    }

    // rowSelection：装 SelectionPlugin（点行选中），空格键在非 checkbox 列切换选中
    if (selectionConfig) {
      all.push(new SelectionPlugin(rowKey, { mode: selectionMode }));
    }

    // 空格键：checkbox 列勾选（rowCheck 时），其他列选中（rowSelection 时）
    const spaceAction: SpaceAction = rowCheck ? "check" : "none";
    all.push(new KeyboardPlugin({ spaceAction, rowSelection: !!selectionConfig }));

    // 自动创建树形插件：当某列声明 renderer: "tree" 时
    // （用户已通过 plugins 传自定义 TreePlugin 则不重复创建）
    const hasTreeColumn = rawColumns.some((c) => hasTreeRenderer(c));
    const hasUserTreePlugin = userPlugins.some((p) => p.name === "tree");
    if (hasTreeColumn && !hasUserTreePlugin) {
      all.push(new TreePlugin<T>(treeConfig));
    }

    return all.filter((p) => !disableDefaultPlugins.includes(p.name));
  }, [
    rowKey,
    disableDefaultPlugins,
    rawColumns,
    userPlugins,
    treeConfig,
    selectionConfig,
    selectionMode,
    rowCheck,
    headerCheckbox,
  ]);

  // 核心 Hook
  const { core, state } = useTable<T>({
    rowKey,
    columns: leafColumns,
    data,
    theme,
    plugins: [...defaultPlugins, ...userPlugins],
    mergedCells,
    summaryRow,
    columnNodes,
    renderers,
  });
  const mergedTheme = useMemo<TableTheme>(() => ({ ...defaultTheme, ...(theme || {}) }), [theme]);
  const headerHeight = mergedTheme.headerHeight * headerDepth;

  // 编辑态 editorHost（React 原生 input）
  const editorHost = useMemo<CellEditorHost>(() => {
    return {
      show: (cell, value, rect: EditorRect) => {
        const input = editInputRef.current;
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
        const input = editInputRef.current;
        if (input) input.style.display = "none";
      },
      isVisible: () => {
        const input = editInputRef.current;
        return !!input && input.style.display !== "none";
      },
    };
  }, []);

  // 挂载 TableDOM
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const dom = new TableDOM<T>({
      core,
      theme: mergedTheme,
      editorHost,
      headerDepth,
      showFilterRow,
    });
    dom.mount(container);
    domRef.current = dom;

    // 绑定滚动：同步筛选行中间列的 transform + 固定列阴影显隐（直接 DOM 操作，零延迟）
    const scrollContainer = dom.getScrollContainer();
    const onScroll = () => {
      if (!scrollContainer || !filterRowRef.current) return;
      const middle = filterRowRef.current.querySelector("[data-filter-middle]");
      if (middle instanceof HTMLElement) {
        middle.style.transform = `translateX(${-scrollContainer.scrollLeft}px)`;
      }
      // 固定列阴影显隐（与 canvas drawFixedColumnShadows 条件一致）
      const { scrollLeft, clientWidth } = scrollContainer;
      // 实时取列宽（core 稳定且始终最新，避免闭包捕获过期 state）
      const totalWidth = core.getState().columns.reduce((sum, col) => sum + (col.width || 0), 0);
      const hasHScroll = totalWidth > clientWidth;
      const maxScrollLeft = totalWidth - clientWidth;
      const leftShadow = filterRowRef.current.querySelector("[data-filter-shadow='left']");
      const rightShadow = filterRowRef.current.querySelector("[data-filter-shadow='right']");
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

    return () => {
      scrollContainer?.removeEventListener("scroll", onScroll);
      dom.destroy();
      domRef.current = null;
    };
  }, [core, editorHost, headerDepth, showFilterRow]);

  // 外部回调绑定
  useEffect(() => {
    const unsubs: (() => void)[] = [];
    if (onRowClick) {
      unsubs.push(
        core.eventBus.on("cell:click", ({ row, column }) => {
          onRowClick(row as T, column as Column<T>);
        })
      );
    }
    if (onHeaderClick) {
      unsubs.push(
        core.eventBus.on("header:click", ({ colIndex, column, area, cellRect }) => {
          onHeaderClick({ colIndex, column: column as Column<T>, area, cellRect });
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
          onCheckboxToggle({ row: row as T, column: column as Column<T>, checkedKey, checked });
        })
      );
    }
    if (onContextMenu) {
      unsubs.push(
        core.eventBus.on("cell:contextmenu", ({ row, x, y }) => {
          onContextMenu(row as T, x, y);
        })
      );
    }
    if (onCellEdit) {
      unsubs.push(
        core.eventBus.on("edit:commit", ({ rowIndex, colIndex, oldValue, newValue }) => {
          const col = state.columns[colIndex];
          if (col) {
            onCellEdit(rowIndex, col.key as string, oldValue, newValue);
          }
        })
      );
    }
    return () => unsubs.forEach((fn) => fn());
  }, [
    core,
    onRowClick,
    onHeaderClick,
    onSortChange,
    onSelectionChange,
    onCheckChange,
    onCheckboxToggle,
    onContextMenu,
    onCellEdit,
    state.columns,
  ]);

  // 筛选变化回调
  useEffect(() => {
    if (!onFilterChange) return;
    const unsub = core.eventBus.on("state:changed", ({ changedKeys }) => {
      if (changedKeys.includes("filters")) {
        onFilterChange(core.getState().filters);
      }
    });
    return unsub;
  }, [core, onFilterChange]);

  // 筛选行容器宽度：取列宽总和与容器宽度的最小值
  // 当容器宽度 > 列总宽时，容器宽度 = 列总宽，右固定部分 right:0 紧跟在中间滚动列后面，
  // 与 canvas 表格的右固定列对齐（避免中间出现间隙）。
  // 当容器宽度 < 列总宽时，容器宽度 = 容器宽度，右固定部分 right:0 死贴容器右侧。
  const totalWidth = useMemo(() => state.columns.reduce((sum, col) => sum + (col.width || 0), 0), [state.columns]);
  useEffect(() => {
    const filterRow = filterRowRef.current;
    if (filterRow) {
      const w = Math.min(totalWidth, state.scroll.clientWidth);
      filterRow.style.width = `${w}px`;
    }
  }, [totalWidth, state.scroll.clientWidth]);

  // 编辑态 input 事件
  const handleEditChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    core.store.dispatch({ type: "UPDATE_EDIT_VALUE", value: e.target.value });
  };
  const handleEditKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      core.store.dispatch({ type: "COMMIT_EDIT" });
    }
    if (e.key === "Escape") {
      e.preventDefault();
      core.store.dispatch({ type: "CANCEL_EDIT" });
    }
  };
  const handleEditBlur = () => {
    core.store.dispatch({ type: "COMMIT_EDIT" });
  };

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e8e8e8",
        userSelect: "none",
        borderRadius: 2,
      }}
    >
      <div style={{ position: "relative", height, overflow: "hidden" }}>
        {/* TableDOM 会在此容器内创建 canvas + 滚动容器 */}
        <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />

        {/* 编辑态 input（React 原生，不依赖 antd） */}
        <input
          ref={editInputRef}
          onChange={handleEditChange}
          onKeyDown={handleEditKeyDown}
          onBlur={handleEditBlur}
          style={{
            position: "absolute",
            zIndex: 3,
            boxSizing: "border-box",
            outline: "none",
            display: "none",
            border: `1px solid ${mergedTheme.primaryColor}`,
            background: mergedTheme.cellBg,
            color: mergedTheme.cellTextColor,
            padding: "0 8px",
            fontSize: 14,
          }}
        />

        {/* 筛选行（DOM 层，放在 canvas 之上，absolute 定位） */}
        {showFilterRow && (
          <div
            ref={filterRowRef}
            style={{
              position: "absolute",
              top: headerHeight,
              left: 0,
              zIndex: 20,
              pointerEvents: "auto",
              overflow: "hidden",
            }}
          >
            <FilterRow
              columns={state.columns}
              filters={state.filters}
              filterRenderers={filterRenderers}
              onFilterChange={(key, value) => {
                core.store.dispatch({ type: "SET_FILTER", key, value });
              }}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default CanvasTable;
