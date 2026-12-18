import { TableTheme } from "./ThemeManager";

// theme/defaultTheme.ts
export const defaultTheme: TableTheme = {
  headerHeight: 30,
  rowHeight: 30,
  cellPaddingH: 12,

  headerBg: "#f9f1e0",
  headerTextColor: "rgba(0, 0, 0, 0.85)",
  headerFont: "500 13px sans-serif",
  headerBorderColor: "#d9d9d9",

  cellBg: "#fff",
  cellAltBg: "#f9f1e0",
  cellTextColor: "rgba(0, 0, 0, 0.85)",
  cellFont: "14px sans-serif",

  hoverBg: "#f5f5f5",
  selectedBg: "#e6f7ff",
  focusColor: "#1890ff",
  primaryColor: "#1890ff",

  borderColor: "#d9d9d9",
  sortIconColor: "#bfbfbf",
  dragActiveColor: "#1890ff",

  scrollbarTrackColor: "#f1f1f1",
  scrollbarThumbColor: "#c1c1c1",
  showColumnBorder: true, // 默认显示
  columnBorderColor: "#d9d9d9",

  // 合计行样式
  summaryRowBg: "#fafafa",
  summaryRowTextColor: "rgba(0, 0, 0, 0.85)",
  summaryRowFont: "500 14px sans-serif",
};

// 暗色主题示例
export const darkTheme: TableTheme = {
  headerHeight: 30,
  rowHeight: 30,
  cellPaddingH: 12,

  headerBg: "#1f1f1f",
  headerTextColor: "rgba(255, 255, 255, 0.85)",
  headerFont: "500 13px sans-serif",
  headerBorderColor: "#303030",

  cellBg: "#141414",
  cellAltBg: "#1f1f1f",
  cellTextColor: "rgba(255, 255, 255, 0.85)",
  cellFont: "14px sans-serif",

  hoverBg: "#262626",
  selectedBg: "#111b26",
  focusColor: "#177ddc",
  primaryColor: "#177ddc",

  borderColor: "#303030",
  sortIconColor: "#595959",
  dragActiveColor: "#177ddc",

  scrollbarTrackColor: "#1f1f1f",
  scrollbarThumbColor: "#434343",

  // 合计行样式
  summaryRowBg: "#1f1f1f",
  summaryRowTextColor: "rgba(255, 255, 255, 0.85)",
  summaryRowFont: "500 14px sans-serif",
};
