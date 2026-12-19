import { describe, expect, it } from "vitest";

import { defaultContent, linkSchema, siteContentSchema } from "@/lib/site-content";

describe("site content rules", () => {
  it("accepts the starting content", () => {
    expect(siteContentSchema.safeParse(defaultContent).success).toBe(true);
  });

  it("allows only web and email links, or no link", () => {
    expect(linkSchema.safeParse("https://github.com/me").success).toBe(true);
    expect(linkSchema.safeParse("mailto:me@example.com").success).toBe(true);
    expect(linkSchema.safeParse("").success).toBe(true);
    expect(linkSchema.safeParse("javascript:alert(1)").success).toBe(false);
    expect(linkSchema.safeParse("github.com/me").success).toBe(false);
  });

  it("rejects content without a name", () => {
    expect(siteContentSchema.safeParse({ ...defaultContent, name: "  " }).success).toBe(false);
  });
});
