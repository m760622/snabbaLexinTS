import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const home=readFileSync('src/HomeView.tsx','utf8');
const extras=readFileSync('src/components/HomeExtras.tsx','utf8');
const gate=readFileSync('scripts/quality-gate.mjs','utf8');
const config=readFileSync('src/config.ts','utf8');
describe('3.6.1 fix three screenshots',()=>{
 it('data version bumped so Mumma reaches the phone (stale cache root cause)',()=>{
  expect(config).toContain("DATA_VERSION: '2026.12.25.1'");
  const data=JSON.parse(readFileSync('public/data/data.json','utf8'));
  const mumma=data.find((r:any[])=>String(r[2]).trim().toLowerCase()==='mumma');
  expect(mumma?.[3]).toContain('مشروب بيرة حلو مخلوط');
 });
 it('google link sky never purple, title full with padding',()=>{
  expect(home).toContain('data-testid="google-translate-screen" style={{ color: \'#1b7fb8\'');
  expect(home).toContain('data-testid="google-ai-title"');
  expect(home).toContain("paddingInlineStart: '4px'");
 });
 it('new badge inside google-ai button, home compact',()=>{
  expect(extras).toContain("position: 'absolute', top: '3px', left: '6px'");
  expect(extras).not.toContain("top: '-9px'");
  expect(gate).toContain('homeRow359');
 });
 it('version 3.6.1',()=>{
  expect(readFileSync('src/version.ts','utf8')).toContain("'3.6.3'");
  expect(JSON.parse(readFileSync('package.json','utf8')).version).toBe('3.6.3');
  expect(JSON.parse(readFileSync('public/version.json','utf8')).version).toBe('3.6.3');
  expect(readFileSync('ios/App/App.xcodeproj/project.pbxproj','utf8')).toContain('MARKETING_VERSION = 3.6.3;');
 });
});
