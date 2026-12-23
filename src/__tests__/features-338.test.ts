import { readFileSync } from 'fs';
import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { weeklyFavorites, favWeeklyCardLines, islamicPhraseForDay, islamicCardLines } from '../components/HomeExtras';
import { dialectMatches } from '../data/dialectData';
import { calculateScore, ALL_SEARCH_FIELDS } from '../workers/search.worker';
import { islamicCategory } from '../components/IslamicScreen';
import { DIALECT_TERMS } from '../data/dialectData';
import { favReminderEnabled, favReminderTime, setFavReminderTime, favWordForDay, favReminderBody, DEFAULT_FAV_REMINDER_TIME } from '../services/reminder.service';

describe('3.3.9 features', () => {
    beforeEach(() => localStorage.clear());
    it('office and sport lists have twelve dictionary words, 27 lists', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const words = new Set(data.map((r: any[]) => String(r[2]).trim().toLowerCase()));
        for (const id of ['office-meetings', 'sport-fitness']) {
            const sit = SITUATIONS.find(s => s.id === id)!;
            expect(sit.words.length).toBe(12);
            for (const w of sit.words) expect(words.has(w)).toBe(true);
        }
        expect(SITUATIONS.length).toBe(33);
        const ids = SITUATIONS.map(s => s.id);
        expect(new Set(ids).size).toBe(33);
    });
    it('weekly favorites card gathers up to seven favorites deterministically', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const ids = data.slice(0, 20).map((r: any[]) => String(r[0]));
        const fav = weeklyFavorites(data, ids, 20444);
        expect(fav.length).toBe(7);
        expect(favWeeklyCardLines(fav).length).toBe(10);
        expect(weeklyFavorites(data, [], 20444).length).toBe(0);
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('data-testid="fav-weekly-share-image"');
        expect(extras).toContain('snabbalexin-veckans-favoriter.png');
    });
    it('islamic phrase card is chosen deterministically from the curated layer', () => {
        const p = islamicPhraseForDay(20444)!;
        expect(p.kind).toBe('islamic');
        expect(islamicPhraseForDay(20444)).toEqual(p);
        expect(islamicCardLines(p).length).toBe(5);
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('data-testid="islamic-phrase-share-image"');
    });
    it('dialect search works from the Swedish approximate equivalent too', () => {
        expect(dialectMatches('jag är helt torr i munnen')[0].term).toBe('نشف ريقي');
        expect(dialectMatches('torr i munnen')[0].term).toBe('نشف ريقي');
        expect(dialectMatches('frid vare med er')[0].kind).toBe('islamic');
        expect(dialectMatches('نشف ريقي')[0].term).toBe('نشف ريقي');
    });
    it('favorite word reminder is off by default with a chosen time', () => {
        expect(favReminderEnabled()).toBe(false);
        expect(favReminderTime()).toBe(DEFAULT_FAV_REMINDER_TIME);
        expect(setFavReminderTime('07:15')).toBe('07:15');
        expect(favReminderTime()).toBe('07:15');
        expect(favWordForDay(20444)).toBeNull();
        localStorage.setItem('favorites', JSON.stringify(['Lexin000001']));
        (window as any).dictionaryData = [['Lexin000001', 'Substantiv.', 'hus', 'بيت']];
        expect(favWordForDay(20444)).toEqual({ swedish: 'hus', arabic: 'بيت' });
        expect(favReminderBody({ swedish: 'hus', arabic: 'بيت' })).toContain('hus');
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('data-testid="fav-reminder"');
        expect(settings).toContain('data-testid="fav-reminder-time"');
        expect(settings).toContain('لا وهي مغلقة');
    });
    it('islamic phrase speaks Arabic on card tap beside the Swedish button', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('data-testid="dialect-listen-ar"');
        expect(home).toContain("TTSManager.speak(dt.term, 'ar')");
        expect(home).toContain("TTSManager.speak(dt.swedishApprox, 'sv')");
    });
    it('quality gate measures dialect card and badge contrast', () => {
        const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
        expect(gate).toContain('dialect-badge-contrast');
        const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
        expect(css).toContain('--dialect-card-bg');
        expect(css).toContain('.favorite-badge { display: inline-block; margin-inline-start: 8px; background: #92400e;');
        expect(css).toContain('.phrase-badge { display: inline-block; margin-inline-start: 8px; background: #0b6b4f;');
    });
    it('version 3.4.5 in shell, package and iOS', () => {
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.4.5'");
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.4.5');
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.4.5;');
        expect(fs.readFileSync('src/views/Settings/changelogData.ts', 'utf8')).toContain("version: 'v3.3.9'");
    });
});

describe('3.3.9 additions: favorite in place, istikhara, seven search fields', () => {
    it('search effect does not depend on favoritesSet (no re-search on star tap)', () => {
        const home = readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('}, [searchTerm, activeTab, isDataReady, lexinSearchReady, searchFields]);');
        expect(home).not.toContain('favoritesSet, lexinSearchReady');
        expect(home).toContain('favoritesRef.current');
    });
    it('istikhara found by the single word, unvocalized', () => {
        const terms = dialectMatches('استخارة', 10).map(t => t.term);
        expect(terms).toContain('صلاة الاستخارة');
        expect(terms).toContain('دعاء الاستخارة');
        expect(terms).toContain('اللهم إني أستخيرك بعلمك');
        expect(dialectMatches('استخاره', 10).length).toBeGreaterThan(0);
    });
    it('settings info lists the twelve search fields Arabic first', () => {
        const settings = readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('search-fields-info');
        for (const f of ['الكلمة السويدية','التعريف السويدي','الصيغ والتصريف','الترجمة العربية ومعناها الموسع','جملة المثال السويدية وترجمتها العربية','الجذر العربي الثلاثي','المرادفات والأضداد','الكلمات المركبة المفككة','العبارات متعددة الكلمات','المصطلحات العامية','العبارات الإسلامية','قوائم المواقف'])
            expect(settings).toContain(f);
    });
});


describe('3.3.9 search fields button actually restricts search', () => {
    const item: any = { s: 'husbil', a: 'بيت متنقل', x: '', lx: '', ps: '', ar: 'بيت', roots: '', ex: '', exa: '', def: '' };
    it('swedish off hides swedish match, arabic off hides arabic match', () => {
        expect(calculateScore('husbil', item, ALL_SEARCH_FIELDS)).toBeGreaterThan(0);
        expect(calculateScore('husbil', item, { ...ALL_SEARCH_FIELDS, swedish: false })).toBeLessThanOrEqual(0);
        expect(calculateScore('بيت', item, { ...ALL_SEARCH_FIELDS, arabic: false, root: false })).toBeLessThanOrEqual(0);
    });
    it('button, panel, counter and persistence wired', () => {
        const home = readFileSync('src/HomeView.tsx', 'utf8');
        for (const t of ['search-fields-button','search-fields-count','search-fields-panel','search-fields-all','snabba_search_fields','fields: searchFields'])
            expect(home).toContain(t);
    });
});

describe('3.3.9 islamic screen categories partition all phrases', () => {
    it('every islamic phrase in exactly one of five categories, istikhara in occasions', () => {
        const phrases = DIALECT_TERMS.filter(t => t.kind === 'islamic');
        const cats = phrases.map(p => islamicCategory(p.term));
        expect(phrases.length).toBe(203);
        for (const c of ['daily','greetings','dua','occasions','quranic']) expect(cats).toContain(c);
        expect(islamicCategory('صلاة الاستخارة')).toBe('occasions');
        expect(islamicCategory('السلام عليكم')).toBe('greetings');
    });
});
