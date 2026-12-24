import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { ALL_SEARCH_FIELDS, buildSearchIndex, searchWithStats } from '../workers/search.worker';

const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
const index = buildSearchIndex(data);
const search = (query: string, fields: any = ALL_SEARCH_FIELDS) =>
    searchWithStats(data, { query, mode: 'search', type: 'all', sort: 'relevance', fields }, [], index);

describe('3.4.5 type badge one line, folded Swedish, root letters', () => {
    it('folded Swedish finds the word directly, no Menade du step', () => {
        expect(search('forstar').results[0].swedish.toLowerCase()).toBe('förstår');
        expect(search('oversattning').results[0].swedish.toLowerCase()).toBe('översättning');
        expect(search('oversatt').results.slice(0,3).map(r => r.swedish.toLowerCase())).toContain('översättning'); // بادئة مطوية للفعل والاسم معاً
        // exact spelling still outranks folded, existing results unchanged
        expect(search('förstår').results[0].swedish.toLowerCase()).toBe('förstår');
        expect(search('sjukhus').results[0].swedish.toLowerCase()).toBe('sjukhus');
        // folded respects the swedish field switch
        const off = search('forsta', { ...ALL_SEARCH_FIELDS, swedish: false });
        expect(off.results[0]?.swedish.toLowerCase()).not.toBe('förstå');
    });
    it('arabic search results carry root letters beside the translation', () => {
        const hits = search('استلهام').results;
        expect(hits[0].swedish).toBe('Inspiration');
        expect((hits[0] as any).rootLetters).toBe('ل-ه-م');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('data-testid="root-badge"');
        expect(home).toContain('arabicQuery && word.rootLetters');
    });
    it('type badge is one line in card and CSS, gate measures it', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).not.toContain('data-testid="gender-badge"');
        expect(home.split('result-row-comfortable')[0]).not.toContain('data-testid="type-badge"');
        expect(home).toContain('typeInfo.color.label.ar');
        const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
        expect(css).toContain('.type-badge, .root-letters-badge');
        expect(css).toMatch(/\.type-badge, \.root-letters-badge \{[^}]*white-space: nowrap/);
        const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
        expect(gate).toContain('type-badge-345');
        expect(gate).toContain('root-badge-345');
        expect(gate).toContain('folded-direct-345');
    });
    it('version 3.6.1 everywhere', () => {
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.6.1');
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.6.1'");
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.6.1;');
    });
});
