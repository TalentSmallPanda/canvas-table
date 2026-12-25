// plugins/checkbox.ts
//
// checkbox 列的领域工具：集中封装"业务受控勾选 vs 全局勾选"的判断，
// 避免在 CheckboxPlugin / KeyboardPlugin / 适配层中重复写魔法判断。

import { Column } from "../core/types";

/** checkbox 列的模式 */
export type CheckboxMode = "controlled" | "global" | "none";

/**
 * 判断某列是否为 checkbox 渲染列。
 */
export function isCheckboxColumn<T>(column: Column<T>): boolean {
  return column.renderer === "checkbox";
}

/**
 * 获取 checkbox 列绑定的业务字段（rendererParams.checkedKey）。
 * 未声明返回 undefined。
 */
export function getCheckedKey<T>(column: Column<T>): string | undefined {
  if (!isCheckboxColumn(column)) return undefined;
  const checkedKey = column.rendererParams?.checkedKey;
  return checkedKey === undefined ? undefined : String(checkedKey);
}

/**
 * 判断 checkbox 列的模式：
 * - "controlled"：声明了 checkedKey，勾选态绑定行数据字段，点击派发 checkbox:toggle 由使用方处理
 * - "global"    ：未声明 checkedKey（如 selection 列），操作全局 checkedRowKeys
 * - "none"      ：非 checkbox 列
 */
export function getCheckboxMode<T>(column: Column<T>): CheckboxMode {
  if (!isCheckboxColumn(column)) return "none";
  return getCheckedKey(column) !== undefined ? "controlled" : "global";
}
