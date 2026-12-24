import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const home=readFileSync('src/HomeView.tsx','utf8');
const toast=readFileSync('src/utils/toast.util.ts','utf8');
const gate=readFileSync('scripts/quality-gate.mjs','utf8');
const data=JSON.parse(readFileSync('public/data/data.json','utf8'));
describe('3.5.6 initiatives',()=>{
 it('custom strip two-line no overlap, toast bottom',()=>{
  expect(home).toContain("overflowWrap: 'anywhere'");
  expect(home).toContain("position: 'bottom'");
  expect(home).toContain('custom-word-sv');
  expect(toast).toContain('toast-container--bottom');
  expect(gate).toContain('custom356');
 });
 it('mumma corrected and common words added',()=>{
  expect(data.find((r:any[])=>r[2]==='Mumma')[3]).toContain('مشروب');
  expect(data.find((r:any[])=>r[2]==='Mumie')[3]).toBe('مومياء');
  for(const w of ['laddare','elbil','app','barnvagn','avboka','glutenfri']) expect(data.some((r:any[])=>r[2]===w)).toBe(true);
  expect(data.length).toBeGreaterThanOrEqual(38250);
 });
 it('ai stays honest no key no payment',()=>{
  expect(home).toContain('سقف كلفة توافق عليه');
  expect(home).not.toContain('api.openai.com');
 });
 it('sort follows search language, manual override stays',()=>{
  expect(home).toContain('effectiveSort');
  expect(home).toContain('تلقائي حسب لغة البحث');
  expect(home).toContain('snabba_sort_manual');
  expect(gate).toContain('sort356');
 });
});
