import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const home=readFileSync('src/HomeView.tsx','utf8');
const gate=readFileSync('scripts/quality-gate.mjs','utf8');
const pwa=readFileSync('src/pwa.ts','utf8');
const sw=readFileSync('public/sw.js','utf8');
describe('3.5.9 google inside page',()=>{
 it('inside card, save/edit, honest iframe limit, no duplicate header',()=>{
  expect(home).toContain('data-testid="google-inside-open"');
  expect(home).toContain('ترجم بغوغل هنا');
  expect(home).toContain('data-testid="google-inside-card"');
  expect(home).toContain('data-testid="custom-save"');
  expect(home).toContain('data-testid="custom-edit"');
  expect(home).toContain('إطار جوجل داخل الصفحة قد تمنعه جوجل');
  expect(home).toContain('لا نستخدم واجهة غير رسمية');
  expect(home).toContain('data-testid="google-local-dictionary"');
  expect(home).toContain('data-testid="google-inside-results"');
  expect(home).toContain("zIndex: 150");
  expect(home).toContain("background: 'var(--bg-app)'");
  expect(gate).toContain('googleInside358');
 });
 it('auto update on open/foreground, position saved, loop guard',()=>{
  expect(pwa).toContain('checkForAppUpdate');
  expect(pwa).toContain('visibilitychange');
  expect(pwa).toContain('snabba_update_attempted');
  expect(pwa).toContain('snabba_update_restore');
  expect(pwa).toContain('version.json');
  expect(sw).toContain('isVersionCheck');
  expect(JSON.parse(readFileSync('public/version.json','utf8')).version).toBe('3.5.9');
 });
 it('version 3.5.9',()=>{
  expect(readFileSync('src/version.ts','utf8')).toContain("'3.5.9'");
  expect(JSON.parse(readFileSync('package.json','utf8')).version).toBe('3.5.9');
  expect(readFileSync('ios/App/App.xcodeproj/project.pbxproj','utf8')).toContain('MARKETING_VERSION = 3.5.9;');
 });
});
