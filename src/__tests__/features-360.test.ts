import { describe,it,expect } from 'vitest';
import fs from 'fs';
describe('3.6.1 real internal translation + Mumma guard', () => {
  const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
  const data = JSON.parse(fs.readFileSync('public/data/data.json', 'utf8'));
  it('Mumma exists in full data with correct Arabic (guard fails if absent)', () => {
    const mumma = data.find((r: any[]) => String(r[2]).trim().toLowerCase() === 'mumma');
    expect(mumma, 'Mumma must exist in data.json').toBeTruthy();
    expect(mumma[3]).toContain('مشروب بيرة حلو مخلوط');
  });
  it('local match searches ALL data, not only displayResults', () => {
    expect(home).toContain('const localAll360 = voiceAltTranslation(searchTerm.trim());');
    expect(home).toContain('exactCustom358?.ar || localAll360 || exactResult358?.arabic');
  });
  it('real internal translation via own secure server, no exposed key', () => {
    expect(home).toContain("fetch('https://palai.cloud/snabba-api/translate'");
    expect(home).toContain('ترجم هنا داخلياً');
    expect(home).not.toContain('translate.googleapis.com');
    expect(home.toLowerCase()).not.toContain('api_key');
  });
  it('honest Google limit named in UI', () => {
    expect(home).toContain('ترجمة جوجل الرسمية واجهة مدفوعة');
  });
  it('data version bumped so phones re-read dictionary', () => {
    expect(fs.readFileSync('src/config.ts', 'utf8')).toContain("DATA_VERSION: '2026.12.25.1'");
  });
  it('version 3.6.1', () => {
    expect(fs.readFileSync('src/version.ts', 'utf8')).toContain("'3.6.2'");
    expect(JSON.parse(fs.readFileSync('package.json', 'utf8')).version).toBe('3.6.2');
  });
});
