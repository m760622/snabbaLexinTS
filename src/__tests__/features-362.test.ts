import { describe, it, expect } from 'vitest';
import fs from 'fs';
import { compareArabic362 } from '../utils/arabic-search.util';
describe('3.6.2 initiatives + my initiatives', () => {
  const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
  const worker = fs.readFileSync('src/workers/search.worker.ts', 'utf8');
  const gate = fs.readFileSync('scripts/quality-gate.mjs', 'utf8');
  const server = fs.readFileSync('server/snabba-translate.py', 'utf8');
  const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
  it('near results ordered by nearest, graded score, auto sort keeps it', () => {
    expect(worker).toContain('pref362');
    expect(worker).toContain('50 + pref362');
    expect(home).toContain('const near362');
    expect(home).toContain('(b.score || 0) - (a.score || 0)');
  });
  it('arabic sort guard: امرأة عجوز then مومياء then والدة', () => {
    const sorted = ['والدة', 'مومياء', 'امرأة عجوز'].sort(compareArabic362);
    expect(sorted).toEqual(['امرأة عجوز', 'مومياء', 'والدة']);
    expect(home).toContain('compareArabic362(a.arabic, b.arabic)');
  });
  it('changed-only gate exists, full gate remains default', () => {
    expect(gate).toContain("process.argv.includes('--changed')");
    expect(gate).toContain("CHANGED362 ? ['light'] : ['light', 'dark']");
    expect(gate).toContain('quality gate passed');
  });
  it('common Swedish phrases added and present in csv too', () => {
    const heads = new Set(data.map((r: any[]) => String(r[2]).trim().toLowerCase()));
    for (const p of ['tack så mycket','god morgon','hur mår du','kan du hjälpa mig','lycka till','jag förstår inte','det ordnar sig','ge inte upp']) expect(heads.has(p)).toBe(true);
    expect(data.length).toBe(38304);
    expect(fs.readFileSync('public/data/data.csv','utf8')).toContain('Tack så mycket');
  });
  it('AI prepared with cap, disabled, no key, no payment', () => {
    expect(server).toContain('SNABBA_AI_ENABLED');
    expect(server).toContain('SNABBA_AI_DAILY_CAP');
    expect(server).toContain('ai not enabled');
    expect(server).not.toMatch(/api[_-]?key\s*=\s*['"][A-Za-z0-9]/i);
    expect(home).toContain('لا يُفعَّل إلا بموافقتك الصريحة على الكلفة');
  });
  it('my dictionary clear in home and results, editable searchable with count', () => {
    for (const id of ['home-my-dictionary-open','home-my-dictionary-count','results-my-dictionary-open','my-dictionary-screen','my-dictionary-search','my-dictionary-count','my-dictionary-edit','my-dictionary-delete','my-dictionary-edit-save']) expect(home).toContain(id);
  });
  it('screenshot fixes: sort wrap, no toast cover, no cog ID', () => {
    expect(home).toContain("flexWrap: 'wrap'");
    expect(home).not.toContain('Sparat');
    const daily = fs.readFileSync('src/components/DailyCard.tsx','utf8');
    expect(daily).not.toContain('ID: {content.id}');
    expect(daily).toContain('كلمات متقاربة');
  });
  it('version 3.6.2', () => {
    expect(fs.readFileSync('src/version.ts','utf8')).toContain("'3.6.2'");
    expect(JSON.parse(fs.readFileSync('package.json','utf8')).version).toBe('3.6.2');
    expect(JSON.parse(fs.readFileSync('public/version.json','utf8')).version).toBe('3.6.2');
    expect(fs.readFileSync('ios/App/App.xcodeproj/project.pbxproj','utf8')).toContain('MARKETING_VERSION = 3.6.2;');
    expect(fs.readFileSync('src/config.ts','utf8')).toContain("DATA_VERSION: '2026.12.25.1'");
  });
});
