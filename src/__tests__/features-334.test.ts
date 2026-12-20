import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { reminderActionTypes, REMINDER_ACTION_TYPE_ID, REMINDER_STUDY_ACTION_ID, REMINDER_STUDY_EVENT } from '../services/reminder.service';
import { wordCardLines } from '../DetailsView';

describe('3.3.4 features', () => {
    beforeEach(() => localStorage.clear());
    it('home/family and time/numbers lists have twelve dictionary words', () => {
        const home = SITUATIONS.find(s => s.id === 'home-family');
        const time = SITUATIONS.find(s => s.id === 'time-numbers');
        expect(home!.words.length).toBe(12);
        expect(home!.words).toContain('familj');
        expect(time!.words.length).toBe(12);
        expect(time!.words).toContain('datum');
        expect(SITUATIONS.length).toBe(19);
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain("dag: 'يوم'");
        expect(lists).toContain("tid: 'وقت'");
    });
    it('word shares as image card beside text', () => {
        expect(wordCardLines('hus', 'بيت', 'Substantiv.', 'Huset är stort.', 'البيت كبير.'))
            .toEqual(['hus', 'بيت', 'Substantiv.', 'Huset är stort.', 'البيت كبير.', 'SnabbaLexin · قاموس سويدي عربي']);
        const details = fs.readFileSync('src/DetailsView.tsx', 'utf8');
        expect(details).toContain('share-word-image');
        expect(details).toContain('buildWordCardImage');
        expect(details).toContain('canShare');
        expect(details).toContain('شارك الكلمة بصورة بطاقة');
    });
    it('voice alternative long-press speaks before choosing', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('startAltPress');
        expect(home).toContain('onPointerDown');
        expect(home).toContain('altPressSpokeRef');
        expect(home).toContain('اضغط مطوّلاً لسماعه');
    });
    it('reminder shows study action opening oldest review', () => {
        expect(reminderActionTypes()).toEqual([{ id: REMINDER_ACTION_TYPE_ID, actions: [{ id: REMINDER_STUDY_ACTION_ID, title: 'Studera · ادرس' }] }]);
        expect(REMINDER_STUDY_EVENT).toBe('snabba-study-oldest');
        const svc = fs.readFileSync('src/services/reminder.service.ts', 'utf8');
        expect(svc).toContain('registerActionTypes');
        expect(svc).toContain('actionTypeId: REMINDER_ACTION_TYPE_ID');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('REMINDER_STUDY_EVENT');
        expect(home).toContain("setActiveTab('study')");
    });
});
