// render/painters/PainterContext.ts

import { MergeCellManager } from "../../core/MergeCellManager";
import { StateStore } from "../../core/StateStore";
import { Column, HeaderCell, Rect, ScrollState } from "../../core/types";
import { TableTheme } from "../../theme/ThemeManager";
import { RendererRegistry } from "../renderers/RendererRegistry";
import { ColumnLayout, Viewport } from "../Viewport";

// ============================================================
// PainterContext —— 画笔共享上下文
//
// 所有 Painter 都需要访问 theme、store 等资源。
// 将这些公共依赖聚合为一个上下文对象传递，
// 避免每个 Painter 都持有相同的一套引用。
// ============================================================

export interface PainterContext<T extends Record<string, any>> {
  /** 主题配置 */
  theme: TableTheme;
  /** 状态存储 */
  store: StateStore<T>;
  /** 视口计算工具 */
  viewport: Viewport;
  /** 合并单元格管理器 */
  mergeManager: MergeCellManager;
  /** 单元格渲染器注册表 */
  rendererRegistry: RendererRegistry;
  /** 总表头高度 */
  totalHeaderHeight: number;
  /** 合计行数据（固定底部）：受控 summaryRow 优先，否则用引擎自动聚合的 computedSummaryRow */
  summaryRow: Record<string, any> | null;

  // ---- 工具方法 ----

  /** 获取行在屏幕上的 Y 坐标 */
  getRowScreenY(rowIndex: number, scrollTop: number): number;

  /** 获取某单元格在屏幕上的矩形 */
  getCellScreenRect(
    rowIndex: number,
    colIndex: number,
    columns: Column<T>[],
    layout: ColumnLayout,
    scroll: ScrollState
  ): Rect | null;

  /** 获取某列的屏幕 X 坐标（用于拖拽指示线） */
  getColumnScreenX(colIndex: number, layout: ColumnLayout, scroll: ScrollState, useRightEdge: boolean): number | null;

  /** 文字截断 + 省略号 */
  getEllipsisText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string;

  /** 在 columns 数组中查找某列的索引 */
  findColIndex(columns: Column<T>[], col: Column<T>): number;

  /** 获取 rowKey 配置 */
  getRowKey(): string;

  /** 获取列布局（带缓存） */
  getLayout(columns: Column<T>[], scroll: ScrollState): ColumnLayout;

  /** 获取多级表头单元格列表（带缓存） */
  getHeaderCells(): HeaderCell<T>[];

  /** 获取最大表头深度 */
  getMaxHeaderDepth(): number;
}
