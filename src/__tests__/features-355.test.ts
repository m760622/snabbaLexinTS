import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const home=readFileSync('src/HomeView.tsx','utf8');
const css=readFileSync('assets/css/design-system.css','utf8');
const gate=readFileSync('scripts/quality-gate.mjs','utf8');
const data=JSON.parse(readFileSync('public/data/data.json','utf8'));
describe('3.6.1 fix three errors',()=>{
 it('mumma and phrase data, no wrong Google translation',()=>{
  expect(data.find((r:any[])=>r[2]==='Mumma')[3]).toContain('مشروب');
  expect(data.find((r:any[])=>r[2]==='ta rygg på någon')[3]).toContain('يعتمد على');
  expect(JSON.stringify(data)).not.toContain('ta rygg på någon\u0001العودة إلى');
 });
 it('small AI card, two-line smart row, long press reads',()=>{
  expect(home).toContain("fontSize: '15px'");
  expect(home).toContain('compact-two-line');
  expect(home).toContain('data-longpress="speak"');
  expect(home).toContain('550');
  expect(css).toContain('.compact-two-line .compact-text{flex-direction:column');
  expect(gate).toContain('fix355');
  expect(gate).toContain('layout355');
  expect(home).toContain('data-testid="google-translate"');
  expect(home).toContain('translate.google.com/?sl=sv&tl=ar');
  expect(home).toContain('قد تخطئ');
  expect(home).toContain('data-testid="google-ai-open"');
  expect(home).toContain('data-testid="google-ai-screen"');
  expect(home).toContain('أضفها لقاموسي');
  expect(home).toContain('عدّلها قبل الحفظ');
  expect(home).toContain('snabba_custom_words');
  expect(gate).toContain('googleAi355');
 });
});
