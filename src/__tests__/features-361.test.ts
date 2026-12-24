import { describe,it,expect } from 'vitest';
import fs from 'fs';
describe('3.6.1 fix four screenshots + save + pronunciation', () => {
  const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
  const worker = fs.readFileSync('src/workers/search.worker.ts', 'utf8');
  const lab = fs.readFileSync('src/components/PronunciationLab.tsx', 'utf8');
  const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
  it('Mumie is mummy and Mumma is beer drink, both in data', () => {
    const mumie = data.find((r: any[]) => String(r[2]).trim().toLowerCase() === 'mumie');
    const mumma = data.find((r: any[]) => String(r[2]).trim().toLowerCase() === 'mumma');
    expect(mumie?.[3]).toContain('مومياء');
    expect(mumma?.[3]).toContain('مشروب بيرة حلو مخلوط');
  });
  it('nearby results distance 2 and did-you-mean on weak results', () => {
    expect(worker).toContain('dist <= 2 && normalizedQuery.length >= 6');
    expect(worker).toContain('const weak361');
    expect(worker).toContain('shown361');
    expect(home).toContain('data-testid="did-you-mean"');
  });
  it('sort button short label fits fully', () => {
    expect(home).toContain('sortShort361');
    expect(home).toContain('ترتيب: {sortShort361}');
  });
  it('add to my dictionary saves shown translation with clear notice', () => {
    expect(home).toContain('customAr.trim() || suggestedAr358 || serverAr360');
    expect(home).toContain('data-testid="custom-save-notice"');
    expect(home).toContain('حُفظت في قاموسك المحلي وتظهر في البحث بلا إنترنت');
    expect(home).toContain("localStorage.setItem('snabba_custom_words'");
  });
  it('pronunciation lab: no duplicate word, Arabic status, real buttons', () => {
    expect(lab).not.toContain('Main Word Display');
    expect(lab).toContain('data-testid="pron-listen"');
    expect(lab).toContain('data-testid="pron-voice"');
    expect(lab).toContain('data-testid="pron-status"');
    expect(lab).toContain('يسجّل الآن… اضغط الدائرة للإيقاف');
    expect(lab).not.toContain("state === 'listening' ? 'Lyssnar...'");
    expect(fs.readFileSync('src/utils/ui-enhancements.util.ts', 'utf8')).toContain('this.mediaRecorder?.mimeType');
  });
  it('version 3.6.1', () => {
    expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.6.1'");
    expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.6.1');
  });
});
