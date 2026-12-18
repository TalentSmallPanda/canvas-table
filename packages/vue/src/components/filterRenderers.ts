// components/filterRenderers.ts
// Vue 适配层默认筛选控件（原生 HTML 控件，零依赖）。
// 用渲染函数返回 VNode，供 FilterRow.vue 使用。

import { h } from "vue";
import type { FilterCellProps } from "canvas-table-core";

/** 筛选控件渲染器类型（Vue 渲染函数，返回 VNode） */
export type FilterCellRenderer<T = any> = (props: FilterCellProps<T>) => unknown;

/** 筛选类型 */
export type FilterType = "text" | "select" | "number" | "date" | "custom";

/** 原生控件统一样式 */
const inputStyle = {
  width: "100%",
  height: "24px",
  boxSizing: "border-box",
  padding: "0 6px",
  fontSize: "12px",
  border: "1px solid #d9d9d9",
  borderRadius: "2px",
  outline: "none",
  background: "#fff",
  color: "rgba(0, 0, 0, 0.85)",
} as const;

/** 文本筛选：<input type="text"> */
function TextFilter({ value, onChange }: FilterCellProps) {
  return h("input", {
    type: "text",
    placeholder: "筛选...",
    value: value || "",
    style: inputStyle,
    onInput: (e: Event) => onChange((e.target as HTMLInputElement).value),
  });
}

/** 下拉筛选：<select> */
function SelectFilter({ column, value, onChange }: FilterCellProps) {
  const options = (column.filterOptions || []).map((opt) =>
    h("option", { key: String(opt.value), value: String(opt.value) }, opt.label)
  );
  return h(
    "select",
    {
      value: value === undefined || value === null ? "" : String(value),
      style: inputStyle,
      onChange: (e: Event) => {
        const v = (e.target as HTMLSelectElement).value;
        onChange(v === "" ? undefined : v);
      },
    },
    [h("option", { value: "" }, "全部"), ...options]
  );
}

/** 数字筛选：<input type="number"> */
function NumberFilter({ value, onChange }: FilterCellProps) {
  return h("input", {
    type: "number",
    placeholder: "请输入数字",
    value: value === undefined || value === null ? "" : String(value),
    style: inputStyle,
    onInput: (e: Event) => {
      const v = (e.target as HTMLInputElement).value;
      onChange(v === "" ? undefined : Number(v));
    },
  });
}

/** 日期筛选：<input type="date"> */
function DateFilter({ value, onChange }: FilterCellProps) {
  return h("input", {
    type: "date",
    value: value || "",
    style: inputStyle,
    onChange: (e: Event) => onChange((e.target as HTMLInputElement).value || undefined),
  });
}

/** 默认筛选控件注册表（原生 HTML 控件，零依赖） */
export const DEFAULT_FILTER_RENDERERS: Record<FilterType, FilterCellRenderer<any>> = {
  text: TextFilter,
  select: SelectFilter,
  number: NumberFilter,
  date: DateFilter,
  custom: () => null, // custom 类型需要 filterRenderer 或用户注入
};
