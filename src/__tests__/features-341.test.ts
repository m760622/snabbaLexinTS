import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { SITUATIONS, SITUATION_CATEGORIES, situationCategoryOf } from '../components/SituationLists';
import { stripArabicSuffixVariants, brokenPluralVariants } from '../utils/arabic-search.util';
import { resultsCardLines } from '../components/HomeExtras';
import { decomposeSwedishCompound } from '../workers/search.worker';

describe('3.4.1 features', () => {
    it('bank/tax and court/rights lists, 33 lists, categorized, words in dictionary', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const sv = new Set(data.map((r: any[]) => String(r[2]).toLowerCase()));
        for (const id of ['bank-tax', 'court-rights']) {
            const sit = SITUATIONS.find(s => s.id === id)!;
            expect(sit).toBeTruthy();
            expect(sit.words.length).toBe(12);
            expect(new Set(sit.words).size).toBe(12);
            for (const w of sit.words) expect(sv.has(w.toLowerCase()), w).toBe(true);
        }
        expect(SITUATIONS.length).toBe(33);
        expect(new Set(SITUATIONS.map(s => s.id)).size).toBe(33);
        const counts = Object.fromEntries(SITUATION_CATEGORIES.map(c => [c.key, c.ids.length]));
        expect(counts).toEqual({ all: 33, health: 5, work: 9, daily: 16, travel: 3 });
        expect(situationCategoryOf('bank-tax')).toBe('عمل ودراسة');
        expect(situationCategoryOf('court-rights')).toBe('عمل ودراسة');
    });
    it('masculine dual and broken plural variants reach the stem, whole-token guard kept', () => {
        expect(stripArabicSuffixVariants('معلمان')).toContain('معلم');
        expect(brokenPluralVariants('أطفال')).toContain('طفل');
        expect(brokenPluralVariants('مدارس')).toContain('مدرسه');
        expect(brokenPluralVariants('طلاب')).toContain('طالب');
        expect(brokenPluralVariants('كتب')).toContain('كتاب');
        expect(brokenPluralVariants('بيوت')).toContain('بيت');
        expect(brokenPluralVariants('رجال')).toContain('رجل');
        // أوقات لا تُكسر: صيغها لا تُقبل إلا كلمة كاملة في الترجمة (حارس العامل)
        const worker = fs.readFileSync('src/workers/search.worker.ts', 'utf8');
        expect(worker).toContain("tok === stripped || tok === 'ال' + stripped");
    });
    it('duplicates resolved: exact duplicates gone, different senses kept, happ/vitögat expression kept', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        expect(data.length).toBe(38195);
        const exact = new Set<string>(); let exactDup = 0;
        const svAr = new Map<string, number>();
        for (const r of data) {
            const k = r.slice(1).map(String).join('\u0001');
            if (exact.has(k)) exactDup++; exact.add(k);
            const k2 = String(r[2]).toLowerCase() + '\u0001' + r[3];
            svAr.set(k2, (svAr.get(k2) || 0) + 1);
        }
        expect(exactDup).toBe(0);
        // 609 كانت بنفس السويدية والعربية؛ حُذفت 3 مطابقة حرفياً وبقيت 606 معانٍ مختلفة
        expect([...svAr.values()].reduce((a, v) => a + v - 1, 0)).toBe(606);
        const happ = data.find((r: any[]) => r[2] === 'happ');
        const vit = data.find((r: any[]) => r[2] === 'vitögat');
        expect(happ[3]).toBe(''); expect(happ[10]).toContain('كيفما');
        expect(vit[3]).toBe(''); expect(vit[10]).toContain('الموت');
        const csv = fs.readFileSync('public/data/data.csv', 'utf8').trim().split('\n');
        expect(csv.length).toBe(38195);
    });
    it('favorites count badge and sorted results card in HomeView', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        for (const t of ['sort-favorites-count', 'results-share-image', 'resultsCardLines', 'شاركها بصورة'])
            expect(home).toContain(t);
        const lines = resultsCardLines('متض', 'الأقرب', [{ swedish: 'Stridig', arabic: 'متضارب' }, { swedish: 'Hel', arabic: 'كامل' }]);
        expect(lines[0]).toContain('متض'); expect(lines[0]).toContain('الأقرب');
        expect(lines.length).toBe(4);
    });
    it('app version in header from shell version, compound decomposition engine', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('app-version');
        expect(home).toContain('SHELL_VERSION');
        expect(home).toContain('compound-badge');
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const headwords = new Map<string, any[]>();
        for (const r of data) { const k = String(r[2] || '').trim().toLowerCase(); if (k && !k.includes(' ') && r[3] && !headwords.has(k)) headwords.set(k, r); }
        expect(decomposeSwedishCompound('Bolagsengagemang', headwords)!.map(r => r[2])).toEqual(['Bolag', 'Engagemang']);
        expect(decomposeSwedishCompound('sjukförsäkringskort', headwords)!.map(r => String(r[2]).toLowerCase())).toEqual(['sjukförsäkring', 'kort']);
        expect(decomposeSwedishCompound('sjukhus', headwords)).toBeNull();
        expect(decomposeSwedishCompound('arbetsrumsdörr', headwords)!.length).toBe(3);
    });
    it('version 3.4.8 in shell, package and iOS', () => {
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.4.8'");
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.4.8');
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.4.8;');
        expect(fs.readFileSync('src/views/Settings/changelogData.ts', 'utf8')).toContain("version: 'v3.4.1'");
        expect(fs.existsSync('store/whats-new-3.4.1.md')).toBe(true);
    });
});
