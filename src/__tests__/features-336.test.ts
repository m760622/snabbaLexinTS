import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { reminderActionTypes, snoozeUntil, REMINDER_SNOOZE_15M_ACTION_ID, REMINDER_SNOOZE_TOMORROW_ACTION_ID } from '../services/reminder.service';

describe('3.3.6 features', () => {
    beforeEach(() => localStorage.clear());
    it('winter clothes/body and daily transport lists have twelve dictionary words', () => {
        const winter = SITUATIONS.find(s => s.id === 'winter-clothes-body');
        const transport = SITUATIONS.find(s => s.id === 'daily-transport');
        expect(winter!.words.length).toBe(12);
        expect(winter!.words).toContain('halsduk');
        expect(transport!.words.length).toBe(12);
        expect(transport!.words).toContain('spårvagn');
        expect(SITUATIONS.length).toBe(23);
    });
    it('daily word shares as image card and speaks Arabic after Swedish', () => {
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('data-testid="daily-word-share-image"');
        expect(extras).toContain('buildWordCardImage(word.swedish, word.arabic, word.type)');
        expect(extras.indexOf("TTSManager.speak(word.swedish, 'sv')")).toBeLessThan(extras.indexOf("TTSManager.speak(word.arabic, 'ar')"));
    });
    it('reminder snoozes 15 minutes, one hour, or tomorrow', () => {
        const from = new Date('2026-12-20T09:00:00');
        expect(snoozeUntil(from, '15m').getTime() - from.getTime()).toBe(15 * 60 * 1000);
        expect(snoozeUntil(from, '1h').getTime() - from.getTime()).toBe(60 * 60 * 1000);
        expect(snoozeUntil(from, 'tomorrow').getTime() - from.getTime()).toBe(24 * 60 * 60 * 1000);
        const actions = reminderActionTypes()[0].actions;
        expect(actions).toContainEqual({ id: REMINDER_SNOOZE_15M_ACTION_ID, title: 'Påminn om 15 minuter · ذكّرني بعد 15 دقيقة' });
        expect(actions).toContainEqual({ id: REMINDER_SNOOZE_TOMORROW_ACTION_ID, title: 'Påminn imorgon · ذكّرني غداً' });
    });
    it('heard chip shows its translation beside alternatives', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('data-testid="voice-heard-translation"');
        expect(home).toContain('voiceAltTranslation(voiceHeard)');
    });
    it('quality gate measures contrast of every dock button', () => {
        const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
        expect(gate).toContain('dockContrasts');
        expect(gate).toContain('dock contrast below 4.5');
    });
});
