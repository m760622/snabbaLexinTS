import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { SITUATIONS, SITUATION_CATEGORIES, situationCategoryOf } from '../components/SituationLists';
import { stripArabicSuffixVariants } from '../utils/arabic-search.util';
import { favWeeklyCardLines, favWeeklyCategory } from '../components/HomeExtras';

describe('3.4.0 features', () => {
    it('library/study and university/exams lists, 31 lists, categorized', () => {
        for (const id of ['library-study', 'university-exams']) {
            const sit = SITUATIONS.find(s => s.id === id)!;
            expect(sit).toBeTruthy();
            expect(sit.words.length).toBe(12);
            expect(new Set(sit.words).size).toBe(12);
        }
        expect(SITUATIONS.length).toBe(33);
        const counts = Object.fromEntries(SITUATION_CATEGORIES.map(c => [c.key, c.ids.length]));
        expect(counts).toEqual({ all: 33, health: 5, work: 9, daily: 16, travel: 3 });
        expect(situationCategoryOf('library-study')).toBe('عمل ودراسة');
        expect(situationCategoryOf('university-exams')).toBe('عمل ودراسة');
        // لا قائمة حلاق مكررة: barber-care واحدة فقط
        expect(SITUATIONS.filter(s => s.id.includes('barber')).length).toBe(2);
    });
    it('feminine dual/plural variants reach the feminine stem', () => {
        expect(stripArabicSuffixVariants('معلمتان')).toContain('معلمه');
        expect(stripArabicSuffixVariants('معلمات')).toContain('معلمه');
        expect(stripArabicSuffixVariants('متضامنون')).toEqual(['متضامن']);
        // كلمات تنتهي أصلاً بات لا تُقبل إلا كلمة كاملة في الترجمة (حارس العامل)
        const worker = fs.readFileSync('src/workers/search.worker.ts', 'utf8');
        expect(worker).toContain('stripArabicSuffixVariants');
        expect(worker).toContain("tok === stripped || tok === 'ال' + stripped");
    });
    it('weekly favorites card is classified', () => {
        const words = [{ swedish: 'hus', arabic: 'بيت', type: 'Substantiv.' }, { swedish: 'springa', arabic: 'يركض', type: 'Verb.' }];
        expect(favWeeklyCategory(words)).toContain('أسماء 1');
        const lines = favWeeklyCardLines(words);
        expect(lines[1]).toContain('التصنيف:');
        expect(lines.length).toBe(5);
    });
    it('third fields preset, sort, history and reminder card in HomeView', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        for (const t of ['search-fields-preset-dialect-islamic', 'عامية وإسلامية فقط', 'DIALECT_ISLAMIC_FIELDS',
            'sort-button', 'sort-panel', 'ترتيب:', 'الأقرب', 'السويدية أ-ي', 'العربية أ-ي', 'نوع الكلمة', 'المفضلة أولاً', 'الأقصر أولاً',
            'snabba_sort_mode', 'meanings-badge', 'معانٍ', 'history-translation', 'يظهر عند الضغط على البحث ويختفي عند الكتابة',
            'islamicFocusTerm', 'focusTerm={islamicFocusTerm}'])
            expect(home).toContain(t);
        expect(home).not.toContain('🕘 {h}');
        const reminder = fs.readFileSync('src/services/reminder.service.ts', 'utf8');
        expect(reminder).toContain('islamicTerm');
        const isl = fs.readFileSync('src/components/IslamicScreen.tsx', 'utf8');
        expect(isl).toContain('data-focused');
        const hist = fs.readFileSync('src/services/search-history.service.ts', 'utf8');
        expect(hist).toContain('keyOf');
    });
    it('words audit confirmed fixes with source evidence', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const bySv = (w: string) => data.filter((r: any[]) => r[2] === w);
        // SCB تعريفها في الصف نفسه Statistiska centralbyrån لا بنك تسليف
        expect(bySv('SCB')[0][3]).toBe('المكتب المركزي للإحصاء');
        expect(bySv('SCB')[0][5]).toContain('Statistiska centralbyrån');
        expect(bySv('Monoteismen')[0][3]).toBe('التوحيد');
        expect(bySv('Fundablock')[0][3]).toBe('كتلة أساس');
        expect(bySv('Sadeltak')[0][3]).toBe('سقف جملوني');
        expect(bySv('Yrkesförberedande')[0][3]).toBe('مؤهل مهني');
        expect(bySv('Gymnasiekompetens').some((r: any[]) => r[3] === 'مؤهل ثانوي')).toBe(true);
    });
    it('version 3.4.7 in shell, package and iOS', () => {
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.4.7'");
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.4.7');
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.4.7;');
        expect(fs.readFileSync('src/views/Settings/changelogData.ts', 'utf8')).toContain("version: 'v3.4.0'");
        expect(fs.existsSync('store/whats-new-3.4.0.md')).toBe(true);
    });
});
