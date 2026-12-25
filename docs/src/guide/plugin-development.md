# 插件开发

CanvasTable 的功能扩展全部基于插件协议。核心内置了 7 个插件（排序、选中、编辑、键盘、列宽、列拖拽、树形），你可以按同样的方式编写自定义插件。

## 插件协议

```ts
interface Plugin<T extends Record<string, any>> {
  /** 插件名，全局唯一（PluginManager 按名去重） */
  name: string;
  /** 安装插件：订阅事件、注册渲染器等 */
  install(context: PluginContext<T>): void;
  /** 可选：卸载时清理（取消订阅、移除 DOM） */
  destroy?(): void;
}

interface PluginContext<T extends Record<string, any>> {
  eventBus: EventBus;              // 订阅/派发事件
  store: StateStore<T>;            // 读写表格状态
  renderEngine: RenderEngine<T>;   // 注册渲染器、访问布局
  getContainer: () => HTMLDivElement | null;  // 滚动容器
  getCanvas: () => HTMLCanvasElement | null;  // 主 canvas
}
```

## 最小示例：行号列插件

```ts
import { Plugin, PluginContext } from "canvas-table-react"; // 或 canvas-table-core

export class RowNumberPlugin<T extends Record<string, any>> implements Plugin<T> {
  name = "row-number";
  private unsubs: (() => void)[] = [];

  install(ctx: PluginContext<T>) {
    // 订阅语义事件
    this.unsubs.push(
      ctx.eventBus.on("cell:click", ({ rowIndex, row }) => {
        console.log("clicked row", rowIndex, row);
      })
    );

    // 派发状态变更（自定义 action 需扩展 TableAction，见下文）
    // ctx.store.dispatch({ type: "MY_ACTION", ... });
  }

  destroy() {
    this.unsubs.forEach((fn) => fn());
    this.unsubs = [];
  }
}
```

## 使用插件

### React

```tsx
import { CanvasTable } from "canvas-table-react";

<CanvasTable
  columns={columns}
  data={data}
  rowKey="id"
  plugins={[new RowNumberPlugin()]}
/>;
```

### Vue

```vue
<CanvasTable :columns="columns" :data="data" row-key="id" :plugins="[new RowNumberPlugin()]" />
```

### 直接用核心引擎

```ts
import { TableCore, RowNumberPlugin } from "canvas-table-core";

const core = new TableCore({ rowKey: "id", columns, data });
core.use(new RowNumberPlugin());
```

## 内置插件参考

| 插件 | name | 职责 | 监听事件 | 派发事件 |
|---|---|---|---|---|
| `SortPlugin` | `sort` | 表头点击排序（asc → desc → 取消） | `header:click` | `sort:change` |
| `CheckboxPlugin` | `checkbox` | checkbox 勾选（独立于行选中）；`headerCheckbox` 开启时响应表头全选 | `cell:click`、`header:click`（`area.id === "checkbox"`） | `check:change` |
| `SelectionPlugin` | `selection` | 行选中（点行任意单元格高亮，传 `rowSelection` 时自动启用） | `cell:click` 等 | `selection:change` |
| `EditPlugin` | `edit` | 双击进入编辑、提交/取消 | `cell:dblclick` | `edit:commit` |
| `KeyboardPlugin` | `keyboard` | 方向键导航、Enter 编辑、空格键勾选/选中 | 键盘事件 | `state:changed` |
| `ColumnResizePlugin` | `column-resize` | 拖拽调整列宽 | `mouse:*` | `column:resize` |
| `ColumnDragPlugin` | `column-drag` | 拖拽调换列顺序 | `mouse:*` | `column:reorder` |
| `TreePlugin` | `tree` | 树形数据展开/收起 | `cell:click` | `row:expand` |

> React/Vue 适配层默认安装除 `TreePlugin` 外的全部插件（树形插件在列声明 `renderer: "tree"` 时自动创建）。用 `disableDefaultPlugins={["sort"]}` 可禁用指定默认插件。

## 编写规范

1. **必须实现 `destroy()`**：`install` 中添加的所有事件订阅、DOM 监听都要在 `destroy` 中清理，否则组件卸载后内存泄漏
2. **不要直接改 state**：所有状态变更走 `store.dispatch()`，保证 changedKeys 通知与渲染同步正确
3. **用 `store.batch()` 合并更新**：一次交互产生多个 action 时包在 batch 里，只触发一次重绘
4. **事件驱动而非轮询**：交互响应一律通过 `eventBus.on()` 订阅语义事件（`header:click`、`cell:click` 等），不要绑定原生 DOM 事件（除非通过 `getContainer()` 且在 destroy 中移除）
5. **name 唯一**：PluginManager 按名去重，重名插件会被跳过并告警

## 扩展状态（高级）

内置 `TableAction` 不够用时，有两种方式扩展状态：

1. **组合现有 action**：优先用现有 action（`SET_SORT`、`SET_FILTER` 等）表达
2. **自定义渲染器**：不改状态、只改绘制的需求（如自定义单元格绘制），通过 `CanvasTable` 的 `renderers` prop 传入（`{ 渲染器名: 渲染器实例 }`），然后在列上声明 `renderer: name`，无需新 action
