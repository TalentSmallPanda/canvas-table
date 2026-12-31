// core/types.ts

import type { FieldCompare } from "ts-toolkits";

// ============ 列配置 ============
export interface Column<T = any> {
  key: keyof T | "selection";
  title: string;
  width: number;
  minWidth?: number;
  maxWidth?: number;
  fixed?: "left" | "right";
  sortable?: boolean;
  draggable?: boolean;
  editable?: boolean;
  resizable?: boolean;
  align?: "left" | "center" | "right";
  /** 表头对齐方式 */
  headerAlign?: "left" | "center" | "right";
  /** 垂直对齐方式 */
  verticalAlign?: "top" | "middle" | "bottom";
  renderer?: string; // 渲染器名称，由 RenderEngine 查找
  rendererParams?: Record<string, any>;
  sorter?: FieldCompare<T, T[keyof T]>; // 自定义排序 function（与 ts-toolkits 的 FieldCompare 一致：rawValueA, rawValueB, a, b）
  /** 自定义取值函数，用于渲染时转换原始数据 */
  valueGetter?: (row: T, rowIndex: number, colIndex: number) => any;
  /** 自定义格式化函数，仅影响显示文本，不影响排序/编辑 */
  valueFormatter?: (value: any, row: T, rowIndex: number, colIndex: number) => string;
  /** 自定义单元格样式 */
  cellStyle?: (value: any, row: T, rowIndex: number, colIndex: number) => CellStyle | undefined;
  /** 是否可筛选 */
  filterable?: boolean;
  /** 筛选器类型（number/date 为范围筛选，双框 min/max） */
  filterType?: "text" | "select" | "number" | "date" | "custom";
  /** 筛选选项（用于 select 类型） */
  filterOptions?: { label: string; value: any }[];
  /**
   * 自定义筛选器渲染。
   * 返回类型为框架无关的 unknown，由各适配层（React/Vue）通过类型扩展或断言确定具体节点类型。
   * 例如 React 适配层可声明为 (props) => React.ReactNode。
   */
  filterRenderer?: (props: FilterCellProps<T>) => unknown;
  /** 自定义筛选函数 */
  filterFn?: (rowValue: any, filterValue: any, row: T) => boolean;
  /**
   * 自定义表头渲染器（canvas 绘制）：在 canvas 表头单元格内绘制自定义内容。
   * 声明后该列不画默认 title 文字，改为调用此函数绘制；排序图标仍由库统一绘制（始终可点击）。
   * 用户直接操作传入的 CanvasRenderingContext2D 绘制像素内容，不影响任何点击/排序交互。
   */
  headerRenderer?: (ctx: CanvasRenderingContext2D, props: HeaderCellProps<T>) => void;
  /**
   * 自定义表头命中区域：声明该列表头内可点击的矩形区域（相对单元格左上角）。
   * 与 headerRenderer 配合使用——headerRenderer 画内容，headerHitAreas 声明哪些区域可点击。
   * 点击命中某区域时，header:click 事件的 payload 携带命中的区域对象（area）。
   * 内置区域（sort / checkbox）由库自动注入，id 分别为 "sort" / "checkbox"。
   */
  headerHitAreas?: (props: HeaderCellProps<T>) => HeaderHitArea[];
  /**
   * 自定义表身单元格命中区域：声明该列单元格内可点击的矩形区域（相对单元格左上角）。
   * 与表头 headerHitAreas 对称。点击命中某区域时，cell:click 事件的 payload 携带命中的区域对象（area）。
   * 内置 checkbox 区域（renderer: "checkbox"）由库自动注入，id 为 "checkbox"。
   */
  cellHitAreas?: (props: CellHitAreaProps<T>) => HeaderHitArea[];
  /**
   * 自动聚合：声明后合计行自动计算该列的聚合值（基于筛选/排序后的可见数据）。
   * - 内置聚合："sum" | "avg" | "max" | "min" | "count"
   * - 自定义聚合：(rows, column) => value，rows 为当前 processedData（所见即所合）
   *
   * 与外部传入的 summaryRow（受控）独立：两者同时存在时受控 summaryRow 优先。
   * 聚合使用行原始值（与排序语义一致，不受 valueFormatter 影响）。
   */
  summary?: "sum" | "avg" | "max" | "min" | "count" | ((rows: T[], column: Column<T>) => any);
}

