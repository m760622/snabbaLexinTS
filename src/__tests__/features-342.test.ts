import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { ALL_SEARCH_FIELDS, buildSearchIndex, mergeLexinRefsIndex, searchWithStats } from '../workers/search.worker';
import { arabicTypeLabel } from '../components/HomeExtras';
import { dialectMatches } from '../data/dialectData';

const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
const index = buildSearchIndex(data);
mergeLexinRefsIndex(index, data, JSON.parse(fs.readFileSync('public/data/lexin-refs.json', 'utf8')));
const only = (key: string) => Object.fromEntries(Object.keys(ALL_SEARCH_FIELDS).map(k => [k, k === key]));
const none = Object.fromEntries(Object.keys(ALL_SEARCH_FIELDS).map(k => [k, false]));
const search = (query: string, fields: any) =>
    searchWithStats(data, { query, mode: 'search', type: 'all', sort: 'relevance', fields }, [], index).results;

describe('3.4.2 twelve search fields and home fix', () => {
    it('definition field alone finds, off hides', () => {
        expect(search('kvick', only('definition')).map(r => r.swedish)).toContain('Snabb');
        expect(search('kvick', none)).toEqual([]);
    });
    it('forms field alone finds, off hides', () => {
        expect(search('glatt', only('forms')).map(r => r.swedish)).toContain('Glad');
        expect(search('glatt', none)).toEqual([]);
    });
    it('synonyms/antonyms field alone finds antonym, off hides', () => {
        expect(search('relativ', only('synonyms')).map(r => r.swedish)).toContain('Absolut');
        expect(search('kvick', only('synonyms')).map(r => r.swedish)).toContain('Snabb');
        expect(search('relativ', none)).toEqual([]);
    });
    it('compound field alone decomposes, off hides', () => {
        const hits = search('Bolagsengagemang', only('compound'));
        expect(hits.slice(0, 2).map(r => r.swedish)).toEqual(['Bolag', 'Engagemang']);
        expect(hits[0].compoundPart).toBe(true);
        expect(search('Bolagsengagemang', none)).toEqual([]);
    });
    it('situations field alone finds list words by title, off hides', () => {
        const hits = search('عند الطبيب', only('situations')).map(r => r.swedish.toLowerCase());
        expect(hits).toContain('läkare');
        expect(hits).toContain('apotek');
        expect(search('عند الطبيب', none)).toEqual([]);
        expect(search('läkare', only('situations')).map(r => r.swedish.toLowerCase())).toContain('läkare');
    });

    it('remaining seven fields alone find, off hides', () => {
        expect(search('hund', only('swedish')).map(r => r.swedish)).toContain('Hund');
        expect(search('كلب', only('arabic')).map(r => r.swedish)).toContain('Hund');
        expect(search('nyheterna', only('example')).length).toBeGreaterThan(0);
        expect(search('كتب', only('root')).length).toBeGreaterThan(0);
        expect(search('second hand', only('phrase')).map(r => r.swedish)).toContain('Second hand');
        for (const q of ['hund','كلب','nyheterna','كتب','second hand']) expect(search(q, none)).toEqual([]);
        // العامية والإسلامية طبقة واجهة فوق القاموس: مطابقة موجودة وتُخفى بإطفاء حقلها في الواجهة
        expect(dialectMatches('زعل', 10).some(t => t.kind !== 'islamic')).toBe(true);
        expect(dialectMatches('اللهم اهدني وسددني', 10).some(t => t.kind === 'islamic')).toBe(true);
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain("dt.kind === 'islamic' ? searchFields.islamic : searchFields.dialect");
    });
    it('Led: first result dictionary, dialect cards compact after, actions one row', () => {
        const hits = search('Led', ALL_SEARCH_FIELDS);
        expect(hits[0].swedish).toBe('Led');
        expect(dialectMatches('Led', 10).length).toBeGreaterThan(0);
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home.indexOf('Math.min(visibleCount, 10)')).toBeLessThan(home.indexOf('data-testid="dialect-card"'));
        expect(home).toContain('data-testid="results-actions-row"');
        expect(home).toContain('data-testid="dialect-meaning"');
        expect(home).toContain('data-testid="dialect-note"');
    });
    it('panel as approved: twelve labels in order, 12/12, small switches, all only', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        const labels = ['الكلمة السويدية','التعريف السويدي','الصيغ والتصريف','الترجمة العربية ومعناها','جملة المثال وترجمتها','الجذر العربي','المرادفات والأضداد','الكلمات المركبة المفككة','العبارات متعددة الكلمات','المصطلحات العامية','العبارات الإسلامية','قوائم المواقف'];
        let at = -1;
        for (const label of labels) { const next = home.indexOf(label, at + 1); expect(next, label).toBeGreaterThan(at); at = next; }
        expect(home).toContain('{fieldsOnCount}/12');
        expect(home).toContain("width: '44px', height: '24px'");
        expect(home).not.toContain('search-fields-reset');
        expect(home).toContain('placeholder="ابحث بالعربية أو السويدية"');
        expect(home).toContain('<div dir="ltr" data-testid="brand-capsule" data-accent-color={accentColor} style={{ ...styles.brandCapsule');
        expect(Object.keys(ALL_SEARCH_FIELDS)).toHaveLength(12);
    });
    it('home fix: joke two lines, arabic type chip, equal share grid', () => {
        const daily = fs.readFileSync('src/components/DailyCard.tsx', 'utf8');
        for (const id of ['daily-joke', 'daily-joke-sv', 'daily-joke-ar', 'daily-joke-badge']) expect(daily).toContain(id);
        expect(daily).toContain('SKÄMT');
        expect(arabicTypeLabel('Adjektiv.')).toBe('صفة');
        expect(arabicTypeLabel('Substantiv.')).toBe('اسم');
        expect(arabicTypeLabel('Verb.')).toBe('فعل');
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('daily-word-type-ar');
        expect(extras).toContain('home-share-grid');
        expect(extras).toContain("width: 'calc(20% - 7px)'");
    });
    it('version 3.6.1 in shell, package and iOS', () => {
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.6.1'");
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.6.1');
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.6.1;');
        expect(fs.readFileSync('src/views/Settings/changelogData.ts', 'utf8')).toContain("version: 'v3.4.2'");
        expect(fs.existsSync('store/whats-new-3.4.2.md')).toBe(true);
    });
});
