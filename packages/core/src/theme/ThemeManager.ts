// theme/ThemeManager.ts

export interface TableTheme {
  // 尺寸
  headerHeight: number;
  rowHeight: number;
  cellPaddingH: number;

  // 表头
  headerBg: string;
  headerTextColor: string;
  headerFont: string;
  headerBorderColor: string;

  // 单元格
  cellBg: string;
  cellAltBg: string;
  cellTextColor: string;
  cellFont: string;

  // 交互色
  hoverBg: string;
  selectedBg: string;
  focusColor: string;
  primaryColor: string;

  // 边框
  borderColor: string;

  // 排序
  sortIconColor: string;

  // 拖拽
  dragActiveColor: string;

  // 滚动条（如果自定义）
  scrollbarTrackColor: string;
  scrollbarThumbColor: string;
  /** 是否显示列竖线，默认 false */
  showColumnBorder?: boolean;
  /** 列竖线颜色（不设则用 borderColor） */
  columnBorderColor?: string;

  // 合计行
  /** 合计行背景色 */
  summaryRowBg?: string;
  /** 合计行文字颜色 */
  summaryRowTextColor?: string;
  /** 合计行字体 */
  summaryRowFont?: string;
}
