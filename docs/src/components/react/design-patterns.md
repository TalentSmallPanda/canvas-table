# React 设计模式教学

CanvasTable 底层架构中使用的 8 种 GoF 设计模式互动教学案例。

## 设计模式教学

<demo react="../../../../examples/react-demo/src/comp/DesignPatternsDemo.tsx" title="设计模式互动教学" description="实时追踪 Canvas 表格引擎底层的 8 种设计模式调用轨迹" />

## 说明

该案例独立实现了一个迷你 Canvas 表格引擎，演示了以下设计模式：

- **观察者模式**：EventBus 发布/订阅
- **命令模式**：Action & Reducer Dispatcher
- **策略模式**：CellRenderer 渲染策略
- **注册表模式**：RendererRegistry 集中管理
- **组合模式**：树形表头解析
- **享元模式**：TextWidthCache 文本测宽缓存
- **外观模式**：组件包装底层复杂调用
- **中介者模式**：TableCore 协调子模块
