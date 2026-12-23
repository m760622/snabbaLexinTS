import { describe, it, expect } from 'vitest';
import fs from 'fs';
const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
describe('3.4.7 accent follows theme, store guard, state watch', () => {
    it('default accent sky light and bright sky dark, explicit choice kept', () => {
        expect(home).toContain("data-theme') === 'dark' ? '#38b6e3' : '#156f9f'");
        expect(home).toContain('accentFollowsThemeRef');
        expect(home).toContain('MutationObserver');
        expect(settings).toContain("darkMode ? '#38b6e3' : '#156f9f'");
        expect(gate).toContain('accent347');
    });
    it('store screenshot guard in gate and watch defaults to 3.4.6', () => {
        expect(gate).toContain('check-store-screenshots.py');
        const guard = fs.readFileSync('scripts/check-store-screenshots.py', 'utf8');
        expect(guard).toContain('edge-touch'); expect(guard).toContain('contrast');
        const watch = fs.readFileSync('asc_review_watch.py', 'utf8');
        expect(watch).toContain('"3.4.6"'); expect(watch).toContain('--notify');
        expect(watch).not.toContain('open(key_path, "wb")');
    });
    it('version 3.4.7 everywhere', () => {
        expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.4.7');
        expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.4.7'");
        expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj', 'utf8')).toContain('MARKETING_VERSION = 3.4.7;');
    });
});