/** 自定义表头命中区域（相对单元格左上角的矩形） */
export interface HeaderHitArea {
  /** 区域标识，用于区分不同按钮/可点击元素 */
  id: string;
  /** 相对单元格左上角的 x */
  x: number;
  /** 相对单元格左上角的 y */
  y: number;
  width: number;
  height: number;
}

/** 自定义表头渲染器的 props */
export interface HeaderCellProps<T = any> {
  /** 叶子列才有；分组节点为 undefined */
  column?: Column<T>;
  title: string;
  colIndex: number;
  /** 单元格屏幕 x 坐标（已含滚动/固定列偏移） */
  x: number;
  /** 单元格屏幕 y 坐标 */
  y: number;
  width: number;
  height: number;
  /** 当前排序 key（该列是否正在排序） */
  sortKey: string | null;
  /** 当前排序方向 */
  sortDir: "asc" | "desc" | null;
}

/** 自定义表身单元格命中区域的 props */
export interface CellHitAreaProps<T = any> {
  row: T;
  column: Column<T>;
  rowIndex: number;
  colIndex: number;
  /** 单元格屏幕 x 坐标（已含滚动/固定列偏移） */
  x: number;
  /** 单元格屏幕 y 坐标 */
  y: number;
  width: number;
  height: number;
}

/** 单元格样式 */
export interface CellStyle {
  color?: string;
  background?: string;
  fontWeight?: string;
  fontStyle?: string;
  fontSize?: string;
}

// ============ 单元格坐标 ============
export interface CellPosition {
  rowIndex: number;
  colIndex: number;
}

// ============ 区域 ============
export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ============ 合并单元格 ============
export interface MergeCell {
  row: number;
  col: number;
  rowSpan: number;
  colSpan: number;
}

// ============ 滚动状态 ============
export interface ScrollState {
  scrollTop: number;
  scrollLeft: number;
  clientWidth: number;
  clientHeight: number;
}

// ============ 表格完整状态 ============
export interface TableState<T = any> {
  // 数据
  rawData: T[];
  processedData: T[]; // 排序/过滤/树形展开后

  // 列
  columns: Column<T>[];

  // 排序
  sortKey: string | null;
  sortDir: "asc" | "desc" | null;

  // 筛选
  filters: Record<string, any>; // { columnKey: filterValue }

  // 选择（行选中：驱动行高亮，与 checkbox 勾选解耦）
  selectedRowKeys: Set<any>;

  // 勾选（checkbox 勾选态：独立于行选中，由 CheckboxPlugin / 外部 API 驱动）
  checkedRowKeys: Set<any>;

  // 悬停
  hoveredRowIndex: number | null;
  hoveredColIndex: number | null;

  // 聚焦单元格（键盘导航）
  focusedCell: CellPosition | null;

  // 编辑态
  editingCell: CellPosition | null;
  editingValue: string;

  // 展开的行（树形）
  expandedRowKeys: Set<any>;

  // 列拖拽
  dragging: {
    sourceIndex: number;
    currentX: number;
    targetIndex: number;
    count?: number; // 拖拽的列数，默认 1
    dragTitle?: string; // 拖拽显示的标题
  } | null;

  // 滚动
  scroll: ScrollState;

  // 合并
  mergedCells: MergeCell[];

  // 合计行
  /** 受控合计行：外部传入，优先级高于 computedSummaryRow */
  summaryRow: Record<string, any> | null;
  /** 引擎自动聚合的合计行：列声明 summary 时基于 processedData（筛选/排序后可见数据）自动计算 */
  computedSummaryRow: Record<string, any> | null;
}

// ============ 筛选器配置 ============
export interface FilterCellProps<T = any> {
  column: Column<T>;
  value: any;
  onChange: (value: any) => void;
}

