import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import {
  normalizeArabicWorker,
  buildSearchIndex,
  mergeLexinSearchIndex,
  calculateScore,
  secondaryArabicScore,
  arabicSuggestions,
  swedishSuggestions,
  swedishFold,
  arabicRootKey,
} from "../workers/search.worker";
import { arabicPhoneticKey, sameArabicRootRows, arabicRootLettersOf } from "../utils/arabic-search.util";

// Arabic search over the extended meaning (field 4) and Lexin extra
// translations, at a weight below every headword/short-Arabic match.
const rows = [
  ["Lexin013011", "Substantiv.", "Inspiration", "إلهام", "وحي | استلهام"],
  ["Lexin000001", "Substantiv.", "Familj", "أسرة", "عائلة"],
  ["Lexin000002", "Substantiv.", "Bil", "سيارة", "مركبة"],
];

describe("arabic secondary search", () => {
  it("finds استلهام in the extended meaning of Inspiration", () => {
    const index = buildSearchIndex(rows as any[][]);
    const q = normalizeArabicWorker("استلهام");
    expect(secondaryArabicScore(q, index[0])).toBe(90); // exact segment
    expect(secondaryArabicScore(q, index[1])).toBe(0);
  });

  it("keeps إلهام a primary match far above any secondary hit", () => {
    const index = buildSearchIndex(rows as any[][]);
    const q = normalizeArabicWorker("إلهام");
    const primary = calculateScore(q, index[0]);
    expect(primary).toBeGreaterThan(900);
    // Secondary hits are scaled to 0.5-9 in searchWithStats.
    expect(secondaryArabicScore(q, index[0]) / 10).toBeLessThan(primary);
  });

  it("indexes Lexin tr + senses.tr from the compact search index", () => {
    const index = buildSearchIndex(rows as any[][]);
    const merged = mergeLexinSearchIndex(index, rows as any[][], {
      Lexin000001: "أقارب | أقرباء",
    });
    expect(merged).toBe(1);
    expect(secondaryArabicScore(normalizeArabicWorker("أقارب"), index[1])).toBe(85);
  });

  it("does not flood: 1-char and non-Arabic queries never match secondarily", () => {
    const index = buildSearchIndex(rows as any[][]);
    expect(secondaryArabicScore("ا", index[0])).toBe(0);
    expect(secondaryArabicScore("inspiration", index[0])).toBe(0);
    // Contains-matching needs 3+ characters (حي sits inside وحي).
    expect(secondaryArabicScore(normalizeArabicWorker("حي"), index[0])).toBe(0);
    // ...but a 2-char segment prefix still matches at boundary weight.
    expect(secondaryArabicScore(normalizeArabicWorker("وح"), index[0])).toBe(70);
  });

  it("suggests close Arabic words when a typo finds nothing (هل تقصد؟)", () => {
    const index = buildSearchIndex(rows as any[][]);
    const s = arabicSuggestions("استلهان", rows as any[][], index);
    expect(s).toContain("استلهام");
    expect(arabicSuggestions("hus", rows as any[][], index)).toEqual([]);
  });


  it("suggests Swedish words on typo with no results (Menade du?)", () => {
    const s = swedishSuggestions("inspiraiton", rows as any[][]);
    expect(s).toContain("Inspiration");
    expect(swedishSuggestions("استلهان", rows as any[][])).toEqual([]);
    expect(swedishSuggestions("inspiration", rows as any[][])).toEqual([]);
  });

  it("arabic root key connects derivatives without false roots", () => {
    for (const w of ["استلهام", "مستلهم", "إلهام", "ملهم", "استلهم"])
      expect(arabicRootKey(w)).toBe("لهم");
    expect(arabicRootKey("كاتب")).toBe("كتب");
    expect(arabicRootKey("سيارة")).toBe("سير");
    expect(arabicRootKey("في")).toBe("");
    expect(arabicRootKey("hus")).toBe("");
    const index = buildSearchIndex(rows as any[][]);
    expect((" " + index[0].roots + " ").includes(" لهم ")).toBe(true);
    expect((" " + index[1].roots + " ").includes(" لهم ")).toBe(false);
  });

  it("Husbil is بيت متنقل per SAOL/SO, not سيارات الرحلات", () => {
    const data = JSON.parse(readFileSync("public/data/data.json", "utf8"));
    const husbil = data.find((r: any[]) => r[2] === "Husbil");
    expect(husbil[3]).toBe("بيت متنقل");
    expect(husbil[4]).toContain("للمبيت");
  });

  it("data files carry استلهام and a compact lexin-search index", () => {
    const data = JSON.parse(readFileSync("public/data/data.json", "utf8"));
    const inspiration = data.find((r: any[]) => r[2] === "Inspiration");
    expect(inspiration[4]).toContain("استلهام");
    const raw = readFileSync("public/data/lexin-search.json", "utf8");
    expect(raw.length).toBeLessThan(2_000_000); // compact, not the 8.6 MB sidecar
    const lexinSearch = JSON.parse(raw);
    expect(Object.keys(lexinSearch).length).toBeGreaterThan(10_000);
    const familj = data.find((r: any[]) => r[2].toLowerCase() === "familj");
    expect(lexinSearch[familj[0]]).toContain("أقارب"); // senses.tr included
  });

  it("suggests by Arabic sound on hamza/near-letter errors (3.2.3)", () => {
    expect(arabicPhoneticKey("اصتلهام")).toBe(arabicPhoneticKey("استلهام"));
    expect(arabicPhoneticKey("قط")).toBe(arabicPhoneticKey("كت"));
    const index = buildSearchIndex(rows as any[][]);
    expect(arabicSuggestions("اصتلهام", rows as any[][], index)).toContain("استلهام");
  });

  it("same-root rows for the word page, deduped and capped (3.2.3)", () => {
    const data = [...rows,
      ["x1", "Verb.", "Inspirera", "يُلهم", ""],
      ["x2", "Substantiv.", "Inspiration", "إلهام", ""],
      ["x3", "Substantiv.", "Katt", "قطة", ""]];
    const out = sameArabicRootRows(rows[0] as any[], data as any[][]);
    expect(out.map(r => r[2])).toEqual(["Inspirera"]);
    expect(sameArabicRootRows(rows[2] as any[], data as any[][])).toEqual([]);
  });

  it("version files agree: package, shell, iOS (initiative 3.2.3)", () => {
    const pkg = JSON.parse(readFileSync("package.json", "utf8")).version;
    const shell = readFileSync("src/version.ts", "utf8").match(/SHELL_VERSION = '([^']+)'/)?.[1];
    const pbx = [...readFileSync("ios/App/App.xcodeproj/project.pbxproj", "utf8").matchAll(/MARKETING_VERSION = ([^;]+);/g)].map(m => m[1]);
    expect(shell).toBe(pkg);
    expect(pbx.length).toBeGreaterThan(0);
    expect(new Set(pbx)).toEqual(new Set([pkg]));
  });

  it("root letters title + Swedish å/ä/ö fold suggestions (3.2.4)", () => {
    expect(arabicRootLettersOf(rows[0] as any[])).toBe("ل-ه-م");
    expect(arabicRootLettersOf(rows[2] as any[])).toBe("س-ي-ر");
    expect(swedishFold("förstå")).toBe("forsta");
    expect(swedishFold("lära")).toBe("lara");
    const svRows = [...rows,
      ["y1", "Verb.", "förstå", "يفهم", ""],
      ["y2", "Verb.", "förstöra", "يدمر", ""],
      ["y3", "Verb.", "lära", "يتعلم", ""]];
    expect(swedishSuggestions("forsta", svRows as any[][])[0]).toBe("förstå");
    expect(swedishSuggestions("lara", svRows as any[][])[0]).toBe("lära");
    // مبادرة: المكرر يُطوى لحرف واحد لا يُحذف
    expect(arabicPhoneticKey("الله")).toContain("ل");
  });
});
