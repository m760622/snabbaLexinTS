import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { levelLabel } from '../utils/bilingual';

// Stage 4 (3.1.6): every visible text in Swedish + Arabic, every icon
// button with a readable bilingual name, settings sections as buttons.
const read = (p: string) => fs.readFileSync(path.resolve(p), 'utf8');

describe('bilingual labels', () => {
  it('levels are Swedish + Arabic, never English', () => {
    expect(levelLabel('beginner')).toBe('Nybörjare · مبتدئ');
    expect(levelLabel('intermediate')).toBe('Medel · متوسط');
    expect(levelLabel('advanced')).toBe('Avancerad · متقدم');
  });

  it('named report items are bilingual in source', () => {
    const games = read('src/views/Games/GamesView.tsx');
    expect(games).toContain('Spelzon ·');
    expect(games).toContain('منطقة الألعاب');
    const add = read('src/views/Add/AddWordView.tsx');
    for (const t of ['Svenska · السويدية', 'Arabiska · العربية', 'Ordklass · نوع الكلمة',
      'Förhandsvisning · معاينة', 'Ingen ordklass · بلا نوع']) expect(add).toContain(t);
    expect(add).not.toContain("'N/A'");
    const profile = read('src/views/Profile/ProfileView.tsx');
    expect(profile).toContain('Prestationer · الإنجازات');
    expect(profile).toContain('Dagar i rad · أيام متتالية');
    expect(profile).toContain('XP · نقاط الخبرة');
    const settings = read('src/views/Settings/FullSettings.tsx');
    expect(settings).toContain('Naturlig · طبيعي');
    expect(settings).toContain('Kvinnlig · أنثى');
    expect(settings).toContain('Manlig · ذكر');
    expect(settings).toContain('Automatisk uppspelning');
    expect(settings).not.toContain('Auto-uppspelning');
  });

  it('learn subview tabs are Swedish + Arabic, not English', () => {
    for (const p of ['src/views/Learn/Quran/QuranView.tsx',
      'src/views/Learn/AsmaUlHusna/AsmaUlHusnaView.tsx',
      'src/views/Learn/Ordsprak/OrdsprakView.tsx',
      'src/views/Learn/Cognates/CognatesView.tsx']) {
      const s = read(p);
      expect(s).toContain('Bläddra · تصفح');
      expect(s).toContain('Minneskort · بطاقات');
      expect(s).toContain('Quiz · اختبار');
      expect(s).not.toContain('Browse');
      expect(s).not.toContain('Flashcards</button>');
    }
  });

  it('result counter is Arabic-first (3.3.6 simplification)', () => {
    const home = read('src/HomeView.tsx');
    expect(home).toContain('{results.length} نتيجة');
    expect(home).toContain('نتيجة');
    expect(home).not.toContain('{results.length}x');
  });
});

describe('accessible names', () => {
  it('settings sections are real buttons with aria-expanded', () => {
    const s = read('src/views/Settings/FullSettings.tsx');
    expect(s).toContain('aria-expanded={isExpanded}');
    expect(s).toContain("aria-label={`${titleSv} · ${titleAr}`}");
    expect(s).not.toContain('<div onClick={() => setExpandedSection');
  });

  it('accent color buttons and language buttons are named', () => {
    const s = read('src/views/Settings/FullSettings.tsx');
    expect(s).toContain('Accentfärg ${name}');
    expect(s).toContain('Himmelsblå · سماوي');
    expect(s).toContain('Båda språken · كلتا اللغتين');
  });

  it('bottom navigation is four Arabic tabs (3.3.6)', () => {
    const home = read('src/HomeView.tsx');
    for (const t of ["'search', 'situations', 'learn', 'favorites', 'settings'", 'learn-games-entry', 'settings-add-entry', 'settings-profile-entry'])
      expect(home).toContain(t);
  });

  it('quality gate fails on unnamed buttons', () => {
    const gate = read('scripts/quality-gate.mjs');
    expect(gate).toContain('unnamed-buttons');
  });
});
