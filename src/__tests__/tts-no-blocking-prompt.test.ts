import { describe, it, expect, vi, beforeEach } from "vitest";
import { TTSManager } from "../services/tts.service";

describe("TTS never blocks the app", () => {
  beforeEach(() => { document.body.innerHTML = ""; localStorage.clear(); (TTSManager as any).audioUnlocked = false; (TTSManager as any).isInitialized = true; });
  it("first speak unlocks silently, shows no overlay, persists unlock", async () => {
    const speak = vi.fn(); const cancel = vi.fn();
    (window as any).speechSynthesis = { speak, cancel, getVoices: () => [{ name: "Alva", lang: "sv-SE", localService: true }], onvoiceschanged: null };
    (globalThis as any).SpeechSynthesisUtterance = class { lang=""; pitch=1; rate=1; voice=null; onstart=null; onend=null; onerror=null; onboundary=null; constructor(public text:string){} };
    const p = TTSManager.speak("hus", "sv");
    expect(document.getElementById("iosAudioPrompt")).toBeNull();
    expect(document.body.textContent).not.toContain("تفعيل الصوت");
    expect(localStorage.getItem("ttsAudioUnlocked")).toBe("true");
    await new Promise(r => setTimeout(r, 400));
    expect(speak).toHaveBeenCalled();
    void p;
  });
});
