import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS, buildSituationShareText } from '../components/SituationLists';
import { reminderBody } from '../services/reminder.service';
import { oldestDueCard, dueInfo } from '../services/srs.service';

describe('3.3.2 features', () => {
    beforeEach(() => localStorage.clear());
    it('clothes/colors and garden/nature lists have twelve dictionary words', () => {
        const clothes = SITUATIONS.find(s => s.id === 'clothes-colors');
        const garden = SITUATIONS.find(s => s.id === 'garden-nature');
        expect(clothes!.words.length).toBe(12);
        expect(clothes!.words).toContain('kläder');
        expect(clothes!.words).toContain('färg');
        expect(garden!.words.length).toBe(12);
        expect(garden!.words).toContain('trädgård');
        expect(garden!.words).toContain('natur');
        expect(SITUATIONS.length).toBe(15);
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain("berg: 'جبل'");
        expect(lists).toContain("sol: 'شَمس'");
    });
    it('situation list shares as text with translations', () => {
        const sit = SITUATIONS.find(s => s.id === 'clothes-colors')!;
        const tr = new Map(sit.words.map(w => [w, 'ترجمة-' + w]));
        const text = buildSituationShareText(sit, tr);
        expect(text.split('\n').length).toBe(14);
        expect(text).toContain('Kläder och färger · الملابس والألوان');
        expect(text).toContain('kläder · ترجمة-kläder');
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain('situation-share-');
        expect(lists).toContain('navigator');
        expect(lists).toContain('شارك القائمة كنص');
    });
    it('reminder names the oldest due word', () => {
        const body = reminderBody(3, { swedish: 'hus', arabic: 'بيت' });
        expect(body).toContain('3');
        expect(body).toContain('Äldsta: hus');
        expect(body).toContain('أقدم كلمة: hus (بيت)');
        expect(reminderBody(0, null)).toContain('لا كلمات مستحقة');
        expect(reminderBody(2, null)).not.toContain('Äldsta');
        localStorage.setItem('favorites', JSON.stringify([]));
        expect(oldestDueCard()).toBeNull();
        expect(dueInfo().count).toBe(0);
    });
    it('voice search offers alternatives as tappable chips', () => {
        const utils = fs.readFileSync('src/utils/utils.ts', 'utf8');
        expect(utils).toContain('maxAlternatives = 5');
        expect(utils).toContain('alternatives');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('voice-alternative');
        expect(home).toContain('voiceAlternatives');
        expect(home).toContain('هل قصدت؟');
    });
    it('dock sits near the screen edge, no big gap below (Mohammed screenshot)', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain("bottom: 'calc(6px + env(safe-area-inset-bottom, 0px) * 0.3)'");
        expect(home).not.toContain("bottom: 'calc(20px + env(safe-area-inset-bottom");
        const ipad = fs.readFileSync('assets/css/ipad.css', 'utf8');
        expect(ipad).toContain('--dock-height: calc(87px + env(safe-area-inset-bottom, 0px) * 0.3)');
        expect(ipad).toContain('.app-dock-wrap { bottom: calc(8px + env(safe-area-inset-bottom, 0px) * 0.3) !important; }');
    });
});
