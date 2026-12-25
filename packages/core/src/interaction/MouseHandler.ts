// interaction/MouseHandler.ts

import { EventBus } from "../core/EventBus";
import { StateStore } from "../core/StateStore";
import { isCheckboxColumn } from "../plugins/checkbox";
import { ColumnLayout, Viewport } from "../render/Viewport";
import { TableTheme } from "../theme/ThemeManager";
import { HitResult, HitTest } from "./HitTest";

export class MouseHandler<T extends Record<string, any>> {
  private container: HTMLDivElement | null = null;
  private eventBus: EventBus;
  private store: StateStore<T>;
  private hitTest: HitTest<T>;
  private theme: TableTheme;
  private viewport: Viewport;

  private boundHandlers: (() => void)[] = [];
  private currentLayout: ColumnLayout | null = null;
  private headerHeight: number;

  private mouseDownPos: { x: number; y: number } | null = null;
  private lastMousePos: { x: number; y: number } | null = null;

  // tooltip 测量用的 canvas（复用，避免每次创建）
  private measureCanvas: HTMLCanvasElement | null = null;
  private measureCtx: CanvasRenderingContext2D | null = null;

  // 缓存上次的 tooltip 信息，避免重复计算
  private lastTooltipKey: string = "";

  constructor(eventBus: EventBus, store: StateStore<T>, hitTest: HitTest<T>, theme: TableTheme, viewport: Viewport) {
    this.eventBus = eventBus;
    this.store = store;
    this.hitTest = hitTest;
    this.theme = theme;
    this.viewport = viewport;
    this.headerHeight = theme.headerHeight;

    // 创建离屏 canvas 用于文字测量
    this.measureCanvas = document.createElement("canvas");
    this.measureCtx = this.measureCanvas.getContext("2d");
  }

  setTheme(theme: TableTheme) {
    this.theme = theme;
  }

  setLayout(layout: ColumnLayout) {
    this.currentLayout = layout;
  }

  setHeaderHeight(height: number) {
    this.headerHeight = height;
  }

  bind(container: HTMLDivElement) {
    this.container = container;

    const handlers: [string, (e: MouseEvent) => void][] = [
      // - mousedown：派发 mouse:down 原始事件，供拖拽类交互使用（列宽拖拽 ColumnResizePlugin、列拖拽 ColumnDragPlugin）
      ["mousedown", this.onMouseDown.bind(this)],
      ["mousemove", this.onMouseMove.bind(this)],
      // - click：位移 ≤5px 才触发，派发 header:click / cell:click / row:click 语义事件，供点击类交互使用
      //   （排序 SortPlugin、勾选 CheckboxPlugin、行选中 SelectionPlugin、树形 TreePlugin）
      ["click", this.onClick.bind(this)],
      ["dblclick", this.onDblClick.bind(this)],
      ["contextmenu", this.onContextMenu.bind(this)],
      ["mouseleave", this.onMouseLeave.bind(this)],
    ];

    for (const [type, handler] of handlers) {
      container.addEventListener(type, handler as EventListener);
      this.boundHandlers.push(() => container.removeEventListener(type, handler as EventListener));
    }

    // 滚动后重新计算 hover 行（鼠标不动但下方行已变化）
    const unsub = this.eventBus.on("state:changed", ({ changedKeys }) => {
      if (changedKeys.includes("scroll") && this.lastMousePos) {
        this.recalcHover();
      }
    });
    this.boundHandlers.push(unsub);
  }

  // ======== 坐标转换 ========

  private getMousePos(e: MouseEvent) {
    const rect = this.container!.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  }

  // ======== 命中检测 ========

  private doHitTest(x: number, y: number): HitResult<T> {
    const state = this.store.getState();
    const layout = this.currentLayout;

    if (!layout) return { zone: "outside" };

    return this.hitTest.test(
      x,
      y,
      state.columns,
      state.processedData,
      layout,
      state.scroll,
      this.headerHeight,
      this.theme.rowHeight
    );
  }

  // ======== Tooltip 逻辑 ========

