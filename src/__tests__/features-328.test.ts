import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { parseReminderTime, formatReminderTime, reminderTime, setReminderTime, dailyReminderEnabled } from '../services/reminder.service';
import { detectVoiceLang } from '../utils/voiceLang';

describe('3.2.8 features', () => {
    beforeEach(() => localStorage.clear());
    it('reminder time defaults to 09:00, saves chosen time, rejects garbage', () => {
        expect(reminderTime()).toBe('09:00');
        expect(setReminderTime('18:30')).toBe('18:30');
        expect(reminderTime()).toBe('18:30');
        expect(setReminderTime('99:99')).toBe('09:00');
        expect(parseReminderTime(null)).toEqual({ hour: 9, minute: 0 });
        expect(formatReminderTime(7, 5)).toBe('07:05');
        expect(dailyReminderEnabled()).toBe(false);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('reminder-time');
        expect(settings).toContain('مطفأ افتراضياً');
    });
    it('bank and post list has twelve dictionary words', () => {
        const sit = SITUATIONS.find(s => s.id === 'bank-post');
        expect(sit).toBeTruthy();
        expect(sit!.words.length).toBe(12);
        expect(sit!.words).toContain('bank');
        expect(sit!.words).toContain('frimärke');
        expect(SITUATIONS.length).toBe(33);
    });
    it('voice language follows last typed search', () => {
        expect(detectVoiceLang('استلهام')).toBe('ar-SA');
        expect(detectVoiceLang('inspiration')).toBe('sv-SE');
        expect(detectVoiceLang('översättning')).toBe('sv-SE');
        expect(detectVoiceLang('123')).toBeNull();
        expect(detectVoiceLang('')).toBeNull();
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('detectVoiceLang(searchTerm)');
        expect(home).not.toContain('voice-lang-row');
    });
});
