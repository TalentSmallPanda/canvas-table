# Vue 自定义渲染器

CanvasTable 支持通过 `renderers` prop 注册自定义单元格渲染器，实现链接、图片、进度条等任意绘制需求。

## 自定义渲染器

<demo vue="../../../../examples/vue-demo/src/comp/CustomRendererDemo.vue" title="自定义渲染器" description="链接渲染器 + 图片渲染器，通过 renderers prop 注册" />

## 注册方式

通过 `renderers` prop 传入（key-value 形式，渲染器名 → 渲染器实例），列上用 `renderer: 名字` 引用：

```vue
<script setup lang="ts">
import { CanvasTable, BaseCellRenderer } from "canvas-table-vue";
import type { RenderContext } from "canvas-table-vue";

// 自定义渲染器类（继承 BaseCellRenderer 复用背景绘制，或直接实现 CellRenderer 接口）
class LinkRenderer<T> extends BaseCellRenderer<T> {
  render(context: RenderContext<T>) {
    const { ctx, value, rect, theme } = context;
    const { x, y, width, height } = rect;

    this.drawBase(ctx, context); // 背景 + 底边线

    // 绘制链接样式
    ctx.fillStyle = theme.primaryColor;
    ctx.font = theme.cellFont;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(String(value ?? ""), x + theme.cellPaddingH, y + height / 2);
  }
}

const columns = [{ key: "url", title: "链接", width: 260, renderer: "link" }];
</script>

<template>
  <CanvasTable
    :columns="columns"
    :data="data"
    row-key="id"
    :renderers="{ link: new LinkRenderer() }"  <!-- 渲染器名 → 渲染器实例 -->
  />
</template>
```

## 渲染器接口

自定义渲染器需实现 `CellRenderer` 接口（或继承 `BaseCellRenderer` 复用背景/底边线绘制）：

| 方法 | 必填 | 说明 |
|------|------|------|
| `render(context)` | ✅ | 绘制单元格内容，`context` 含 `ctx` / `value` / `rect` / `theme` / `row` / `column` 等 |
| `hitTest?(context, x, y)` | 可选 | 点击命中测试，返回 `true` 表示命中（如只在图标区域响应） |
| `getTooltip?(context)` | 可选 | 返回 tooltip 文本，`null` 表示不显示 |
| `getEditValue?(context)` | 可选 | 编辑态的初始值 |

### RenderContext 关键字段

| 字段 | 类型 | 说明 |
|------|------|------|
| `ctx` | `CanvasRenderingContext2D` | Canvas 2D 上下文 |
| `value` | `any` | 单元格原始值（`row[column.key]`） |
| `rect` | `{ x, y, width, height }` | 单元格屏幕矩形 |
| `theme` | `TableTheme` | 当前主题 |
| `row` | `T` | 当前行数据 |
| `column` | `Column<T>` | 当前列配置 |
| `rowIndex` / `colIndex` | `number` | 行列索引 |
| `isHovered` / `isSelected` / `isChecked` | `boolean` | 悬停 / 行选中 / 勾选态 |

## 示例：链接渲染器

```ts
class LinkRenderer<T> extends BaseCellRenderer<T> {
  render(context: RenderContext<T>) {
    const { ctx, value, rect, theme } = context;
    const { x, y, width, height } = rect;

    this.drawBase(ctx, context);

    const text = String(value ?? "");
    if (!text) return;

    ctx.fillStyle = theme.primaryColor;
    ctx.font = theme.cellFont;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const padding = theme.cellPaddingH;
    const textX = x + padding;
    const textY = y + height / 2;

    // 截断长链接
    const maxTextW = width - padding * 2;
    const displayText = text.length * 7 > maxTextW ? text.slice(0, Math.floor(maxTextW / 7) - 1) + "…" : text;

    ctx.fillText(displayText, textX, textY);

    // 下划线
    const textWidth = ctx.measureText(displayText).width;
    ctx.strokeStyle = theme.primaryColor;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(textX, textY + 7);
    ctx.lineTo(textX + textWidth, textY + 7);
    ctx.stroke();
  }

  getTooltip({ value }: RenderContext<T>): string | null {
    return String(value ?? "");
  }
}
```

## 示例：图片渲染器

```ts
class ImageRenderer<T> extends BaseCellRenderer<T> {
  private cache = new Map<string, HTMLImageElement>();

  render(context: RenderContext<T>) {
    const { ctx, value, rect, theme } = context;
    const { x, y, width, height } = rect;

    this.drawBase(ctx, context);

    const url = String(value ?? "");
    if (!url) return;

    const size = Math.min(height - 8, 28);
    const imgX = x + (width - size) / 2;
    const imgY = y + (height - size) / 2;

    let img = this.cache.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      this.cache.set(url, img);
    }

    if (img.complete && img.naturalWidth > 0) {
      // 已加载：圆形裁剪绘制
      ctx.save();
      ctx.beginPath();
      ctx.arc(imgX + size / 2, imgY + size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, imgX, imgY, size, size);
      ctx.restore();
    } else {
      // 未加载：占位圆
      ctx.fillStyle = "#e6f7ff";
      ctx.beginPath();
      ctx.arc(imgX + size / 2, imgY + size / 2, size / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.primaryColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }
}
```

## 说明

- 渲染器是**纯绘制**逻辑，不涉及状态变更，通过 `renderers` prop 声明式注册即可
- 列上 `renderer: 名字` 与内置渲染器（`text` / `checkbox` / `tree`）用法一致
- 需要响应点击时，配合 `@row-click` 或实现 `hitTest` 判断命中区域
- React 适配层用法一致，`renderers` prop 传渲染器实例即可
