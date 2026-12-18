// render/utils.ts

/**
 * 文本截断工具函数
 *
 * 在 Canvas 中没有 CSS 的 text-overflow: ellipsis，
 * 需要手动测量文字宽度并截断。
 *
 * 提供两种实现：
 *   1. getEllipsisText       — 二分查找，适合通用场景
 *   2. getEllipsisTextLinear — 逐字符回退，适合极短文本
 */

/**
 * 二分查找截断（推荐）
 *
 * 时间复杂度 O(log n)，每次调用约 4~7 次 measureText
 * 适合列数多、频繁重绘的场景
 *
 * @param ctx       Canvas 2D 上下文（必须已设置好 font）
 * @param text      原始文本
 * @param maxWidth  可用最大宽度（像素）
 * @param ellipsis  省略符号，默认 '...'
 * @returns         截断后的文本（可能带省略号）
 *
 * @example
 * ctx.font = '14px sans-serif';
 * const display = getEllipsisText(ctx, '这是一段很长的文本', 80);
 * // → '这是一段...'
 */
export function getEllipsisText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  ellipsis: string = "..."
): string {
  // 边界：空文本
  if (!text) return "";

  // 边界：可用宽度 <= 0
  if (maxWidth <= 0) return "";

  // 快速路径：文本完整显示不超宽
  const fullWidth = ctx.measureText(text).width;
  if (fullWidth <= maxWidth) return text;

  // 省略号本身的宽度
  const ellipsisWidth = ctx.measureText(ellipsis).width;

  // 边界：连省略号都放不下
  if (maxWidth <= ellipsisWidth) {
    // 尝试只显示省略号
    if (ellipsisWidth <= maxWidth) return ellipsis;
    // 连省略号都放不下，返回空
    return "";
  }

  // 二分查找：找到最长的前缀子串，使得 子串宽度 + 省略号宽度 <= maxWidth
  const targetWidth = maxWidth - ellipsisWidth;
  let lo = 0;
  let hi = text.length;
  let bestLen = 0;

  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const subWidth = ctx.measureText(text.substring(0, mid)).width;

    if (subWidth <= targetWidth) {
      bestLen = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }

  // 边界：一个字符都放不下
  if (bestLen === 0) return ellipsis;

  return text.substring(0, bestLen) + ellipsis;
}

/**
 * 逐字符回退截断
 *
 * 时间复杂度 O(n)，但对于短文本（< 20 字符）可能比二分更快
 * 因为 measureText 有固定开销，短文本的线性扫描反而更少调用
 *
 * @param ctx       Canvas 2D 上下文
 * @param text      原始文本
 * @param maxWidth  可用最大宽度
 * @param ellipsis  省略符号
 */
export function getEllipsisTextLinear(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  ellipsis: string = "..."
): string {
  if (!text || maxWidth <= 0) return "";

  const fullWidth = ctx.measureText(text).width;
  if (fullWidth <= maxWidth) return text;

  const ellipsisWidth = ctx.measureText(ellipsis).width;
  if (maxWidth <= ellipsisWidth) return ellipsis;

  let len = text.length;
  while (len > 0) {
    const subWidth = ctx.measureText(text.substring(0, len)).width;
    if (subWidth + ellipsisWidth <= maxWidth) {
      return text.substring(0, len) + ellipsis;
    }
    len--;
  }

  return ellipsis;
}

/**
 * 自适应截断（根据文本长度自动选择算法）
 *
 * 短文本用线性，长文本用二分
 */
export function getEllipsisTextAuto(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  ellipsis: string = "..."
): string {
  if (!text || maxWidth <= 0) return "";

  // 快速路径
  const fullWidth = ctx.measureText(text).width;
  if (fullWidth <= maxWidth) return text;

  // 短文本（< 20 字符）：线性扫描更快
  if (text.length < 20) {
    return getEllipsisTextLinear(ctx, text, maxWidth, ellipsis);
  }

  // 长文本：二分查找
  return getEllipsisText(ctx, text, maxWidth, ellipsis);
}

