import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";

// 3.2.5 (لقطة Kandidat، 19 ديسمبر 2026): قاعدة
// `#react-root, #react-root * { padding: 0 }` بخصوصية معرّف غلبت
// حشوة .smart-inner وكل مكوّن، فالتصق نص بطاقات النتائج بحوافها
// وقُصّت الترجمة العربية وسطر التعريف. هذا الحارس يمنع عودتها.
describe("result card padding guard", () => {
  const style = readFileSync("assets/css/style.css", "utf8");
  const design = readFileSync("assets/css/design-system.css", "utf8");

  it("app-root reset does not zero component padding", () => {
    const m = style.match(/#react-root,\s*#react-root \*\s*\{([^}]*)\}/);
    expect(m).toBeTruthy();
    expect(m![1]).not.toMatch(/padding\s*:/);
    expect(m![1]).toMatch(/box-sizing\s*:\s*border-box/);
  });

  it("smart-inner carries explicit inline padding in the design layer", () => {
    const m = design.match(/\.smart-inner\s*\{([^}]*)\}/);
    expect(m).toBeTruthy();
    expect(m![1]).toMatch(/padding\s*:\s*14px 16px/);
  });

  it("smart-card cannot exceed its column and is not a scroll container", () => {
    const m = design.match(/\.smart-card\s*\{([^}]*)\}/);
    expect(m).toBeTruthy();
    // overflow:hidden يجعل البطاقة حاوية تمرير تلتقط السحب اللمسي
    expect(m![1]).not.toMatch(/overflow\s*:\s*hidden/);
    expect(m![1]).toMatch(/max-width\s*:\s*100%/);
  });
});
