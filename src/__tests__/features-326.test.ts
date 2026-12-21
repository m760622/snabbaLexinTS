import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { conjugationRows } from '../utils/conjugation.util';
import { SITUATIONS } from '../components/SituationLists';

describe('3.2.6 features', () => {
    it('conjugation table labels noun forms and compounds honestly', () => {
        const rows = conjugationRows('Substantiv.', 'Kandidat', 'kandidat, presidentkandidat, kandidaten, kandidater');
        expect(rows.map(r => r.form)).toEqual(['kandidat', 'presidentkandidat', 'kandidaten', 'kandidater']);
        expect(rows[1].labelSv).toBe('Sammansättning');
        expect(rows[0].labelAr).toContain('مفرد');
    });
    it('conjugation table labels verb forms', () => {
        const rows = conjugationRows('Verb.', 'arbeta', 'arbeta, arbetar, arbetade, arbetat');
        expect(rows.map(r => r.labelSv)).toEqual(['Infinitiv / Imperativ', 'Presens', 'Preteritum', 'Supinum']);
        const bet = conjugationRows('Verb.', 'Betvingar', 'betvingar, betvingare, betvingade, betvingat, betvinga');
        expect(bet.map(r => r.labelAr)).toEqual(['المضارع', 'اسم فاعل', 'الماضي', 'اسم المفعول', 'المصدر / الأمر']);
    });
    it('situation lists: thirty-three situations, twelve dictionary words each', () => {
        expect(SITUATIONS.map(s => s.id)).toEqual(['doctor', 'school', 'work', 'municipality', 'travel', 'housing', 'emergency', 'bank-post', 'dentist-pharmacy', 'barber-tailor', 'restaurant-cafe', 'market-shop', 'mechanic-car', 'clothes-colors', 'garden-nature', 'weather-seasons', 'airport-train', 'home-family', 'time-numbers', 'body-health', 'food-drink', 'winter-clothes-body', 'daily-transport', 'garden-play-children', 'barber-care', 'office-meetings', 'sport-fitness', 'vet-animals', 'public-park-trips', 'library-study', 'university-exams', 'bank-tax', 'court-rights']);
        for (const s of SITUATIONS) expect(s.words.length).toBe(12);
    });
    it('review today card and voice search wired in source', () => {
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('review-today');
        expect(extras).toContain('dueCount');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('voice-search');
        expect(home).toContain('VoiceSearchManager.start(voiceLang)');
        expect(home).toContain('غير مدعوم');
        const details = fs.readFileSync('src/DetailsView.tsx', 'utf8');
        expect(details).toContain('example-sentence');
        expect(details).toContain('conjugation-table');
    });
});
