import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { ALL_SEARCH_FIELDS, buildSearchIndex, searchWithStats } from '../workers/search.worker';
import { SITUATIONS, situationCardLines } from '../components/SituationLists';

const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
const index = buildSearchIndex(data);
const search = (query: string, fields: any = ALL_SEARCH_FIELDS) =>
    searchWithStats(data, { query, mode: 'search', type: 'all', sort: 'relevance', fields }, [], index).results;

describe('3.4.4 long compounds, situation card order, store shots', () => {
    it('four-part compound decomposes into its four real parts', () => {
        const hits = search('arbetsrumsdörrhandtag');
        const parts = hits.filter((r: any) => r.compoundPart).map((r: any) => r.swedish.toLowerCase());
        expect(parts).toEqual(['arbete', 'rum', 'dörr', 'handtag']);
    });
    it('two and three part compounds unchanged, existing word untouched', () => {
        const two = search('Bolagsengagemang').filter((r: any) => r.compoundPart).map((r: any) => r.swedish.toLowerCase());
        expect(two).toEqual(['bolag', 'engagemang']);
        const three = search('arbetsrumsdörr').filter((r: any) => r.compoundPart).map((r: any) => r.swedish.toLowerCase());
        expect(three).toEqual(['arbete', 'rum', 'dörr']);
        const existing = search('sjukhus');
        expect(existing[0].swedish.toLowerCase()).toBe('sjukhus');
        expect((existing[0] as any).compoundPart).toBeFalsy();
    });
    it('situation card keeps the new doctor word order, numbered in image', () => {
        const sit = SITUATIONS.find(s => s.id === 'doctor')!;
        const lines = situationCardLines(sit, new Map(sit.words.map(w => [w, 'ترجمة'])));
        expect(lines.slice(2, 14).map(l => l.split(' · ')[0])).toEqual(sit.words);
        expect(sit.words[0]).toBe('läkare');
        const lists = fs.readFileSync('src/components/SituationLists.tsx', 'utf8');
        expect(lists).toContain('`${i + 1}. ${w}`');
        expect(lists).toContain('buildSituationCardImage');
    });
    it('store screenshots script asserts five tabs, 56px rows and 12/12', () => {
        const script = fs.readFileSync('scripts/store-screenshots.mjs', 'utf8');
        expect(script).toContain('state.tabs !== 5');
        expect(script).toContain("fieldsCount !== '12/12'");
        expect(script).toContain('compact.height > 60');
        expect(script).toContain('04-situations.png');
    });
    it('version 3.5.6 everywhere', () => {
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.5.6');
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.5.6'");
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.5.6;');
    });
});

import { GRAMMAR_TIPS } from '../data/extraDailyData';
describe('3.4.4 approved image fixes', () => {
    it('grammar tips carry Arabic rule and split examples, no stray dot', () => {
        for (const g of GRAMMAR_TIPS) {
            expect(g.ruleAr.length).toBeGreaterThan(3);
            expect(g.rule.endsWith('.')).toBe(false);
            expect(g.exampleSv).not.toContain('(');
            expect(g.exampleAr.length).toBeGreaterThan(2);
        }
        const verb = GRAMMAR_TIPS.find(g => g.title === 'Verb i nutid')!;
        expect(verb.ruleAr).toContain('ينتهي غالباً بحرف الراء');
        const daily = fs.readFileSync('src/components/DailyCard.tsx', 'utf8');
        expect(daily).toContain('daily-grammar');
        expect(daily).toContain('GRAMMATIK');
    });
    it('wide dock edge to edge and favorite badge tab', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain("dockContainer: { position: 'fixed', bottom: 0");
        expect(home).toContain("width: '100%', boxSizing: 'border-box'");
        expect(home).not.toContain('favorite-badge-tab');
        const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
        expect(css).toContain('#searchInput::placeholder');
        expect(css).toContain('.favorite-badge-tab');
        expect(fs.readFileSync('assets/css/ipad.css', 'utf8')).toContain('--dock-height: calc(84px + env(safe-area-inset-bottom, 0px))');
    });
});