/**
 * 多行文本截断
 *
 * 将文本按指定宽度折行，超过 maxLines 行后截断并加省略号
 * 返回每行的文本数组
 *
 * @param ctx        Canvas 2D 上下文
 * @param text       原始文本
 * @param maxWidth   每行最大宽度
 * @param maxLines   最大行数
 * @param ellipsis   省略符号
 * @returns          每行文本的数组
 *
 * @example
 * const lines = wrapText(ctx, '这是一段很长很长的文本...', 100, 2);
 * // → ['这是一段很长', '很长的文本...']
 * lines.forEach((line, i) => {
 *   ctx.fillText(line, x, y + i * lineHeight);
 * });
 */
export function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number = 2,
  ellipsis: string = "..."
): string[] {
  if (!text || maxWidth <= 0 || maxLines <= 0) return [];

  const lines: string[] = [];
  let remaining = text;

  for (let lineIdx = 0; lineIdx < maxLines; lineIdx++) {
    if (!remaining) break;

    const isLastLine = lineIdx === maxLines - 1;

    if (ctx.measureText(remaining).width <= maxWidth) {
      // 剩余文本可以完整放在当前行
      lines.push(remaining);
      remaining = "";
      break;
    }

    if (isLastLine) {
      // 最后一行：截断加省略号
      lines.push(getEllipsisText(ctx, remaining, maxWidth, ellipsis));
      break;
    }

    // 非最后一行：找到能放下的最长前缀
    let breakIdx = remaining.length;
    let lo = 1;
    let hi = remaining.length;

    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      if (ctx.measureText(remaining.substring(0, mid)).width <= maxWidth) {
        breakIdx = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    lines.push(remaining.substring(0, breakIdx));
    remaining = remaining.substring(breakIdx);
  }

  return lines;
}

/**
 * 测量文本是否溢出
 *
 * 比完整截断更轻量，只回答"是否需要截断"
 * 适合用于判断是否显示 tooltip
 *
 * @param ctx       Canvas 2D 上下文
 * @param text      文本
 * @param maxWidth  可用宽度
 * @returns         是否溢出
 */
export function isTextOverflow(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): boolean {
  if (!text || maxWidth <= 0) return false;

  // 快速预判：按平均字宽估算
  // 中文约 14px/字，英文约 7px/字，取中间值 10
  // 如果估算值远小于 maxWidth，直接返回 false
  const estimatedWidth = text.length * 8;
  if (estimatedWidth < maxWidth * 0.7) return false;

  // 精确测量
  return ctx.measureText(text).width > maxWidth;
}

/**
 * 缓存版 measureText
 *
 * Canvas 的 measureText 是同步阻塞的，频繁调用开销不小
 * 用 LRU 缓存减少重复测量
 *
 * 注意：缓存 key 包含 font，所以更换 font 后不会命中旧缓存
 */
export class TextMeasureCache {
  private cache = new Map<string, number>();
  private maxSize: number;

  constructor(maxSize: number = 2000) {
    this.maxSize = maxSize;
  }

  measure(ctx: CanvasRenderingContext2D, text: string): number {
    const font = ctx.font; // font 是缓存 key 的一部分
    const key = `${font}||${text}`;

    if (this.cache.has(key)) {
      return this.cache.get(key)!;
    }

    const width = ctx.measureText(text).width;

    // 简易 LRU：超过上限时清一半
    if (this.cache.size >= this.maxSize) {
      const entries = Array.from(this.cache.keys());
      const removeCount = Math.floor(this.maxSize / 2);
      for (let i = 0; i < removeCount; i++) {
        this.cache.delete(entries[i]);
      }
    }

    this.cache.set(key, width);
    return width;
  }

  /**
   * 带缓存的截断
   */
  getEllipsisText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number, ellipsis: string = "..."): string {
    if (!text || maxWidth <= 0) return "";

    const fullWidth = this.measure(ctx, text);
    if (fullWidth <= maxWidth) return text;

    const ellipsisWidth = this.measure(ctx, ellipsis);
    if (maxWidth <= ellipsisWidth) return ellipsis;

    const targetWidth = maxWidth - ellipsisWidth;
    let lo = 0;
    let hi = text.length;
    let bestLen = 0;

    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const subWidth = this.measure(ctx, text.substring(0, mid));

      if (subWidth <= targetWidth) {
        bestLen = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }

    if (bestLen === 0) return ellipsis;
    return text.substring(0, bestLen) + ellipsis;
  }

  clear() {
    this.cache.clear();
  }
}
