// components/FilterRow.tsx
// React 适配层筛选行组件。
// 用原生 DOM 渲染筛选控件（零 UI 依赖），支持通过 filterRenderers 全局替换控件类型，
// 或通过 column.filterRenderer 逐列自定义。
//
// 布局：拆分为左固定 / 中间滚动 / 右固定三部分。
// 中间滚动部分用 transform: translateX(-scrollLeft) 跟随水平滚动。

import React from "react";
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

/** 数字筛选：<input type="number"> */
function NumberFilter({ value, onChange }: FilterCellProps) {
  return (
    <input
      type="number"
      placeholder="请输入数字"
      value={value === undefined || value === null ? "" : String(value)}
      onChange={(e) => {
        const v = e.target.value;
        onChange(v === "" ? undefined : Number(v));
      }}
      style={inputStyle}
    />
  );
}

/** 日期筛选：<input type="date"> */
function DateFilter({ value, onChange }: FilterCellProps) {
  return (
    <input type="date" value={value || ""} onChange={(e) => onChange(e.target.value || undefined)} style={inputStyle} />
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

export interface FilterRowProps<T> {
  columns: Column<T>[];
  filters: Record<string, any>;
  /** 用户自定义控件注册表（覆盖默认原生控件） */
  filterRenderers?: Partial<Record<FilterType, FilterCellRenderer<T>>>;
  onFilterChange: (key: string, value: any) => void;
}

export function FilterRow<T>({ columns, filters, filterRenderers, onFilterChange }: FilterRowProps<T>) {
  // 计算固定列宽度
  const leftFixedWidth = columns.filter((col) => col.fixed === "left").reduce((sum, col) => sum + col.width, 0);
  const rightFixedWidth = columns.filter((col) => col.fixed === "right").reduce((sum, col) => sum + col.width, 0);
  const middleColumnsWidth = columns.filter((col) => !col.fixed).reduce((sum, col) => sum + col.width, 0);

  return (
    <div
      style={{
        display: "flex",
        width: "100%",
        height: 32,
        background: "#fafafa",
        borderBottom: "1px solid #e8e8e8",
        position: "relative",
      }}
    >
      {/* 左侧固定列筛选行 */}
      {columns
        .filter((col) => col.fixed === "left")
        .map((col) => (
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
              background: "#fafafa",
              flexShrink: 0,
              position: "relative",
              zIndex: 10,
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
        {columns
          .filter((col) => !col.fixed)
          .map((col) => (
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
                background: "#fafafa",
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

      {/* 右侧固定列筛选行 */}
      {rightFixedWidth > 0 && (
        <div
          style={{
            position: "absolute",
            right: 0,
            top: 0,
            display: "flex",
            background: "#fafafa",
            zIndex: 10,
          }}
        >
          {columns
            .filter((col) => col.fixed === "right")
            .map((col) => (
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
                  background: "#fafafa",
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
