import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { AppConfig } from "../config";

// Stage 2 (3.1.4): search must open before the IndexedDB save finishes,
// and every splash tip must exist in both languages.
describe("instant start", () => {
  it("worker hands data to the UI before saving it to IndexedDB", () => {
    const worker = readFileSync("src/workers/init-db.worker.ts", "utf8");
    const readyAt = worker.indexOf("type: 'data-ready'");
    const saveAt = worker.indexOf("DictionaryDB.saveWords");
    expect(readyAt).toBeGreaterThan(-1);
    expect(saveAt).toBeGreaterThan(readyAt);
    // A failed background save is reported separately, never as a
    // blocking boot error after the UI already opened.
    expect(worker).toContain("persist-error");
  });

  it("splash delivers on data-ready and only flags ready after complete", () => {
    const splash = readFileSync("src/views/Welcome/SplashView.tsx", "utf8");
    expect(splash).toContain("type === 'data-ready'");
    const completeAt = splash.indexOf("type === 'complete'");
    const flagAt = splash.indexOf("snabbaLexin_dataReady', 'true'");
    expect(completeAt).toBeGreaterThan(-1);
    expect(flagAt).toBeGreaterThan(completeAt);
    // No artificial splash delay and no re-read of just-saved data.
    expect(splash).not.toContain("setTimeout(() => onComplete");
  });

  it("every loading tip is Swedish and Arabic", () => {
    expect(AppConfig.LOADING_TIPS.length).toBeGreaterThan(0);
    for (const tip of AppConfig.LOADING_TIPS) {
      expect(tip.sv).toMatch(/[A-Za-zÅÄÖåäö]/);
      expect(tip.ar).toMatch(/[؀-ۿ]/);
    }
  });
});
