// plugins/ClipboardPlugin.ts

import { Plugin, PluginContext } from "./Plugin";
import { isCheckboxColumn } from "./checkbox";

/**
 * 复制配置
 */
export interface ClipboardConfig {
  /**
   * 自定义单元格文本序列化（默认 String(value ?? "")）。
   * 用于日期格式化、数字千分位等场景。
   */
  formatCell?: (value: any, row: any, colKey: string) => string;
  /** 行之间是否包含表头行（列标题），默认 false */
  includeHeader?: boolean;
}

/**
 * 剪贴板插件：让 Canvas 表格支持 Ctrl+C 复制。
 *
 * 原理：Canvas 绘制的文字无法被浏览器原生选中，监听 document 的 copy 事件，
 * 把选中行（或焦点单元格）的内容序列化为 TSV 写入 clipboardData。
 * TSV 可被 Excel/WPS/Numbers 直接粘贴分列。
 *
 * 复制范围优先级：
 *   1. selectedRowKeys 非空 → 复制所有选中行的全部数据列
 *   2. 否则 focusedCell 存在 → 复制单个单元格
 *   3. 都没有 → 不拦截，放行浏览器默认行为
 *
 * 编辑态（editingCell 非空）不拦截：让 input 内的原生复制正常工作。
 */
export class ClipboardPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "clipboard";
  private config: Required<Pick<ClipboardConfig, "includeHeader">> & ClipboardConfig;
  private unsubscribers: (() => void)[] = [];
  private ctx: PluginContext<T> | null = null;

  constructor(config: ClipboardConfig = {}) {
    this.config = { includeHeader: false, ...config };
  }

  install(ctx: PluginContext<T>) {
    this.ctx = ctx;

    const onCopy = (e: ClipboardEvent) => {
      const state = ctx.store.getState();

      // 编辑态放行：input 内的原生复制不受干扰
      if (state.editingCell) return;

      const tsv = this.buildTsv(state);
      if (tsv === null) return; // 无选中无焦点：放行默认行为

      e.preventDefault();
      e.clipboardData?.setData("text/plain", tsv);
    };

    document.addEventListener("copy", onCopy);
    this.unsubscribers.push(() => document.removeEventListener("copy", onCopy));
  }

  /**
   * 构建要复制的 TSV 文本。
   * 返回 null 表示没有可复制内容（放行浏览器默认行为）。
   */
  private buildTsv(state: ReturnType<PluginContext<T>["store"]["getState"]>): string | null {
    if (!this.ctx) return null;

    const { processedData, columns, selectedRowKeys, focusedCell } = state;
    // 复制时排除功能列（checkbox 列）
    const dataCols = columns.filter((c) => !isCheckboxColumn(c));
    if (dataCols.length === 0) return null;

    const format = this.config.formatCell ?? ((value: any) => String(value ?? ""));
    const cellText = (row: T, colKey: keyof T) => format(row[colKey], row, colKey as string);

    // 范围 1：选中的行
    let rows: T[] | null = null;
    if (selectedRowKeys.size > 0) {
      const rowKey = this.ctx.store.getConfig().rowKey;
      rows = processedData.filter((r) => selectedRowKeys.has(r[rowKey]));
      if (rows.length === 0) return null; // 选中项已不在当前数据中（如筛选后）
    }

    // 范围 2：焦点单元格
    let singleCell: { row: T; colKey: keyof T } | null = null;
    if (!rows && focusedCell) {
      const col = columns[focusedCell.colIndex];
      const row = processedData[focusedCell.rowIndex];
      if (col && !isCheckboxColumn(col) && row) {
        singleCell = { row, colKey: col.key };
      }
    }

    if (!rows && !singleCell) return null;

    const lines: string[] = [];

    // 可选表头行
    if (this.config.includeHeader) {
      lines.push(dataCols.map((c) => c.title).join("\t"));
    }

    if (rows) {
      for (const row of rows) {
        lines.push(dataCols.map((c) => cellText(row, c.key)).join("\t"));
      }
    } else if (singleCell) {
      lines.push(cellText(singleCell.row, singleCell.colKey));
    }

    return lines.join("\n");
  }

  destroy() {
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
    this.ctx = null;
  }
}
