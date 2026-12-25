import { describe, it, expect } from 'vitest';
import fs from 'fs';

const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
const details = fs.readFileSync('src/DetailsView.tsx', 'utf8');
const daily = fs.readFileSync('src/components/DailyCard.tsx', 'utf8');
const analysis = fs.readFileSync('src/components/AIAnalysis.tsx', 'utf8');

describe('3.4.8 sky-white light theme and screenshot defects', () => {
    it('approved palette 2 sky-white light and sky-night dark', () => {
        for (const c of ['#eef6fb', '#1b7fb8', '#0d4d73', '#f2b705']) expect(css).toContain(c);
        expect(css).toContain('--brand-fill: #156f9f');
        expect(css).toContain('--ds-dock-bg: rgba(13, 77, 115, 0.97)');
        expect(css).toContain('html[data-theme="dark"]');
        for (const c of ['#081c2c', '#0e2c42', '#38b6e3', '#06141f']) expect(css).toContain(c);
        expect(home).toContain('var(--brand-deep)');
    });
    it('fields label one line, joke complete with punchline', () => {
        expect(home).not.toContain('sky346-fields-label'); // 3.5.0 approved image: icon+count only
        expect(home).toContain("width: '82px'");
        expect(daily).not.toContain('daily-joke-punchline'); // 3.6.3 merged into two lines
        expect(daily).toContain('content.explanation');
    });
    it('details: en once, one example, grammar names the word and its forms', () => {
        expect(details).not.toContain('details-badge-gold');
        expect(details).toContain("{gender ? `${gender} · ` : ''}");
        expect(details).toContain('!(exSwe && exArb) && <AIStoryFlash');
        expect(analysis).toContain('Pluralen är ${plural}');
        expect(analysis).not.toContain('Pluralformen ändras med ändelser');
    });
    it('smart truncation when both badges, css collision guard for new classes', () => {
        expect(css).toContain(':has(.type-badge):has(.root-letters-badge)');
        const files = fs.readdirSync('assets/css').filter(f => f.endsWith('.css'));
        for (const cls of ['sky346-joke-punchline']) {
            const defs = files.filter(f => fs.readFileSync('assets/css/' + f, 'utf8').includes('.' + cls));
            expect(defs).toEqual(['design-system.css']);
        }
        const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
        expect(gate).toContain('sky346');
    });
    it('version 3.6.1 everywhere', () => {
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.6.3');
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.6.3'");
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.6.3;');
    });
});
