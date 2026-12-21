import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { reminderOpenExtra, parseReminderOpenWord, REMINDER_OPEN_EVENT } from '../services/reminder.service';
import { buildWordShareText } from '../DetailsView';
import { voiceAltTranslation } from '../HomeView';

describe('3.3.3 features', () => {
    beforeEach(() => localStorage.clear());
    it('weather/seasons and airport/train lists have twelve dictionary words', () => {
        const weather = SITUATIONS.find(s => s.id === 'weather-seasons');
        const airport = SITUATIONS.find(s => s.id === 'airport-train');
        expect(weather!.words.length).toBe(12);
        expect(weather!.words).toContain('väder');
        expect(weather!.words).toContain('vinter');
        expect(airport!.words.length).toBe(12);
        expect(airport!.words).toContain('flygplats');
        expect(airport!.words).toContain('tåg');
        expect(SITUATIONS.length).toBe(29);
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain("vår: 'الربيع'");
        expect(lists).toContain("pass: 'جواز سفر'");
        expect(lists).toContain("avgång: 'انطلاق'");
    });
    it('reminder tap carries and parses the oldest word', () => {
        expect(reminderOpenExtra({ swedish: 'hus', key: 'fav:1' })).toEqual({ openWord: 'hus', openWordKey: 'fav:1' });
        expect(reminderOpenExtra(null)).toEqual({});
        expect(parseReminderOpenWord({ openWord: ' hus ' })).toBe('hus');
        expect(parseReminderOpenWord(null)).toBe('');
        expect(parseReminderOpenWord('hus')).toBe('');
        const svc = fs.readFileSync('src/services/reminder.service.ts', 'utf8');
        expect(svc).toContain('localNotificationActionPerformed');
        expect(svc).toContain('extra: reminderOpenExtra');
        expect(svc).toContain('notif.onclick');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('REMINDER_OPEN_EVENT');
        expect(REMINDER_OPEN_EVENT).toBe('snabba-open-word');
        expect(home).toContain('initReminderOpenListener');
    });
    it('one word shares as text with its translation', () => {
        const text = buildWordShareText('hus', 'بيت', 'Substantiv.', 'Huset är stort.', 'البيت كبير.');
        expect(text).toContain('hus · بيت');
        expect(text).toContain('Huset är stort. · البيت كبير.');
        expect(text.endsWith('SnabbaLexin')).toBe(true);
        expect(buildWordShareText('hus', 'بيت')).toBe('hus · بيت\nSnabbaLexin');
        const details = fs.readFileSync('src/DetailsView.tsx', 'utf8');
        expect(details).toContain('share-word');
        expect(details).toContain('شارك الكلمة كنص');
    });
    it('voice alternatives show Arabic translation from the dictionary', () => {
        (window as any).dictionaryData = [
            ['1', 'Substantiv.', 'hus', 'بيت'],
            ['2', 'Substantiv.', 'husbil', 'بيت متنقل'],
        ];
        expect(voiceAltTranslation('hus')).toBe('بيت');
        expect(voiceAltTranslation('husbil')).toBe('بيت متنقل');
        expect(voiceAltTranslation('بيت')).toBe('hus');
        expect(voiceAltTranslation('okänt')).toBe('');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('voiceAltTranslation(alt)');
    });
});
