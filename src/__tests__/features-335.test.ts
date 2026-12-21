import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS, situationCardLines } from '../components/SituationLists';
import { reminderActionTypes, snoozeUntil, REMINDER_SNOOZE_ACTION_ID, REMINDER_SNOOZE_EVENT } from '../services/reminder.service';

describe('3.3.5 features', () => {
    beforeEach(() => localStorage.clear());
    it('body/health and food/drink lists have twelve dictionary words', () => {
        const body = SITUATIONS.find(s => s.id === 'body-health');
        const food = SITUATIONS.find(s => s.id === 'food-drink');
        expect(body!.words.length).toBe(12);
        expect(body!.words).toContain('hjärta');
        expect(food!.words.length).toBe(12);
        expect(food!.words).toContain('vatten');
        expect(SITUATIONS.length).toBe(33);
    });
    it('situation list shares as a full image card', () => {
        const sit = SITUATIONS.find(s => s.id === 'food-drink')!;
        const lines = situationCardLines(sit, new Map([['mat', 'طعام']]));
        expect(lines.length).toBe(15);
        expect(lines[0]).toContain('Mat och dryck');
        expect(lines[1]).toContain('التصنيف:');
        expect(lines[2]).toBe('mat · طعام');
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain('situation-share-image-');
        expect(lists).toContain('buildSituationCardImage');
        expect(lists).toContain('شارك القائمة بصورة بطاقة');
    });
    it('daily word speaks when opened from its card', () => {
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('data-testid="daily-word"');
        expect(extras).toContain("TTSManager.speak(word.swedish, 'sv')");
    });
    it('reminder snoozes one hour from its notification action', () => {
        const from = new Date('2026-12-20T09:00:00');
        expect(snoozeUntil(from).getTime() - from.getTime()).toBe(60 * 60 * 1000);
        expect(reminderActionTypes()[0].actions).toContainEqual({ id: REMINDER_SNOOZE_ACTION_ID, title: 'Påminn om 1 timme · ذكّرني بعد ساعة' });
        expect(REMINDER_SNOOZE_EVENT).toBe('snabba-snooze-reminder');
        const svc = fs.readFileSync('src/services/reminder.service.ts', 'utf8');
        expect(svc).toContain('scheduleSnoozeReminder');
        expect(svc).toContain('SNOOZE_NOTIF_ID');
    });
    it("design fixes from Mohammed screenshot: RTL greeting, compact card, labelled dock", () => {
        const home = fs.readFileSync("src/HomeView.tsx", "utf8");
        expect(home).toContain("voice-lang-row");
        expect(home).toContain("dock-label");
        expect(home).toContain("smart-word-col");
        const css = fs.readFileSync("assets/css/design-system.css", "utf8");
        expect(css).toContain(".home-greeting h1");
        expect(css).toContain("border-left: none !important");
    });
});

describe("3.3.5 design fixes round 2 (Mohammed screenshots 11:16)", () => {
  it("add dock button dark on cream, study/lesson Arabic first, history RTL", () => {
    const css = fs.readFileSync("assets/css/design-system.css", "utf8");
    expect(css).toContain(".app-dock-item[data-tab=\"add\"] { color: #0b3d2e !important; }");
    expect(css).toContain(".smart-card .smart-translation");
    const extras = fs.readFileSync("src/components/HomeExtras.tsx", "utf8");
    expect(extras).toContain("🎓 ادرس"); expect(extras).not.toContain("STUDERA");
    expect(extras).toContain("📚 أكمل درسك"); expect(extras).not.toContain("FORTSÄTT");
    const home = fs.readFileSync("src/HomeView.tsx", "utf8");
    expect(home).toContain("آخر عمليات البحث");
    expect(home).toContain("placeholder=\"ابحث بالعربية أو السويدية\"");
    expect(home).toContain("اقرأ الأولى:"); expect(home).toContain("مفعّلة"); expect(home).toContain("مطفأة");
    expect(home).toContain('🔊 <span dir="rtl">اقرأ الأولى:');
    expect(home).toContain("0 4px 15px 4px");
  });
});
