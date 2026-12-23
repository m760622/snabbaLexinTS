import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { dailyReminderEnabled, eveningReminderEnabled, setEveningReminderEnabled, eveningReminderTime, setEveningReminderTime, reminderSlots, reminderTime } from '../services/reminder.service';

describe('3.2.9 features', () => {
    beforeEach(() => localStorage.clear());
    it('evening reminder is off by default, saves its own time, slots follow choice', () => {
        expect(dailyReminderEnabled()).toBe(false);
        expect(eveningReminderEnabled()).toBe(false);
        expect(eveningReminderTime()).toBe('19:00');
        expect(reminderSlots().map(s => s.slot)).toEqual(['morning']);
        expect(setEveningReminderEnabled(true)).toBe(true);
        expect(eveningReminderEnabled()).toBe(true);
        expect(setEveningReminderTime('20:15')).toBe('20:15');
        expect(eveningReminderTime()).toBe('20:15');
        expect(reminderTime()).toBe('09:00');
        expect(reminderSlots().map(s => `${s.slot} ${s.time}`)).toEqual(['morning 09:00', 'evening 20:15']);
        setEveningReminderEnabled(false);
        expect(reminderSlots().length).toBe(1);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('reminder-evening-time');
        expect(settings).toContain('evening-reminder');
        expect(settings).toContain('مطفأ افتراضياً');
    });
    it('dentist and pharmacy list has twelve dictionary words', () => {
        const sit = SITUATIONS.find(s => s.id === 'dentist-pharmacy');
        expect(sit).toBeTruthy();
        expect(sit!.words.length).toBe(12);
        expect(sit!.words).toContain('tandläkare');
        expect(sit!.words).toContain('apotek');
        expect(SITUATIONS.length).toBe(33);
    });
    it('voice search reads first result aloud with an off switch', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).not.toContain('voice-read-first');
        expect(home).toContain('pendingVoiceReadRef');
        expect(home).toContain('TTSManager.speak(first.swedish');
        expect(home).toContain('snabba_voice_read_first');
    });
});
