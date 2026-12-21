import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS, SITUATION_CATEGORIES, situationCategoryOf, situationCardLines } from '../components/SituationLists';
import { stripArabicSuffix } from '../utils/arabic-search.util';
import { calculateScore, ALL_SEARCH_FIELDS } from '../workers/search.worker';
import { getIslamicFavorites, toggleIslamicFavorite } from '../components/IslamicScreen';
import { islamicFavReminderEnabled, islamicFavReminderTime, setIslamicFavReminderTime, islamicFavPhraseForDay, islamicFavReminderBody, DEFAULT_ISLAMIC_FAV_REMINDER_TIME } from '../services/reminder.service';

describe('3.3.9 features', () => {
    beforeEach(() => localStorage.clear());
    it('vet/animals and public park/trips lists, 29 lists, categorized', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const words = new Set(data.map((r: any[]) => String(r[2]).trim().toLowerCase()));
        for (const id of ['vet-animals', 'public-park-trips']) {
            const sit = SITUATIONS.find(s => s.id === id)!;
            expect(sit.words.length).toBe(12);
            for (const w of sit.words) expect(words.has(w)).toBe(true);
        }
        expect(SITUATIONS.length).toBe(31);
        expect(new Set(SITUATIONS.map(s => s.id)).size).toBe(31);
        const counts = Object.fromEntries(SITUATION_CATEGORIES.map(c => [c.key, c.ids.length]));
        expect(counts).toEqual({ all: 31, health: 5, work: 7, daily: 16, travel: 3 });
        expect(situationCategoryOf('vet-animals')).toBe('صحة');
        expect(situationCategoryOf('public-park-trips')).toBe('يومي');
    });
    it('categorized situation card lines carry the category chip', () => {
        const sit = SITUATIONS.find(s => s.id === 'vet-animals')!;
        const lines = situationCardLines(sit, new Map(sit.words.map(w => [w, 'ترجمة'])));
        expect(lines.length).toBe(15);
        expect(lines[1]).toBe('التصنيف: صحة');
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain('التصنيف: ${situationCategoryOf');
    });
    it('islamic favorites stored and toggled in place for favorites tab', () => {
        expect(getIslamicFavorites()).toEqual([]);
        expect(toggleIslamicFavorite('صلاة الاستخارة')).toEqual(['صلاة الاستخارة']);
        expect(getIslamicFavorites()).toEqual(['صلاة الاستخارة']);
        expect(toggleIslamicFavorite('صلاة الاستخارة')).toEqual([]);
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        for (const t of ['favorites-islamic-card', 'favorites-islamic-badge', 'favorites-islamic-remove', 'عبارة إسلامية'])
            expect(home).toContain(t);
    });
    it('search field presets wired and restrict fields', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        for (const t of ['search-fields-preset-dictionary', 'search-fields-preset-phrases', 'قاموس فقط', 'عبارات فقط', 'DICTIONARY_ONLY_FIELDS', 'PHRASES_ONLY_FIELDS'])
            expect(home).toContain(t);
        const item: any = { s: 'husbil', a: 'بيت متنقل', x: '', lx: '', ps: '', ar: 'بيت', roots: '', ex: '', exa: '', def: '' };
        const phrasesOnly = { swedish: false, arabic: false, example: false, root: false, phrase: true, dialect: true, islamic: true };
        expect(calculateScore('husbil', item, phrasesOnly as any)).toBeLessThanOrEqual(0);
    });
    it('islamic favorite phrase reminder off by default with chosen time', () => {
        expect(islamicFavReminderEnabled()).toBe(false);
        expect(islamicFavReminderTime()).toBe(DEFAULT_ISLAMIC_FAV_REMINDER_TIME);
        expect(setIslamicFavReminderTime('07:45')).toBe('07:45');
        expect(islamicFavPhraseForDay(20444)).toBeNull();
        localStorage.setItem('snabba_islamic_favorites', JSON.stringify(['صلاة الاستخارة']));
        const phrase = islamicFavPhraseForDay(20444)!;
        expect(phrase.term).toBe('صلاة الاستخارة');
        expect(islamicFavReminderBody(phrase)).toContain('صلاة الاستخارة');
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('data-testid="islamic-fav-reminder"');
        expect(settings).toContain('data-testid="islamic-fav-reminder-time"');
    });
    it('arabic plural and possessive suffixes strip to the stem', () => {
        expect(stripArabicSuffix('متضامنون')).toBe('متضامن');
        expect(stripArabicSuffix('متضامنين')).toBe('متضامن');
        expect(stripArabicSuffix('كتابها')).toBe('كتاب');
        expect(stripArabicSuffix('كتابهم')).toBe('كتاب');
        expect(stripArabicSuffix('كاتبه')).toBe('كاتب');
        expect(stripArabicSuffix('كاتبهم')).toBe('كاتب');
        expect(stripArabicSuffix('كاتبها')).toBe('كاتب');
        expect(stripArabicSuffix('كاتبهما')).toBe('كاتب');
        expect(stripArabicSuffix('الكتابها')).toBe('كتاب');
        // كلمات تنتهي أصلاً بهذه الحروف لا تُكسر
        expect(stripArabicSuffix('وجه')).toBe('وجه');
        expect(stripArabicSuffix('الله')).toBe('الله');
        expect(stripArabicSuffix('كتاب')).toBe('كتاب');
        const worker = fs.readFileSync('src/workers/search.worker.ts', 'utf8');
        expect(worker).toContain('stripArabicSuffixVariants(normalizedQuery)');
        expect(worker).toContain('Math.min(450');
    });
    it('version 3.4.0 in shell, package and iOS', () => {
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.4.0'");
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.4.0');
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.4.0;');
        expect(fs.readFileSync('src/views/Settings/changelogData.ts', 'utf8')).toContain("version: 'v3.3.9'");
        expect(fs.existsSync('store/whats-new-3.3.9.md')).toBe(true);
    });
});
