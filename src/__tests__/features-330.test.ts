import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { dailyReminderEnabled, parseReminderDays, reminderDays, setReminderDays, nextReminderAt } from '../services/reminder.service';

describe('3.3.0 features', () => {
    beforeEach(() => localStorage.clear());
    it('reminder days default to all days, save choice, never empty', () => {
        expect(dailyReminderEnabled()).toBe(false);
        expect(reminderDays()).toEqual([0, 1, 2, 3, 4, 5, 6]);
        expect(parseReminderDays('garbage')).toEqual([0, 1, 2, 3, 4, 5, 6]);
        expect(parseReminderDays('[]')).toEqual([0, 1, 2, 3, 4, 5, 6]);
        expect(setReminderDays([5, 1, 1, 9])).toEqual([1, 5]);
        expect(reminderDays()).toEqual([1, 5]);
        expect(setReminderDays([])).toEqual([0, 1, 2, 3, 4, 5, 6]);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('reminder-days');
        expect(settings).toContain('reminder-day-');
        expect(settings).toContain('مطفأ افتراضياً');
    });
    it('next reminder lands on a chosen day only', () => {
        const friday = new Date(2026, 11, 18, 20, 0); // Friday 18 Dec 2026 evening
        const next = nextReminderAt('09:00', [1], friday); // Mondays only
        expect(next.getDay()).toBe(1);
        expect(next.getHours()).toBe(9);
        expect(next.getTime()).toBeGreaterThan(friday.getTime());
        const sameDay = nextReminderAt('09:00', [5], new Date(2026, 11, 18, 8, 0));
        expect(sameDay.getDay()).toBe(5);
        expect(sameDay.getDate()).toBe(18);
    });
    it('barber/tailor and restaurant/cafe lists have twelve dictionary words', () => {
        const barber = SITUATIONS.find(s => s.id === 'barber-tailor');
        const food = SITUATIONS.find(s => s.id === 'restaurant-cafe');
        expect(barber!.words.length).toBe(12);
        expect(barber!.words).toContain('frisör');
        expect(barber!.words).toContain('skräddare');
        expect(food!.words.length).toBe(12);
        expect(food!.words).toContain('restaurang');
        expect(food!.words).toContain('café');
        expect(SITUATIONS.length).toBe(13);
    });
    it('voice re-listens on no result with a cap and reads first in search language only', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('MAX_VOICE_RETRIES');
        expect(home).toContain('voiceRetryRef');
        expect(home).toContain("voiceLangRef.current");
        expect(home).toContain("lang === 'ar-SA'");
    });
});
