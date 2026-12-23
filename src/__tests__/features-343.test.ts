import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { ALL_SEARCH_FIELDS, buildSearchIndex, searchWithStats } from '../workers/search.worker';

const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
const index = buildSearchIndex(data);
const search = (query: string, fields: any = ALL_SEARCH_FIELDS) =>
    searchWithStats(data, { query, mode: 'search', type: 'all', sort: 'relevance', fields }, [], index).results;

describe('3.4.3 situation order and counter space', () => {
    it('عند الطبيب: läkare first, situation words before Hos partial phrase', () => {
        const hits = search('عند الطبيب');
        expect(hits[0].swedish.toLowerCase()).toBe('läkare');
        const words = hits.map(r => r.swedish.toLowerCase());
        expect(words.indexOf('apotek')).toBeGreaterThan(-1);
        expect(words.indexOf('apotek')).toBeLessThan(words.indexOf('hos') === -1 ? 999 : words.indexOf('hos'));
        const off = { ...ALL_SEARCH_FIELDS, situations: false };
        expect(search('عند الطبيب', off)[0].swedish.toLowerCase()).not.toBe('läkare');
    });
    it('counter reserves input space so Led is not overlapped', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('data-testid="result-counter"');
        expect(home).toContain("paddingLeft: searchTerm && results.length > 0 ? '142px' : '56px'");
        expect(home).toContain("resultCounterInside: { position: 'absolute', left: '56px'");
    });
    it('compact card one line 56px as approved image', () => {
        const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
        const tail = css.slice(css.indexOf('3.4.3: بطاقة نتيجة سطر واحد'));
        expect(tail).toContain('height: 56px');
        expect(tail).toContain('.smart-card-compact .compact-text');
        expect(tail).toContain('display: flex; align-items: center');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('compact-type-dot');
        expect(home).toContain("flex: '1 1 0'");
    });
    it('version 3.4.7 everywhere', () => {
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.4.7');
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.4.7'");
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.4.7;');
    });
});
