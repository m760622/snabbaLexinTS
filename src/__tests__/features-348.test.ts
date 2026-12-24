import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
import { join } from 'path';
const root = join(__dirname, '..', '..');
const home = readFileSync(join(root, 'src/HomeView.tsx'), 'utf8');
const extras = readFileSync(join(root, 'src/components/HomeExtras.tsx'), 'utf8');
const css = readFileSync(join(root, 'assets/css/design-system.css'), 'utf8');
const gate = readFileSync(join(root, 'scripts/quality-gate.mjs'), 'utf8');
const version = readFileSync(join(root, 'src/version.ts'), 'utf8');

describe('3.4.8 screenshot fixes, test only', () => {
    it('one daily word: DailyCard word hidden, HomeExtras is the source', () => {
        expect(home).toContain("dailyContent.type !== 'word'");
        expect(extras).toContain('dailyWordForDay');
        expect(home.match(/data-testid="daily-word"/g)).toBeNull();
    });
    it('compact row two lines, Swedish full, no overlap', () => {
        expect(home).toContain('compact-line-sv');
        expect(css).toContain('3.4.8: صف نتيجة بسطرين');
        expect(css).toMatch(/\.compact-swedish \{[^}]*overflow-wrap: anywhere/);
        expect(gate).toContain('rows348');
        expect(gate).toContain('fav-tab350');
    });
    it('exact match pinned first regardless of sort', () => {
        expect(home).toContain('المطابقة الحرفية تتصدر دائماً');
        expect(gate).toContain('stark348');
        expect(gate).toContain("stark348.first !== 'Stark'");
        expect(gate).toContain('mahara348');
        expect(home).toContain('split(/[^\\u0621-\\u064A]+/)');
    });
    it('compact islamic card and small share buttons', () => {
        expect(home).toContain("height: '66px'");
        expect(extras).toContain("width: 'calc(25% - 8px)'");
    });
    it('legend colors from TypeColors and neutral zero mistakes', () => {
        expect(home).toContain('TypeColors.en.primary');
        expect(home).toContain('TypeColors.ett.primary');
        expect(home).toContain("mistakesCount === 0 ? '#e2e8f0'");
        expect(gate).toContain('legend348');
    });
    it('version 3.5.6', () => {
        expect(version).toContain("'3.5.6'");
        expect(gate).toContain('sky346.version !== EXPECTED_VERSION');
    });
});
