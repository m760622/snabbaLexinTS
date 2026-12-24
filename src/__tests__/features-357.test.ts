import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const home=readFileSync('src/HomeView.tsx','utf8');
const extras=readFileSync('src/components/HomeExtras.tsx','utf8');
const gate=readFileSync('scripts/quality-gate.mjs','utf8');
describe('3.6.1 google-ai on home',()=>{
 it('button beside share on home opens same screen',()=>{
  expect(extras).toContain('data-testid="home-google-ai-open"');
  expect(extras).toContain('onOpenGoogleAi');
  expect(extras.indexOf('daily-word-share-image')).toBeLessThan(extras.indexOf('home-google-ai-open'));
  expect(home).toContain('onOpenGoogleAi={() =>');
  expect(home).toContain('data-testid="google-ai-term"');
  expect(home.match(/data-testid="google-ai-screen"/g)).toHaveLength(1);
  expect(gate).toContain('homeGoogleAi357');
 });
 it('version 3.6.1',()=>{
  expect(readFileSync('src/version.ts','utf8')).toContain("'3.6.1'");
  expect(JSON.parse(readFileSync('package.json','utf8')).version).toBe('3.6.1');
  expect(readFileSync('ios/App/App.xcodeproj/project.pbxproj','utf8')).toContain('MARKETING_VERSION = 3.6.1;');
 });
});