// ============ 状态变更动作 ============
export type TableAction<T = any> =
  | { type: "SET_DATA"; data: T[] }
  | { type: "SET_COLUMNS"; columns: Column<T>[] }
  | { type: "SET_SORT"; key: string | null; dir: "asc" | "desc" | null }
  | { type: "SET_FILTER"; key: string; value: any }
  | { type: "CLEAR_FILTER"; key?: string }
  | { type: "CLEAR_ALL_FILTER" }
  | { type: "SET_HOVER"; rowIndex: number | null; colIndex: number | null }
  | { type: "TOGGLE_SELECT"; rowKey: any }
  | { type: "SELECT_ROW"; rowKey: any }
  | { type: "SELECT_ALL"; rowKeys: any[] }
  | { type: "CLEAR_SELECT" }
  | { type: "TOGGLE_CHECK"; rowKey: any }
  | { type: "CHECK_ALL"; rowKeys: any[] }
  | { type: "CLEAR_CHECK" }
  | { type: "SET_FOCUSED_CELL"; cell: CellPosition | null }
  | { type: "START_EDIT"; cell: CellPosition; value: string }
  | { type: "UPDATE_EDIT_VALUE"; value: string }
  | { type: "COMMIT_EDIT" }
  | { type: "CANCEL_EDIT" }
  | { type: "TOGGLE_EXPAND"; rowKey: any }
  | { type: "SET_SCROLL"; scroll: ScrollState }
  | { type: "START_DRAG"; sourceIndex: number; x: number; count?: number; dragTitle?: string }
  | { type: "UPDATE_DRAG"; x: number; targetIndex: number }
  | { type: "END_DRAG" }
  | { type: "RESIZE_COLUMN"; colIndex: number; width: number }
  | { type: "REORDER_COLUMNS"; fromIndex: number; toIndex: number; count?: number }
  | { type: "SET_MERGED_CELLS"; cells: MergeCell[] }
  | { type: "SET_SUMMARY_ROW"; summaryRow: Record<string, any> | null }
  | { type: "BATCH"; actions: TableAction<T>[] };

// core/types.ts  追加

/**
 * 列分组节点（可递归嵌套）
 * 叶子节点就是普通 Column，分组节点有 children
 */
export interface ColumnGroup<T = any> {
  title: string;
  key?: string; // 可选，用于标识
  headerAlign?: "left" | "center" | "right";
  /**
   * 自定义表头渲染器（canvas 绘制）：分组节点也支持自定义表头。
   * 声明后该分组不画默认 title 文字，改为调用此函数绘制。
   */
  headerRenderer?: (ctx: CanvasRenderingContext2D, props: HeaderCellProps<T>) => void;
  /**
   * 自定义表头命中区域（分组节点也支持）：声明该分组表头内可点击的矩形区域（相对分组表头左上角）。
   * 与 headerRenderer 配合使用。点击命中某区域时，header:click 事件的 payload 携带命中的区域对象（area）。
   */
  headerHitAreas?: (props: HeaderCellProps<T>) => HeaderHitArea[];
  children: ColumnNode<T>[];
  // 以下由系统计算填充，用户无需传入
  _depth?: number; // 该分组所在层级
  _width?: number; // 该分组横跨的总宽度
  _colSpan?: number; // 横跨的叶子列数
}

export type ColumnNode<T = any> = Column<T> | ColumnGroup<T>;

/**
 * 判断是否为分组节点
 */
export function isColumnGroup<T>(node: ColumnNode<T>): node is ColumnGroup<T> {
  return "children" in node && Array.isArray(node.children);
}

/**
 * 扁平化后的表头单元格信息（用于渲染）
 */
export interface HeaderCell<T = any> {
  title: string;
  x: number; // 屏幕 x
  y: number; // 屏幕 y（第几层 * headerRowHeight）
  width: number; // 横跨宽度
  height: number; // 纵跨高度（叶子列可能跨多层）
  colSpan: number;
  rowSpan: number;
  depth: number; // 所在层级
  isLeaf: boolean;
  column?: Column<T>; // 叶子节点才有
  /** 自定义表头渲染器（叶子列或分组节点均可），由 ColumnGroupResolver 构建时拷贝 */
  headerRenderer?: (ctx: CanvasRenderingContext2D, props: HeaderCellProps<T>) => void;
  /** 自定义表头命中区域（叶子列或分组节点均可），由 ColumnGroupResolver 构建时拷贝 */
  headerHitAreas?: (props: HeaderCellProps<T>) => HeaderHitArea[];
  headerAlign?: "left" | "center" | "right";
}
