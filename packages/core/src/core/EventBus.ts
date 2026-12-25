// core/EventBus.ts

import { CellPosition, Column, HeaderHitArea, Rect } from "./types";

export type TableEventType =
  // 鼠标原始事件（由 MouseHandler 派发）
  | "mouse:down"
  | "mouse:move"
  | "mouse:up"
  | "mouse:click"
  | "mouse:dblclick"
  | "mouse:contextmenu"
  | "mouse:leave"
  // 语义事件（由插件或 MouseHandler 派发）
  | "header:click"
  | "header:dblclick"
  | "cell:click"
  | "cell:dblclick"
  | "cell:hover"
  | "cell:contextmenu"
  | "row:click"
  // 状态变更事件（由 StateStore 派发）
  | "state:changed"
  // 渲染事件
  | "before:render"
  | "after:render"
  // 外部回调事件
  | "sort:change"
  | "selection:change"
  | "check:change"
  | "checkbox:toggle"
  | "column:resize"
  | "column:reorder"
  | "edit:commit"
  | "row:expand";

export interface TableEventPayload {
  "mouse:down": { x: number; y: number; rawEvent: MouseEvent; cell?: CellPosition; isHeader: boolean };
  "mouse:move": { x: number; y: number; rawEvent: MouseEvent; cell?: CellPosition; isHeader: boolean };
  "mouse:up": { x: number; y: number; rawEvent: MouseEvent };
  "mouse:click": { x: number; y: number; rawEvent: MouseEvent; cell?: CellPosition; isHeader: boolean };
  "mouse:dblclick": { x: number; y: number; rawEvent: MouseEvent; cell?: CellPosition };
  "mouse:contextmenu": { x: number; y: number; rawEvent: MouseEvent; cell?: CellPosition };
  "mouse:leave": Record<string, never>;
  "header:click": { colIndex: number; column: Column; area: HeaderHitArea | null; cellRect: Rect };
  "header:dblclick": { colIndex: number; column: Column };
  "cell:click": {
    rowIndex: number;
    colIndex: number;
    row: any;
    column: Column;
    area: HeaderHitArea | null;
    cellRect: Rect;
  };
  "cell:dblclick": { rowIndex: number; colIndex: number; row: any; column: Column };
  "cell:hover": { rowIndex: number; colIndex: number };
  "cell:contextmenu": { rowIndex: number; row: any; x: number; y: number };
  "row:click": { rowIndex: number; row: any };
  "state:changed": { prevState: any; nextState: any; changedKeys: string[] };
  "before:render": Record<string, never>;
  "after:render": Record<string, never>;
  "sort:change": { key: string | null; dir: "asc" | "desc" | null };
  "selection:change": { selectedKeys: Set<any> };
  "check:change": { checkedKeys: Set<any> };
  "checkbox:toggle": { row: any; column: Column; checkedKey: string; checked: boolean };
  "column:resize": { colIndex: number; width: number };
  "column:reorder": { fromIndex: number; toIndex: number; count: number };
  "edit:commit": { rowIndex: number; colIndex: number; oldValue: any; newValue: string };
  "row:expand": { rowKey: any; expanded: boolean };
}

type Handler<K extends TableEventType> = (payload: TableEventPayload[K]) => void;
type Fn = (payload: any) => void;

export class EventBus {
  private listeners = new Map<string, Set<Fn>>();
  private onceListeners = new Map<string, Set<Fn>>();

  on<K extends TableEventType>(type: K, handler: Handler<K>): () => void {
    if (!this.listeners.has(type)) {
      this.listeners.set(type, new Set());
    }
    this.listeners.get(type)!.add(handler);

    // 返回取消订阅函数
    return () => {
      this.listeners.get(type)?.delete(handler);
    };
  }

  once<K extends TableEventType>(type: K, handler: Handler<K>): void {
    if (!this.onceListeners.has(type)) {
      this.onceListeners.set(type, new Set());
    }
    this.onceListeners.get(type)!.add(handler);
  }

  emit<K extends TableEventType>(type: K, payload: TableEventPayload[K]): void {
    this.listeners.get(type)?.forEach((fn) => {
      try {
        fn(payload);
      } catch (e) {
        console.error(`[EventBus] Error in handler for "${type}":`, e);
      }
    });

    // 处理 once 监听
    const onceSet = this.onceListeners.get(type);
    if (onceSet?.size) {
      onceSet.forEach((fn) => {
        try {
          fn(payload);
        } catch (e) {
          console.error(`[EventBus] Error in once handler for "${type}":`, e);
        }
      });
      onceSet.clear();
    }
  }

  off<K extends TableEventType>(type: K, handler: Handler<K>): void {
    this.listeners.get(type)?.delete(handler);
  }

  clear(): void {
    this.listeners.clear();
    this.onceListeners.clear();
  }
}