  /**
   * 判断文字是否溢出单元格，设置 container.title
   */
  private updateTooltip(row: T, column: any, rowIndex: number) {
    if (!this.container) return;

    // checkbox 列不需要 tooltip
    if (isCheckboxColumn(column)) {
      this.container.title = "";
      this.lastTooltipKey = "";
      return;
    }

    const value = (row as any)[column.key];
    const text = String(value ?? "");

    // 空文本
    if (!text) {
      this.container.title = "";
      this.lastTooltipKey = "";
      return;
    }

    // 缓存命中：同一个单元格不重复计算
    const tooltipKey = `${rowIndex}-${column.key}`;
    if (tooltipKey === this.lastTooltipKey) return;
    this.lastTooltipKey = tooltipKey;

    // 计算可用宽度
    const padding = (this.theme.cellPaddingH || 12) * 2;
    let availableWidth = (column.width || 100) - padding;

    // 树形列要减去缩进宽度
    const treeLevel = (row as any).__treeLevel;
    if (treeLevel !== undefined && column.renderer === "tree") {
      const indentSize = 20; // 默认缩进
      const hasChildren = (row as any).__hasChildren;
      availableWidth -= treeLevel * indentSize + (hasChildren ? 22 : 8);
    }

    // 快速预判：短文本不可能溢出
    // 英文约 7px/字，中文约 14px/字，取 7 做宽松预判
    if (text.length * 7 < availableWidth * 0.8) {
      this.container.title = "";
      return;
    }

    // 精确测量
    if (this.measureCtx) {
      this.measureCtx.font = this.theme.cellFont || "14px sans-serif";
      const textWidth = this.measureCtx.measureText(text).width;

      if (textWidth > availableWidth) {
        this.container.title = text;
      } else {
        this.container.title = "";
      }
    } else {
      // 没有 measureCtx 的降级：只要超过一定字数就显示
      this.container.title = text.length > Math.floor(availableWidth / 7) ? text : "";
    }
  }

  /**
   * 清除 tooltip
   */
  private clearTooltip() {
    if (this.container) {
      this.container.title = "";
    }
    this.lastTooltipKey = "";
  }

  // ======== mousedown ========

  private onMouseDown(e: MouseEvent) {
    const pos = this.getMousePos(e);
    this.mouseDownPos = pos; // 记录按下位置

    const hit = this.doHitTest(pos.x, pos.y);
    const isHeader = hit.zone === "header";

    this.eventBus.emit("mouse:down", {
      ...pos,
      rawEvent: e,
      isHeader,
      cell: hit.zone === "cell" ? { rowIndex: hit.rowIndex, colIndex: hit.colIndex } : undefined,
    });
  }

  // ======== mousemove ========

  private onMouseMove(e: MouseEvent) {
    const pos = this.getMousePos(e);
    this.lastMousePos = pos;
    const hit = this.doHitTest(pos.x, pos.y);

    // 1. 光标样式
    if (this.container) {
      if (hit.zone === "header" && hit.isResizeHandle) {
        this.container.style.cursor = "col-resize";
      } else if (hit.zone === "header") {
        this.container.style.cursor = "pointer";
      } else {
        this.container.style.cursor = "default";
      }
    }

    // 2. hover 状态 + tooltip
    if (hit.zone === "cell") {
      this.store.dispatch({
        type: "SET_HOVER",
        rowIndex: hit.rowIndex,
        colIndex: hit.colIndex,
      });
      this.eventBus.emit("cell:hover", {
        rowIndex: hit.rowIndex,
        colIndex: hit.colIndex,
      });

      // tooltip
      this.updateTooltip(hit.row, hit.column, hit.rowIndex);
    } else if (hit.zone === "header") {
      // 表头区域：显示列标题作为 tooltip（可选）
      this.store.dispatch({
        type: "SET_HOVER",
        rowIndex: null,
        colIndex: null,
      });
      this.clearTooltip();
    } else {
      this.store.dispatch({
        type: "SET_HOVER",
        rowIndex: null,
        colIndex: null,
      });
      this.clearTooltip();
    }

    // 3. 派发原始事件
    this.eventBus.emit("mouse:move", {
      ...pos,
      rawEvent: e,
      isHeader: hit.zone === "header",
      cell: hit.zone === "cell" ? { rowIndex: hit.rowIndex, colIndex: hit.colIndex } : undefined,
    });
  }

