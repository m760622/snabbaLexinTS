import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { dailyReminderEnabled } from '../services/reminder.service';

describe('3.2.7 features', () => {
    beforeEach(() => localStorage.clear());
    it('travel, housing and emergency lists have twelve words each', () => {
        for (const id of ['travel', 'housing', 'emergency']) {
            const sit = SITUATIONS.find(s => s.id === id);
            expect(sit, id).toBeTruthy();
            expect(sit!.words.length).toBe(12);
        }
        expect(SITUATIONS.find(s => s.id === 'emergency')!.words).toContain('ambulans');
    });
    it('arabic voice search toggle wired beside swedish', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('voice-lang-${');
        expect(home).toContain("? 'sv' : 'ar'");
        expect(home).toContain("'ar-SA'");
        expect(home).toContain('snabba_voice_lang');
    });
    it('daily reminder is off by default and opt-in only', () => {
        expect(dailyReminderEnabled()).toBe(false);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('daily-reminder');
        expect(settings).toContain('مطفأ افتراضياً');
        const svc = fs.readFileSync('src/services/reminder.service.ts', 'utf8');
        expect(svc).toContain('requestPermissions');
        expect(svc).toContain('dueCount()');
    });
});
