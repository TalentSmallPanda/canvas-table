// components/FilterRow.tsx
// React 适配层筛选行组件。
// 用原生 DOM 渲染筛选控件（零 UI 依赖），支持通过 filterRenderers 全局替换控件类型，
// 或通过 column.filterRenderer 逐列自定义。
//
// 布局：拆分为左固定 / 中间滚动 / 右固定三部分。
// 中间滚动部分用 transform: translateX(-scrollLeft) 跟随水平滚动。

import React, { useMemo } from "react";
import { Column, FilterCellProps } from "canvas-table-core";

/** 筛选控件渲染器类型 */
export type FilterCellRenderer<T = any> = (props: FilterCellProps<T>) => React.ReactNode;

/** 筛选类型 */
export type FilterType = "text" | "select" | "number" | "date" | "custom";

/** 默认筛选控件注册表（原生 HTML 控件，零依赖） */
export const DEFAULT_FILTER_RENDERERS: Record<FilterType, FilterCellRenderer<any>> = {
  text: TextFilter,
  select: SelectFilter,
  number: NumberFilter,
  date: DateFilter,
  custom: () => null, // custom 类型需要 filterRenderer 或用户注入
};

/** 文本筛选：<input type="text"> */
function TextFilter({ value, onChange }: FilterCellProps) {
  return (
    <input
      type="text"
      placeholder="筛选..."
      value={value || ""}
      onChange={(e) => onChange(e.target.value)}
      style={inputStyle}
    />
  );
}

/** 下拉筛选：<select> */
function SelectFilter({ column, value, onChange }: FilterCellProps) {
  return (
    <select
      value={value === undefined || value === null ? "" : String(value)}
      onChange={(e) => {
        const v = e.target.value;
        onChange(v === "" ? undefined : v);
      }}
      style={inputStyle}
    >
      <option value="">全部</option>
      {column.filterOptions?.map((opt) => (
        <option key={String(opt.value)} value={String(opt.value)}>
          {opt.label}
        </option>
      ))}
    </select>
  );
}

/** 数字筛选（范围）：两个 number 框，onChange 传 [min, max]（空值用 undefined 占位） */
function NumberFilter({ value, onChange }: FilterCellProps) {
  const range = Array.isArray(value) ? value : [];
  return (
    <div style={rangeStyle}>
      <input
        type="number"
        placeholder="最小"
        value={range[0] ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onChange([v === "" ? undefined : Number(v), range[1]]);
        }}
        style={rangeInputStyle}
      />
      <span style={rangeSepStyle}>~</span>
      <input
        type="number"
        placeholder="最大"
        value={range[1] ?? ""}
        onChange={(e) => {
          const v = e.target.value;
          onChange([range[0], v === "" ? undefined : Number(v)]);
        }}
        style={rangeInputStyle}
      />
    </div>
  );
}

/** 日期筛选（范围）：两个 date 框，onChange 传 [min, max]（空值用 undefined 占位） */
function DateFilter({ value, onChange }: FilterCellProps) {
  const range = Array.isArray(value) ? value : [];
  return (
    <div style={rangeStyle}>
      <input
        type="date"
        value={range[0] ?? ""}
        onChange={(e) => onChange([e.target.value || undefined, range[1]])}
        style={rangeInputStyle}
      />
      <span style={rangeSepStyle}>~</span>
      <input
        type="date"
        value={range[1] ?? ""}
        onChange={(e) => onChange([range[0], e.target.value || undefined])}
        style={rangeInputStyle}
      />
    </div>
  );
}

/** 原生控件统一样式 */
const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 24,
  boxSizing: "border-box",
  padding: "0 6px",
  fontSize: 12,
  border: "1px solid #d9d9d9",
  borderRadius: 2,
  outline: "none",
  background: "#fff",
  color: "rgba(0, 0, 0, 0.85)",
};

/** 范围筛选容器样式 */
const rangeStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 2,
  width: "100%",
};

/** 范围筛选输入框样式（更窄，两个并排） */
const rangeInputStyle: React.CSSProperties = {
  ...inputStyle,
  width: "100%",
  minWidth: 0,
  padding: "0 4px",
};

/** 范围分隔符样式 */
const rangeSepStyle: React.CSSProperties = {
  flexShrink: 0,
  color: "#999",
  fontSize: 12,
  lineHeight: "24px",
};

// 边框颜色：canvas 用 0.5px 线宽画 #d9d9d9，视觉比 DOM 1px 边框更淡，
// 这里用更浅的色值补偿线宽差异，使 DOM 边框与 canvas 边框视觉一致
const BORDER_COLOR = "#ececec";
const ROW_BG = "#fafafa";
// 与 core OverlayPainter.drawShadow 对齐的固定列阴影渐变
const SHADOW_WIDTH = 10;
const SHADOW_GRADIENT = "rgba(0, 0, 0, 0.15)";

/** 固定列边缘阴影（跟随滚动显隐，由 CanvasTable 直接操作 opacity） */
function FixedShadow({ side, offset }: { side: "left" | "right"; offset: number }) {
  return (
    <div
      data-filter-shadow={side}
      style={{
        position: "absolute",
        [side]: offset,
        top: 0,
        width: SHADOW_WIDTH,
        height: "100%",
        background:
          side === "left"
            ? `linear-gradient(to right, ${SHADOW_GRADIENT}, transparent)`
            : `linear-gradient(to left, ${SHADOW_GRADIENT}, transparent)`,
        zIndex: 11,
        pointerEvents: "none",
        opacity: 0,
      }}
    />
  );
}