  // ======== click ========

  private onClick(e: MouseEvent) {
    const pos = this.getMousePos(e);

    // 关键：如果位移超过 5px，认为是在拖拽，不触发 click 事件
    if (this.mouseDownPos) {
      const dx = Math.abs(pos.x - this.mouseDownPos.x);
      const dy = Math.abs(pos.y - this.mouseDownPos.y);
      if (dx > 5 || dy > 5) {
        this.mouseDownPos = null;
        return;
      }
    }
    this.mouseDownPos = null;

    const hit = this.doHitTest(pos.x, pos.y);

    if (hit.zone === "header" && !hit.isResizeHandle) {
      // 归一化：所有表头点击统一走 header:click，area 携带命中的区域对象（sort/checkbox/自定义）
      this.eventBus.emit("header:click", {
        colIndex: hit.colIndex,
        column: hit.column,
        area: hit.area,
        cellRect: hit.cellRect,
      });
    }

    if (hit.zone === "cell") {
      this.store.dispatch({
        type: "SET_FOCUSED_CELL",
        cell: { rowIndex: hit.rowIndex, colIndex: hit.colIndex },
      });

      // 归一化：所有表身点击统一走 cell:click，area 携带命中的区域对象（checkbox/自定义）
      this.eventBus.emit("cell:click", {
        rowIndex: hit.rowIndex,
        colIndex: hit.colIndex,
        row: hit.row,
        column: hit.column,
        area: hit.area,
        cellRect: hit.cellRect,
      });

      this.eventBus.emit("row:click", {
        rowIndex: hit.rowIndex,
        row: hit.row,
      });
    }
  }

  // ======== dblclick ========

  private onDblClick(e: MouseEvent) {
    const pos = this.getMousePos(e);
    const hit = this.doHitTest(pos.x, pos.y);

    if (hit.zone === "cell") {
      this.eventBus.emit("cell:dblclick", {
        rowIndex: hit.rowIndex,
        colIndex: hit.colIndex,
        row: hit.row,
        column: hit.column,
      });
    }

    if (hit.zone === "header") {
      this.eventBus.emit("header:dblclick", {
        colIndex: hit.colIndex,
        column: hit.column,
      });
    }
  }

  // ======== contextmenu ========

  private onContextMenu(e: MouseEvent) {
    e.preventDefault();
    const pos = this.getMousePos(e);
    const hit = this.doHitTest(pos.x, pos.y);

    if (hit.zone === "cell") {
      this.eventBus.emit("cell:contextmenu", {
        rowIndex: hit.rowIndex,
        row: hit.row,
        x: e.clientX,
        y: e.clientY,
      });
    }
  }

  // ======== mouseleave ========

  private onMouseLeave() {
    this.lastMousePos = null;
    this.store.dispatch({
      type: "SET_HOVER",
      rowIndex: null,
      colIndex: null,
    });
    this.eventBus.emit("mouse:leave", {});

    if (this.container) {
      this.container.style.cursor = "default";
    }

    this.clearTooltip();
  }

  // ======== 滚动后重算 hover ========

  private recalcHover() {
    if (!this.lastMousePos) return;
    const hit = this.doHitTest(this.lastMousePos.x, this.lastMousePos.y);
    if (hit.zone === "cell") {
      this.store.dispatch({
        type: "SET_HOVER",
        rowIndex: hit.rowIndex,
        colIndex: hit.colIndex,
      });
    } else {
      this.store.dispatch({
        type: "SET_HOVER",
        rowIndex: null,
        colIndex: null,
      });
    }
  }

  // ======== 销毁 ========

  destroy() {
    this.boundHandlers.forEach((fn) => fn());
    this.boundHandlers = [];
    this.container = null;
    this.measureCanvas = null;
    this.measureCtx = null;
    this.lastTooltipKey = "";
  }
}
