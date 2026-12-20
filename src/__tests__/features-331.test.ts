import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { reminderOnlyDueEnabled, setReminderOnlyDue, shouldRemind, WORKDAY_REMINDER_DAYS, WEEKEND_REMINDER_DAYS, setReminderDays, reminderDays } from '../services/reminder.service';

describe('3.3.1 features', () => {
    beforeEach(() => localStorage.clear());
    it('market/shop and mechanic/car lists have twelve dictionary words', () => {
        const market = SITUATIONS.find(s => s.id === 'market-shop');
        const mechanic = SITUATIONS.find(s => s.id === 'mechanic-car');
        expect(market!.words.length).toBe(12);
        expect(market!.words).toContain('marknad');
        expect(market!.words).toContain('butik');
        expect(mechanic!.words.length).toBe(12);
        expect(mechanic!.words).toContain('mekaniker');
        expect(mechanic!.words).toContain('bil');
        expect(SITUATIONS.length).toBe(19);
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain("affär: 'دكان'");
        expect(lists).toContain("däck: 'إطار'");
    });
    it('only-if-due reminder is off by default and silences zero', () => {
        expect(reminderOnlyDueEnabled()).toBe(false);
        expect(shouldRemind(0, false)).toBe(true);
        expect(shouldRemind(0, true)).toBe(false);
        expect(shouldRemind(3, true)).toBe(true);
        expect(setReminderOnlyDue(true)).toBe(true);
        expect(reminderOnlyDueEnabled()).toBe(true);
        expect(setReminderOnlyDue(false)).toBe(false);
        expect(reminderOnlyDueEnabled()).toBe(false);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('reminder-only-due');
        expect(settings).toContain('تنبيه فقط إن وُجد مستحق');
    });
    it('weekday shortcuts pick workdays or weekend in one tap', () => {
        expect(WORKDAY_REMINDER_DAYS).toEqual([1, 2, 3, 4, 5]);
        expect(WEEKEND_REMINDER_DAYS).toEqual([0, 6]);
        expect(setReminderDays(WORKDAY_REMINDER_DAYS)).toEqual([1, 2, 3, 4, 5]);
        expect(setReminderDays(WEEKEND_REMINDER_DAYS)).toEqual([0, 6]);
        expect(reminderDays()).toEqual([0, 6]);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('reminder-days-${p.id}');
        expect(settings).toContain('أيام العمل');
        expect(settings).toContain('نهاية الأسبوع');
    });
    it('voice search shows what it heard, correctable with one tap', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('voiceHeard');
        expect(home).toContain('voice-heard-correct');
        expect(home).toContain("getElementById('searchInput')");
        expect(home).toContain('سمعت');
    });
});