export interface FilterRowProps<T> {
  columns: Column<T>[];
  filters: Record<string, any>;
  /** 用户自定义控件注册表（覆盖默认原生控件） */
  filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<T>>>;
  onFilterChange: (key: string, value: any) => void;
}

export function FilterRow<T>({ columns, filters, filterRenderers, onFilterChange }: FilterRowProps<T>) {
  // 一次遍历同时产出三段列数组与宽度（避免多次 filter + reduce）
  const { leftFixedColumns, rightFixedColumns, middleColumns, leftFixedWidth, rightFixedWidth, middleColumnsWidth } =
    useMemo(() => {
      const left: Column<T>[] = [];
      const right: Column<T>[] = [];
      const middle: Column<T>[] = [];
      let leftW = 0;
      let rightW = 0;
      let middleW = 0;
      for (const col of columns) {
        if (col.fixed === "left") {
          left.push(col);
          leftW += col.width;
        } else if (col.fixed === "right") {
          right.push(col);
          rightW += col.width;
        } else {
          middle.push(col);
          middleW += col.width;
        }
      }
      return {
        leftFixedColumns: left,
        rightFixedColumns: right,
        middleColumns: middle,
        leftFixedWidth: leftW,
        rightFixedWidth: rightW,
        middleColumnsWidth: middleW,
      };
    }, [columns]);

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: 32,
        background: ROW_BG,
        // borderBottom: `1px solid ${BORDER_COLOR}`,
        position: "relative",
      }}
    >
      {/* 左侧固定列筛选行（absolute 定位，与中间/右固定统一层级） */}
      {leftFixedWidth > 0 && (
        <div
          style={{
            position: "absolute",
            left: 0,
            top: 0,
            display: "flex",
            background: ROW_BG,
            zIndex: 10,
            bottom: 0,
          }}
        >
          {leftFixedColumns.map((col) => (
            <div
              key={col.key as string}
              style={{
                width: col.width,
                minWidth: col.width,
                maxWidth: col.width,
                padding: "4px 8px",
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                background: ROW_BG,
                borderRight: `1px solid ${BORDER_COLOR}`,
                flexShrink: 0,
              }}
            >
              {col.filterable && (
                <FilterCell
                  column={col}
                  value={filters[col.key as string]}
                  filterRenderers={filterRenderers}
                  onChange={(value) => onFilterChange(col.key as string, value)}
                />
              )}
            </div>
          ))}
        </div>
      )}

      {/* 左固定列右缘阴影（滚动时显示） */}
      {leftFixedWidth > 0 && <FixedShadow side="left" offset={leftFixedWidth} />}

      {/* 中间滚动列筛选行 */}
      <div
        data-filter-middle
        style={{
          display: "flex",
          position: "absolute",
          left: leftFixedWidth,
          top: 0,
          width: middleColumnsWidth,
          overflow: "hidden",
        }}
      >
        {middleColumns.map((col) => (
          <div
            key={col.key as string}
            style={{
              width: col.width,
              minWidth: col.width,
              maxWidth: col.width,
              padding: "4px 8px",
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              background: ROW_BG,
              borderRight: `1px solid ${BORDER_COLOR}`,
              flexShrink: 0,
            }}
          >
            {col.filterable && (
              <FilterCell
                column={col}
                value={filters[col.key as string]}
                filterRenderers={filterRenderers}
                onChange={(value) => onFilterChange(col.key as string, value)}
              />
            )}
          </div>
        ))}
      </div>

      {/* 右固定列左缘阴影（未滚到底时显示） */}
      {rightFixedWidth > 0 && <FixedShadow side="right" offset={rightFixedWidth} />}

      {/* 右侧固定列筛选行 */}
      {rightFixedWidth > 0 && (
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            display: "flex",
            background: ROW_BG,
            zIndex: 10,
            bottom: 0,
          }}
        >
          {rightFixedColumns.map((col) => (
            <div
              key={col.key as string}
              style={{
                width: col.width,
                minWidth: col.width,
                maxWidth: col.width,
                padding: "4px 8px",
                boxSizing: "border-box",
                display: "flex",
                alignItems: "center",
                background: ROW_BG,
                borderRight: `1px solid ${BORDER_COLOR}`,
                flexShrink: 0,
              }}
            >
              {col.filterable && (
                <FilterCell
                  column={col}
                  value={filters[col.key as string]}
                  filterRenderers={filterRenderers}
                  onChange={(value) => onFilterChange(col.key as string, value)}
                />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface FilterCellPropsInternal<T> extends FilterCellProps<T> {
  filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<T>>>;
}

function FilterCell<T>({ column, value, onChange, filterRenderers }: FilterCellPropsInternal<T>) {
  const filterType = (column.filterType || "text") as FilterType;

  // 1. 逐列自定义（最高优先级）
  if (column.filterRenderer) {
    return <>{column.filterRenderer({ column, value, onChange })}</>;
  }

  // 2. 用户全局覆盖
  const userRenderer = filterRenderers?.[filterType];
  if (userRenderer) {
    return <>{userRenderer({ column, value, onChange })}</>;
  }

  // 3. 默认原生控件
  const DefaultRenderer = DEFAULT_FILTER_RENDERERS[filterType];
  return <>{DefaultRenderer({ column, value, onChange })}</>;
}

export default FilterRow;
