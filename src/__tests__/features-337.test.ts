import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SITUATIONS } from '../components/SituationLists';
import { weeklyWords, weeklyCardLines, dailyWordForDay } from '../components/HomeExtras';
import { snoozeAtTime } from '../services/reminder.service';

describe('3.3.7 features', () => {
    beforeEach(() => localStorage.clear());
    it('garden-play and barber-care lists have twelve dictionary words', () => {
        const garden = SITUATIONS.find(s => s.id === 'garden-play-children');
        const barber = SITUATIONS.find(s => s.id === 'barber-care');
        expect(garden!.words.length).toBe(12);
        expect(garden!.words).toContain('lekplats');
        expect(barber!.words.length).toBe(12);
        expect(barber!.words).toContain('rakning');
        expect(SITUATIONS.length).toBeGreaterThanOrEqual(25);
    });
    it('weekly card gathers seven daily words deterministically', () => {
        const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
        const week = weeklyWords(data, 20444);
        expect(week.length).toBe(7);
        expect(week[6]).toEqual(dailyWordForDay(data, 20444));
        const lines = weeklyCardLines(week);
        expect(lines.length).toBe(9);
        expect(lines[0]).toContain('كلمات الأسبوع');
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras).toContain('data-testid="weekly-words-share-image"');
        expect(extras).toContain('buildWeeklyCardImage(week)');
    });
    it('snooze at a chosen time lands today or tomorrow', () => {
        const from = new Date('2026-12-21T09:00:00');
        expect(snoozeAtTime('18:30', from).getHours()).toBe(18);
        expect(snoozeAtTime('18:30', from).getDate()).toBe(21);
        expect(snoozeAtTime('08:00', from).getDate()).toBe(22);
        const settings = fs.readFileSync('src/views/Settings/FullSettings.tsx', 'utf8');
        expect(settings).toContain('data-testid="snooze-time"');
        expect(settings).toContain('scheduleSnoozeAt(snoozeAt)');
    });
    it('daily word speaks its example sentence after the translation', () => {
        const extras = fs.readFileSync('src/components/HomeExtras.tsx', 'utf8');
        expect(extras.indexOf("TTSManager.speak(word.arabic, 'ar')")).toBeLessThan(extras.indexOf('TTSManager.speak(word.exampleSv'));
        expect(extras).toContain('exampleSv: String(row[7]');
    });
    it('voice confidence is passed only when the system gives it', () => {
        const utils = fs.readFileSync('src/utils/utils.ts', 'utf8');
        expect(utils).toContain('rawConf > 0 && rawConf <= 1 ? rawConf : undefined');
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('data-testid="voice-confidence"');
        expect(home).toContain('voiceConfidence !== null');
    });
    it('recent searches panel sits under the search bar with suggestions', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('data-testid="recent-searches"');
        expect(home).toContain('data-testid="history-row"');
        expect(home).toContain('data-testid="search-suggestion"');
        expect(home).toContain('مسح الكل');
        expect(home.indexOf('data-testid="recent-searches"')).toBeLessThan(home.indexOf('voice-lang-row'));
        expect(home).toContain("searchFocused && !searchTerm && (");
    });
    it('approved details: clean topbar, small centered chips, no empty analysis or Bygg badge', () => {
        const det = fs.readFileSync('src/DetailsView.tsx', 'utf8');
        expect(det).toContain('data-testid="details-topbar"');
        expect(det).toContain('env(safe-area-inset-top');
        expect(det).toContain('data-testid="details-back"');
        expect(det).toContain("'Verb.': '⚡ فعل'");
        const ai = fs.readFileSync('src/components/AIAnalysis.tsx', 'utf8');
        expect(ai).toContain('if (tips.length === 0) return null');
        const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
        expect(css).toContain('.details-action-bar { width: fit-content');
    });
    it('favorite distinction and phrase search', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain('favorite-badge');
        expect(home).toContain('في مفضلتي');
        expect(home).toContain("fill={isFav ? '#f59e0b' : 'none'}");
        const css = fs.readFileSync('assets/css/design-system.css', 'utf8');
        expect(css).toContain('.smart-card.is-favorite');
        const worker = fs.readFileSync('src/workers/search.worker.ts', 'utf8');
        expect(worker).toContain('phraseTokens');
        expect(worker).toContain('phraseMatch');
        expect(home).toContain('عبارة كاملة');
    });
    it('dialect layer has 40+ curated terms including the two approved', async () => {
        const { DIALECT_TERMS, dialectMatches } = await import('../data/dialectData');
        expect(DIALECT_TERMS.length).toBeGreaterThanOrEqual(40);
        expect(dialectMatches('نشف ريقي')[0].swedishApprox).toBe('jag är helt torr i munnen');
        expect(dialectMatches('الدنيا دوارة')[0].term).toBe('الدنيا دوّارة');
        expect(dialectMatches('نشف')[0].term).toBe('نشف ريقي');
        expect(DIALECT_TERMS.filter(t => t.kind === 'islamic').length).toBe(200);
        expect(dialectMatches('لا حول ولا قوة الا بالله')[0].kind).toBe('islamic');
    });
    it('quality gate measures details-button contrast', () => {
        const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
        expect(gate).toContain('details-buttons-contrast');
    });
});
