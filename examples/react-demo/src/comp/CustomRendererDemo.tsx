// CustomRendererDemo.tsx - 自定义渲染器（链接 + 图片）+ 业务受控双列 checkbox

import { BaseCellRenderer, CanvasTable, Column, RenderContext } from "canvas-table-react";
import { useCallback, useState } from "react";

// ============================================================
// 数据类型
// ============================================================

interface Row {
  id: number;
  name: string;
  url: string; // 链接列
  image: string; // 图片列
  desc: string;
  isActive: boolean; // 业务场景 1：启用
  isVip: boolean; // 业务场景 2：VIP
}

// ============================================================
// 自定义渲染器 1：链接渲染器（蓝色下划线文字）
// ============================================================

class LinkRenderer<T extends Record<string, any>> extends BaseCellRenderer<T> {
  render(context: RenderContext<T>) {
    const { ctx, value, rect, theme } = context;
    const { x, y, width, height } = rect;

    // 基础背景 + 底边线
    this.drawBase(ctx, context);

    const text = String(value ?? "");
    if (!text) return;

    // 链接样式：蓝色 + 下划线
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

// ============================================================
// 自定义渲染器 2：图片渲染器（canvas 绘制图片 + 占位）
// ============================================================

class ImageRenderer<T extends Record<string, any>> extends BaseCellRenderer<T> {
  private cache = new Map<string, HTMLImageElement>();

  render(context: RenderContext<T>) {
    const { ctx, value, rect, theme } = context;
    const { x, y, width, height } = rect;

    // 基础背景 + 底边线
    this.drawBase(ctx, context);

    const url = String(value ?? "");
    if (!url) return;

    // 图片尺寸：正方形，居中，占单元格高度 80%
    const size = Math.min(height - 8, 28);
    const imgX = x + (width - size) / 2;
    const imgY = y + (height - size) / 2;

    // 从缓存取图片，未加载则画占位框
    let img = this.cache.get(url);
    if (!img) {
      img = new Image();
      img.src = url;
      this.cache.set(url, img);
    }

    if (img.complete && img.naturalWidth > 0) {
      // 图片已加载：圆形裁剪绘制
      ctx.save();
      ctx.beginPath();
      ctx.arc(imgX + size / 2, imgY + size / 2, size / 2, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(img, imgX, imgY, size, size);
      ctx.restore();
    } else {
      // 未加载：画占位圆 + 图标
      ctx.fillStyle = "#e6f7ff";
      ctx.beginPath();
      ctx.arc(imgX + size / 2, imgY + size / 2, size / 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = theme.primaryColor;
      ctx.lineWidth = 1;
      ctx.stroke();

      // 占位图标（简单的人形/图片符号）
      ctx.fillStyle = theme.primaryColor;
      ctx.beginPath();
      ctx.arc(imgX + size / 2, imgY + size / 2 - 4, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(imgX + size / 2, imgY + size / 2 + 8, 7, Math.PI, 0);
      ctx.fill();
    }
  }

  getTooltip({ value }: RenderContext<T>): string | null {
    return String(value ?? "");
  }
}

// ============================================================
// Demo 组件
// ============================================================

const initialData: Row[] = [
  {
    id: 1,
    name: "React",
    url: "https://react.dev",
    image: "https://react.dev/favicon-32x32.png",
    desc: "React 官方文档",
    isActive: true,
    isVip: false,
  },
  {
    id: 2,
    name: "Vue",
    url: "https://vuejs.org",
    image: "https://vuejs.org/logo.svg",
    desc: "Vue 官方文档",
    isActive: false,
    isVip: true,
  },
  {
    id: 3,
    name: "TypeScript",
    url: "https://www.typescriptlang.org",
    image: "https://www.typescriptlang.org/favicon-32x32.png",
    desc: "TS 官方文档",
    isActive: true,
    isVip: true,
  },
  {
    id: 4,
    name: "MDN",
    url: "https://developer.mozilla.org",
    image: "https://developer.mozilla.org/favicon-48x48.c970d9570e3a.png",
    desc: "Web 开发文档",
    isActive: false,
    isVip: false,
  },
  {
    id: 5,
    name: "GitHub",
    url: "https://github.com",
    image: "https://github.githubassets.com/favicons/favicon.svg",
    desc: "代码托管平台",
    isActive: true,
    isVip: false,
  },
];

export function CustomRendererDemo() {
  const [rows, setRows] = useState<Row[]>(initialData);

  const columns: Column<Row>[] = [
    { key: "id", title: "ID", width: 60, align: "center" },
    { key: "name", title: "名称", width: 120 },
    { key: "image", title: "图标", width: 80, align: "center", renderer: "image" },
    { key: "url", title: "链接", width: 200, renderer: "link" },
    { key: "desc", title: "描述", width: 140 },
    {
      key: "isActive",
      title: "启用",
      width: 70,
      align: "center",
      renderer: "checkbox",
      rendererParams: { checkedKey: "isActive" },
    },
    {
      key: "isVip",
      title: "VIP",
      width: 70,
      align: "center",
      renderer: "checkbox",
      rendererParams: { checkedKey: "isVip" },
    },
  ];

  const handleRowClick = useCallback((row: Row, col: Column<Row>) => {
    if (col.key === "url") {
      window.open(row.url, "_blank");
    }
  }, []);

  const handleCheckboxToggle = useCallback(
    ({ row, checkedKey, checked }: { row: Row; checkedKey: string; checked: boolean }) => {
      setRows((prev) => prev.map((r) => (r.id === row.id ? { ...r, [checkedKey]: !checked } : r)));
    },
    []
  );

  return (
    <div>
      <h3 style={{ padding: "6px 0", margin: 0 }}>🎨 自定义渲染器 + 业务受控 checkbox</h3>
      <p style={{ color: "#666", fontSize: 13, margin: "4px 0 8px" }}>
        通过 <code>renderers</code> prop 注册自定义渲染器（链接 / 图片），列上用 <code>renderer</code> 引用； 两列
        checkbox 通过 <code>rendererParams.checkedKey</code> 绑定行数据字段，点击由 <code>onCheckboxToggle</code>{" "}
        回调交给使用方自行更新数据
      </p>

      <CanvasTable<Row>
        columns={columns}
        data={rows}
        rowKey="id"
        height={260}
        renderers={{ link: new LinkRenderer<Row>(), image: new ImageRenderer<Row>() }}
        onRowClick={handleRowClick}
        onCheckboxToggle={handleCheckboxToggle}
      />

      <div style={{ marginTop: 8, fontSize: 12, color: "#999" }}>
        提示：链接列点击会打开对应网址；图片列加载网络图标（未加载时显示占位圆）；勾选态完全由行数据驱动（isActive /
        isVip 字段），两列互不影响
      </div>
    </div>
  );
}

export default CustomRendererDemo;
