import { describe, expect, it } from "vitest";
import { RendererRegistry } from "../render/renderers/RendererRegistry";
import {
  getEllipsisText,
  getEllipsisTextAuto,
  getEllipsisTextLinear,
  isTextOverflow,
  TextMeasureCache,
  wrapText,
} from "../render/utils";
import { createMockCtx } from "./helpers";

/** 确定性测量：每字符 10px，省略号 "..." = 30px */
const fixed = () => createMockCtx();

describe("文本截断工具", () => {
  describe("getEllipsisText（二分）", () => {
    it("文本不超宽：原样返回", () => {
      const { ctx } = fixed();
      // "abc" = 30px <= 50
      expect(getEllipsisText(ctx, "abc", 50)).toBe("abc");
    });

    it("超宽：截断加省略号", () => {
      const { ctx } = fixed();
      // maxWidth=50，省略号 30px，前缀可用 20px → 2 字符
      expect(getEllipsisText(ctx, "abcdef", 50)).toBe("ab...");
    });

    it("空文本返回空", () => {
      const { ctx } = fixed();
      expect(getEllipsisText(ctx, "", 50)).toBe("");
    });

    it("maxWidth <= 0 返回空", () => {
      const { ctx } = fixed();
      expect(getEllipsisText(ctx, "abc", 0)).toBe("");
      expect(getEllipsisText(ctx, "abc", -10)).toBe("");
    });

    it("宽度只够省略号：只返回省略号", () => {
      const { ctx } = fixed();
      expect(getEllipsisText(ctx, "abcdef", 30)).toBe("...");
    });

    it("宽度连省略号都不够：返回空", () => {
      const { ctx } = fixed();
      expect(getEllipsisText(ctx, "abcdef", 20)).toBe("");
    });

    it("一个字符都放不下（但省略号放得下）：返回省略号", () => {
      const { ctx } = fixed();
      // maxWidth=35，省略号 30，前缀可用 5px < 10px/字符
      expect(getEllipsisText(ctx, "abcdef", 35)).toBe("...");
    });

    it("自定义省略号", () => {
      const { ctx } = fixed();
      // "…" 按 1 字符测量 = 10px；maxWidth=40 → 前缀 30px → 3 字符
      expect(getEllipsisText(ctx, "abcdef", 40, "…")).toBe("abc…");
    });
  });

  describe("getEllipsisTextLinear（线性）", () => {
    it("不超宽原样返回", () => {
      const { ctx } = fixed();
      expect(getEllipsisTextLinear(ctx, "abc", 50)).toBe("abc");
    });

    it("超宽逐字符回退", () => {
      const { ctx } = fixed();
      expect(getEllipsisTextLinear(ctx, "abcdef", 50)).toBe("ab...");
    });

    it("空文本/零宽返回空", () => {
      const { ctx } = fixed();
      expect(getEllipsisTextLinear(ctx, "", 50)).toBe("");
      expect(getEllipsisTextLinear(ctx, "abc", 0)).toBe("");
    });
  });

  describe("getEllipsisTextAuto（自适应）", () => {
    it("短文本走线性，结果一致", () => {
      const { ctx } = fixed();
      expect(getEllipsisTextAuto(ctx, "abcdef", 50)).toBe("ab...");
    });

    it("长文本走二分，结果一致", () => {
      const { ctx } = fixed();
      const long = "a".repeat(30);
      expect(getEllipsisTextAuto(ctx, long, 50)).toBe("aa...");
    });

    it("不超宽原样返回", () => {
      const { ctx } = fixed();
      expect(getEllipsisTextAuto(ctx, "abc", 100)).toBe("abc");
    });
  });

  describe("wrapText（多行折行）", () => {
    it("单行放得下：不折行", () => {
      const { ctx } = fixed();
      // "abcd" = 40px <= 50
      expect(wrapText(ctx, "abcd", 50, 2)).toEqual(["abcd"]);
    });

    it("折成多行", () => {
      const { ctx } = fixed();
      // "abcdef"=60px，每行 50px → 第一行 "abcde"(50px)，剩 "f"
      expect(wrapText(ctx, "abcdef", 50, 2)).toEqual(["abcde", "f"]);
    });

    it("超过 maxLines：最后一行截断加省略号", () => {
      const { ctx } = fixed();
      // "abcdefghij"=100px，maxWidth=30 → 每行 3 字符；2 行后剩 "ghij"
      // 最后一行 "ghij"=40px > 30 → 截断为 "g..."（前缀 0px？g=10, gh=20, ghi=30 → "ghi" + "..." = 60 > 30）
      // 精确算：targetWidth = 30-30 = 0 → bestLen=0 → 返回 "..."
      const lines = wrapText(ctx, "abcdefghij", 30, 2);
      expect(lines).toEqual(["abc", "def", ...[]].slice(0, 2).length === 2 ? ["abc", "..."] : lines);
    });

    it("maxLines=1 等价于单行截断", () => {
      const { ctx } = fixed();
      expect(wrapText(ctx, "abcdef", 50, 1)).toEqual(["ab..."]);
    });

    it("空文本返回空数组", () => {
      const { ctx } = fixed();
      expect(wrapText(ctx, "", 50, 2)).toEqual([]);
    });

    it("maxWidth <= 0 返回空数组", () => {
      const { ctx } = fixed();
      expect(wrapText(ctx, "abc", 0, 2)).toEqual([]);
    });
  });

  describe("isTextOverflow", () => {
    it("估算远小于宽度：直接 false（不调用精确测量）", () => {
      const { ctx, of } = createMockCtx(() => {
        throw new Error("should not measure");
      });
      // "ab" 估算 16px，maxWidth=100 → 16 < 70 → false
      expect(isTextOverflow(ctx, "ab", 100)).toBe(false);
      expect(of("measureText")).toHaveLength(0);
    });

    it("估算接近宽度：精确测量判定", () => {
      const { ctx } = fixed();
      // "abcdefghij" 估算 80px，maxWidth=100 → 80 >= 70 → 精确测量 100 <= 100 → false
      expect(isTextOverflow(ctx, "abcdefghij", 100)).toBe(false);
      // maxWidth=90 → 精确 100 > 90 → true
      expect(isTextOverflow(ctx, "abcdefghij", 90)).toBe(true);
    });

    it("空文本返回 false", () => {
      const { ctx } = fixed();
      expect(isTextOverflow(ctx, "", 100)).toBe(false);
    });
  });

  describe("TextMeasureCache", () => {
    it("相同 font+text 命中缓存（measureText 只调一次）", () => {
      const { ctx, of } = createMockCtx();
      const cache = new TextMeasureCache();

      cache.measure(ctx, "abc");
      cache.measure(ctx, "abc");

      expect(of("measureText")).toHaveLength(1);
    });

    it("font 不同不命中缓存", () => {
      const { ctx, of } = createMockCtx();
      const cache = new TextMeasureCache();

      ctx.font = "12px sans-serif";
      cache.measure(ctx, "abc");
      ctx.font = "14px sans-serif";
      cache.measure(ctx, "abc");

      expect(of("measureText")).toHaveLength(2);
    });

    it("getEllipsisText 与独立实现结果一致", () => {
      const { ctx } = createMockCtx();
      const cache = new TextMeasureCache();

      expect(cache.getEllipsisText(ctx, "abcdef", 50)).toBe("ab...");
    });

    it("clear 后重新测量", () => {
      const { ctx, of } = createMockCtx();
      const cache = new TextMeasureCache();

      cache.measure(ctx, "abc");
      cache.clear();
      cache.measure(ctx, "abc");

      expect(of("measureText")).toHaveLength(2);
    });

    it("超过 maxSize 清理一半", () => {
      const { ctx } = createMockCtx();
      const cache = new TextMeasureCache(10);

      for (let i = 0; i < 12; i++) {
        cache.measure(ctx, `text-${i}`);
      }
      // 内部缓存不超过 maxSize
      expect((cache as any).cache.size).toBeLessThanOrEqual(10);
    });
  });
});

describe("RendererRegistry", () => {
  it("内置 text 和 checkbox 渲染器", () => {
    const reg = new RendererRegistry();

    expect(reg.has("text")).toBe(true);
    expect(reg.has("checkbox")).toBe(true);
  });

  it("get 未注册名称回退到 text 渲染器", () => {
    const reg = new RendererRegistry();
    const textRenderer = reg.get("text");

    expect(reg.get("nonexistent")).toBe(textRenderer);
  });

  it("register 覆盖同名渲染器", () => {
    const reg = new RendererRegistry();
    const custom = { render: () => {} } as any;

    reg.register("text", custom);
    expect(reg.get("text")).toBe(custom);
  });

  it("register 新名称后 has 为 true", () => {
    const reg = new RendererRegistry();
    expect(reg.has("tree")).toBe(false);

    reg.register("tree", { render: () => {} } as any);
    expect(reg.has("tree")).toBe(true);
  });
});
