// plugins/ColumnDragPlugin.ts

import { Column, ColumnNode, HeaderCell, isColumnGroup, ScrollState } from "../core/types";
import { Plugin, PluginContext } from "./Plugin";

export class ColumnDragPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "column-drag";
  private unsubscribers: (() => void)[] = [];
  private ctx: PluginContext<T> | null = null;
  /** 当前拖拽的清理函数（解绑 window 监听器），防止 mouseup 丢失导致监听器叠加 */
  private cleanup: (() => void) | null = null;

  install(ctx: PluginContext<T>) {
    this.ctx = ctx;
    const unsub = ctx.eventBus.on("mouse:down", ({ x, y, rawEvent, isHeader }) => {
      if (!isHeader) return;

      const state = ctx.store.getState();
      const { columns, scroll } = state;

      // 1. 识别点击的是哪个表头单元格
      const clickedCell = this.findClickedHeaderCell(x, y, columns, scroll);
      if (!clickedCell) return;

      // 2. 确定要拖拽的列范围 (startIndex 和 count)
      let dragColIndex = -1;
      let dragCount = 1;

      if (clickedCell.isLeaf && clickedCell.column) {
        dragColIndex = columns.findIndex((c) => c.key === clickedCell.column?.key);
      } else {
        // 如果是组，找到它包含的所有叶子列
        const leafKeys = this.getLeafKeysForHeaderCell(clickedCell);
        const indices = leafKeys.map((key) => columns.findIndex((c) => c.key === key)).filter((idx) => idx !== -1);
        if (indices.length > 0) {
          dragColIndex = Math.min(...indices);
          dragCount = indices.length;
        }
      }

      if (dragColIndex === -1) return;
      const firstCol = columns[dragColIndex];

      // 固定列或明确禁拖的列跳过
      if (firstCol.fixed || firstCol.draggable === false) return;
      // Resize 区域不触发拖拽
      if (this.isResizeArea(x, columns, scroll)) return;

      // 上一次拖拽的监听器若未清理（mouseup 丢失），先解绑，避免叠加
      this.teardown();

      const startX = rawEvent.clientX;
      let hasMoved = false;

      const onMove = (me: MouseEvent) => {
        const container = ctx.getContainer();
        if (!container) return;

        if (!hasMoved) {
          if (Math.abs(me.clientX - startX) < 5) return;
          hasMoved = true;
          ctx.store.dispatch({
            type: "START_DRAG",
            sourceIndex: dragColIndex,
            x,
            count: dragCount,
            dragTitle: clickedCell.title,
          });
        }

        const rect = container.getBoundingClientRect();
        const curX = me.clientX - rect.left;
        const targetIdx = this.calcTargetIndex(curX, columns, scroll, dragCount);

        ctx.store.dispatch({
          type: "UPDATE_DRAG",
          x: curX,
          targetIndex: targetIdx,
        });
      };

      const onUp = () => {
        this.teardown();

        if (hasMoved) {
          const dragState = ctx.store.getState().dragging;
          if (dragState && dragState.sourceIndex !== dragState.targetIndex) {
            ctx.store.dispatch({
              type: "REORDER_COLUMNS",
              fromIndex: dragState.sourceIndex,
              toIndex: dragState.targetIndex,
              count: dragState.count,
            });
            ctx.eventBus.emit("column:reorder", {
              fromIndex: dragState.sourceIndex,
              toIndex: dragState.targetIndex,
              count: dragState.count ?? 1,
            });
          }
          ctx.store.dispatch({ type: "END_DRAG" });
        }
      };

      window.addEventListener("mousemove", onMove);
      window.addEventListener("mouseup", onUp);
      this.cleanup = () => {
        window.removeEventListener("mousemove", onMove);
        window.removeEventListener("mouseup", onUp);
      };
    });

    this.unsubscribers.push(unsub);
  }

  private teardown() {
    this.cleanup?.();
    this.cleanup = null;
  }

  private findClickedHeaderCell(x: number, y: number, columns: Column<T>[], scroll: ScrollState): HeaderCell<T> | null {
    if (!this.ctx) return null;
    const lh = this.ctx.renderEngine.getLayoutHelper();
    const headerCells = lh.getHeaderCells();
    const layout = lh.getLayout(columns, scroll);

    return (
      headerCells.find((cell) => {
        // 如果是叶子节点，尝试从 layout 中找到真实渲染位置
        if (cell.isLeaf && cell.column) {
          const colKey = cell.column.key;
          let screenX: number | null = null;

          // 1. 左固定
          const leftItem = layout.leftFixed.find((i) => i.col.key === colKey);
          if (leftItem) {
            screenX = leftItem.x;
          }
          // 2. 右固定
          else {
            const rightItem = layout.rightFixed.find((i) => i.col.key === colKey);
            if (rightItem) {
              screenX = rightItem.x;
            }
            // 3. 滚动区域
            else {
              const scrollItem = layout.scrollable.find((i) => i.col.key === colKey);
              if (scrollItem) {
                screenX = layout.leftFixedWidth + scrollItem.x - scroll.scrollLeft;
              }
            }
          }

          if (screenX !== null) {
            return x >= screenX && x < screenX + cell.width && y >= cell.y && y < cell.y + cell.height;
          }
        }

        // --- fallback: 非叶子节点或找不到布局项 ---
        let screenX = cell.x - scroll.scrollLeft;
        if (cell.x + cell.width <= layout.leftFixedWidth) {
          screenX = cell.x;
        } else if (layout.rightFixedWidth > 0) {
          if (cell.x + cell.width > layout.totalWidth - layout.rightFixedWidth) {
            // 右固定区域估算逻辑（仅用于分组）
          }
        }

        return x >= screenX && x < screenX + cell.width && y >= cell.y && y < cell.y + cell.height;
      }) || null
    );
  }

  private isResizeArea(x: number, columns: Column<T>[], scroll: ScrollState): boolean {
    const hw = 6;
    const fixedWidth = columns.filter((c) => c.fixed === "left").reduce((s: number, c) => s + (c.width || 0), 0);

    let accX = 0;
    for (const col of columns) {
      if (col.fixed === "left") {
        accX += col.width || 0;
        if (Math.abs(x - accX) <= hw) return true;
      }
    }

    let scrollAccX = fixedWidth - scroll.scrollLeft;
    for (const col of columns) {
      if (col.fixed) continue;
      scrollAccX += col.width || 0;
      if (scrollAccX > fixedWidth && Math.abs(x - scrollAccX) <= hw) return true;
    }

    // 右固定列（与 ColumnResizePlugin.findResizeHandle 的右固定列逻辑保持一致）
    const rightFixedWidth = columns.filter((c) => c.fixed === "right").reduce((s: number, c) => s + (c.width || 0), 0);
    const scrollableWidth = columns.filter((c) => !c.fixed).reduce((s: number, c) => s + (c.width || 0), 0);
    const contentWidth = Math.min(scroll.clientWidth || 0, fixedWidth + scrollableWidth + rightFixedWidth);

    let rightAcc = 0;
    for (let i = columns.length - 1; i >= 0; i--) {
      const col = columns[i];
      if (col.fixed !== "right") continue;
      rightAcc += col.width || 0;
      const rightEdge = contentWidth - rightAcc + col.width;
      if (Math.abs(x - rightEdge) <= hw) return true;
    }

    return false;
  }

  private calcTargetIndex(curX: number, columns: Column<T>[], scroll: ScrollState, dragCount: number = 1): number {
    const dragging = this.ctx?.store.getState().dragging;
    if (!dragging) return 0;

    const sourceCol = columns[dragging.sourceIndex];
    if (!sourceCol) return dragging.sourceIndex;

    let bestTargetIdx = dragging.sourceIndex;
    let minDistance = Infinity;

    let startIndex = 0;
    let endIndex = columns.length;

    for (let i = 0; i < columns.length; i++) {
      if (columns[i].fixed !== sourceCol.fixed) {
        if (i <= dragging.sourceIndex) {
          startIndex = i + 1;
        } else {
          endIndex = i;
          break;
        }
      }
    }

    for (let i = startIndex; i <= endIndex; i++) {
      if (i > dragging.sourceIndex && i < dragging.sourceIndex + dragCount) continue;

      if (this.isOrderValid(columns, dragging.sourceIndex, i, dragCount)) {
        let visualX = 0;
        const leftFixedWidth = columns.filter((c) => c.fixed === "left").reduce((s, c) => s + (c.width || 0), 0);

        if (sourceCol.fixed === "left") {
          for (let j = 0; j < i; j++) visualX += columns[j].width || 0;
        } else if (!sourceCol.fixed) {
          visualX = leftFixedWidth - scroll.scrollLeft;
          for (let j = 0; j < i; j++) {
            if (!columns[j].fixed) visualX += columns[j].width || 0;
          }
        }

        const dist = Math.abs(curX - visualX);
        if (dist < minDistance) {
          minDistance = dist;
          bestTargetIdx = i > dragging.sourceIndex ? i - dragCount : i;
        }
      }
    }

    return bestTargetIdx;
  }

  private isOrderValid(columns: Column<T>[], from: number, to: number, count: number = 1): boolean {
    if (from === to || (to > from && to <= from + count)) return true;

    const temp = columns.slice();
    const items = temp.splice(from, count);
    const insertPos = to > from ? to - count : to;
    temp.splice(insertPos, 0, ...items);

    const nodes = this.ctx?.renderEngine.getLayoutHelper().getColumnNodes();
    if (!nodes) return true;

    const checkContiguity = (nodeList: ColumnNode<T>[]): boolean => {
      for (const node of nodeList) {
        if (isColumnGroup(node)) {
          const leafKeys = this.getLeafKeys(node);
          const indices = leafKeys
            .map((key) => temp.findIndex((c) => c.key === key))
            .filter((idx) => idx !== -1)
            .sort((a, b) => a - b);

          if (indices.length > 1) {
            for (let i = 1; i < indices.length; i++) {
              if (indices[i] !== indices[i - 1] + 1) return false;
            }
          }
          if (!checkContiguity(node.children)) return false;
        }
      }
      return true;
    };

    return checkContiguity(nodes);
  }

  private getLeafKeysForHeaderCell(cell: HeaderCell<T>): any[] {
    const keys: any[] = [];
    if (cell.column) {
      keys.push(cell.column.key);
    } else {
      const node = this.findNodeByTitleAndDepth(cell.title, cell.depth);
      if (node) {
        const walk = (n: ColumnNode<T>) => {
          if (isColumnGroup(n)) n.children.forEach(walk);
          else keys.push(n.key);
        };
        walk(node);
      }
    }
    return keys;
  }

  private findNodeByTitleAndDepth(title: string, depth: number): ColumnNode<T> | null {
    const nodes = this.ctx?.renderEngine.getLayoutHelper().getColumnNodes();
    if (!nodes) return null;
    let found: ColumnNode<T> | null = null;
    const walk = (list: ColumnNode<T>[], d: number) => {
      for (const n of list) {
        if (n.title === title && d === depth) {
          found = n;
          return true;
        }
        if (isColumnGroup(n) && walk(n.children, d + 1)) return true;
      }
      return false;
    };
    walk(nodes, 0);
    return found;
  }

  private getLeafKeys(node: ColumnNode<T>): any[] {
    const keys: any[] = [];
    const walk = (n: ColumnNode<T>) => {
      if (isColumnGroup(n)) {
        n.children.forEach(walk);
      } else {
        keys.push(n.key);
      }
    };
    walk(node);
    return keys;
  }

  destroy() {
    this.teardown();
    this.unsubscribers.forEach((fn) => fn());
    this.unsubscribers = [];
  }
}
