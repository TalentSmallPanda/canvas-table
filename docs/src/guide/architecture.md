# 架构原理

CanvasTable 采用**框架无关核心引擎 + React/Vue 薄适配层**的三层架构。本文说明各层的职责边界与数据流转。

## 整体分层

```
┌─────────────────────────────────────────────────┐
│  使用方（React / Vue 项目）                      │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  适配层（canvas-table-react / canvas-table-vue） │
│  - 薄封装：组件壳 + Hook/Composable              │
│  - 订阅 TableCore 状态驱动渲染                   │
│  - 提供框架相关的渲染器（编辑 input、筛选控件）  │
└──────────────┬──────────────────────────────────┘
               │
┌──────────────▼──────────────────────────────────┐
│  核心引擎（canvas-table-core，零框架依赖）       │
│  - TableCore：数据同步 + 状态订阅                │
│  - TableDOM：命令式 DOM 装配（canvas/滚动/坐标） │
│  - core/：StateStore、EventBus、TableCore        │
│  - render/：RenderEngine、Viewport、Painters     │
│  - interaction/：MouseHandler、HitTest           │
│  - plugins/：排序、选中、编辑、列宽、拖拽、树形  │
│  - theme/：主题配置                              │
└─────────────────────────────────────────────────┘
```

## 核心引擎内部

### TableCore：组装中枢

`TableCore` 是核心引擎的组装点，按依赖顺序创建各子系统：

1. **基础设施**：`EventBus`（类型安全事件总线）+ `StateStore`（集中式可变状态）+ `RendererRegistry`（单元格渲染器注册表）
2. **渲染引擎**：`RenderEngine`（持有 canvas 绘制管线）+ `Viewport`（行列虚拟化计算）+ `HitTest`（坐标 → 单元格命中）
3. **交互**：`MouseHandler`（把原生鼠标事件翻译成语义事件）
4. **插件**：`PluginManager` 向插件注入 `PluginContext`（eventBus/store/renderEngine/container/canvas）
5. **数据初始化**：`store.batch()` 批量 dispatch 初始 columns/data，只触发一次通知

### StateStore：单一数据源

状态集中在一个可变对象中，所有变更通过 `dispatch(action)` 走 reducer：

```ts
// 状态结构（节选）
interface TableState<T> {
  rawData: T[];          // 原始数据
  processedData: T[];    // 筛选 + 排序后的数据（渲染直接消费）
  columns: Column<T>[];
  sortKey / sortDir;     // 排序状态
  filters;               // 筛选条件
  selectedRowKeys: Set;  // 选中行
  editingCell;           // 编辑态
  scroll;                // 滚动位置 + 视口尺寸
  mergedCells;           // 合并单元格
  summaryRow;            // 合计行
}
```

关键机制：

- **changedKeys 精确通知**：每次 dispatch 返回实际变更的状态 key，监听方按 key 过滤，避免无效更新
- **batch 批量更新**：`store.batch(fn)` 内的多次 dispatch 合并为一次通知（`BATCH` action 同理）
- **processedData 派生**：`SET_DATA` / `SET_SORT` / `SET_FILTER` / `TOGGLE_EXPAND` 都会重算 `processedData`（筛选 → 排序 → 树形展开），渲染层只读这一个字段

### EventBus：解耦通信

所有跨模块通信走类型安全的事件总线，事件分四类：

| 类别 | 示例 | 派发者 |
|---|---|---|
| 鼠标原始事件 | `mouse:down` / `mouse:move` | MouseHandler |
| 语义事件 | `header:click` / `cell:click` | MouseHandler（经 HitTest 归一化） |
| 状态变更 | `state:changed`（携带 changedKeys） | StateStore |
| 外部回调 | `sort:change` / `edit:commit` / `selection:change` | 各插件 |

### 渲染管线

```
状态变化 → state:changed(changedKeys) → RenderEngine 标记脏区
        → LayerManager 分层（内容层/覆盖层）→ 只重绘脏区域
```

- **Viewport**：根据 `scroll` 状态计算可见行/列区间，只绘制视口内的单元格（行列双向虚拟化）
- **LayerManager**：canvas 分层管理，静态内容与高频变化（hover、拖拽预览）分离
- **DirtyManager**：脏区收集与合并，滚动时整帧重绘、局部变化时增量重绘

### TableCore 与 TableDOM

这两个类是核心引擎对适配层暴露的**唯一入口**：

- **TableCore**：核心引擎总入口，提供 `update()`（统一同步外部 props，内部 diff 后调对应 setter）、`on()`（状态订阅）、`getState()`、`use()`（安装插件）、`registerRenderer()`（注册渲染器）
- **TableDOM**：命令式装配 DOM 结构（canvas + 滚动容器 + 撑开元素），绑定 scroll/ResizeObserver，计算编辑态 input 的屏幕坐标。框架相关的部分（编辑控件、筛选控件）通过 `CellEditorHost` 接口由适配层注入

## 适配层职责

适配层只做三件事：

1. **生命周期桥接**：创建/销毁 TableCore（React 用 ref 持有兼容 StrictMode，Vue 用 `onBeforeUnmount` 清理）
2. **响应式桥接**：订阅 `state:changed`，只对"影响 DOM 渲染"的敏感 key（columns/processedData/editingCell 等）创建新引用触发框架重渲染——滚动等高频变化不触发
3. **框架渲染器注入**：编辑态 input、筛选行控件用框架原生实现，通过 `editorHost` / `filterRenderers` 注入核心

## 数据流转示例：点击表头排序

```
用户点击表头
  → MouseHandler 命中测试 → emit "header:click"
  → SortPlugin 监听 → dispatch SET_SORT
  → StateStore 重算 processedData → emit "state:changed" (changedKeys: ["sortKey","sortDir","processedData"])
  → RenderEngine 收到通知 → 重绘
  → 适配层 subscribe 回调（processedData 是敏感 key）→ 触发 React/Vue 重渲染（筛选行等 DOM 部分）
  → SortPlugin emit "sort:change" → 适配层转发给 onSortChange 回调
```
