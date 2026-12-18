// render/renderers/CheckboxRenderer.ts

import { BaseCellRenderer } from "./BaseCellRenderer";
import { RenderContext } from "./CellRenderer";

export class CheckboxRenderer extends BaseCellRenderer {
  private checkboxSize = 16;

  render(context: RenderContext) {
    const { ctx, rect, isChecked, theme } = context;
    const { x, y, width, height } = rect;

    // 基础样式（背景 + 底边线）
    this.drawBase(ctx, context);

    // 复选框
    const size = this.checkboxSize;
    const cx = x + (width - size) / 2;
    const cy = y + (height - size) / 2;
    const radius = 3;

    // 圆角矩形
    ctx.beginPath();
    ctx.roundRect(cx, cy, size, size, radius);
    if (isChecked) {
      ctx.fillStyle = theme.primaryColor;
      ctx.fill();
      // 勾号
      ctx.strokeStyle = "#fff";
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(cx + 4, cy + size / 2);
      ctx.lineTo(cx + size / 2 - 1, cy + size - 4);
      ctx.lineTo(cx + size - 4, cy + 4);
      ctx.stroke();
    } else {
      ctx.strokeStyle = theme.borderColor;
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  // 只有点在复选框区域内才触发
  hitTest({ rect }: RenderContext, mouseX: number, mouseY: number): boolean {
    const { x, y, width, height } = rect;
    const size = this.checkboxSize;
    const cx = x + (width - size) / 2;
    const cy = y + (height - size) / 2;
    return mouseX >= cx && mouseX <= cx + size && mouseY >= cy && mouseY <= cy + size;
  }
}
