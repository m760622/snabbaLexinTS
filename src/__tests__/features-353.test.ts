import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const home=readFileSync('src/HomeView.tsx','utf8');
const css=readFileSync('assets/css/design-system.css','utf8');
const gate=readFileSync('scripts/quality-gate.mjs','utf8');
describe('3.5.3 truncation',()=>{
 it('no phrase badge in rows, shrink before clip',()=>{
  expect(home).not.toContain('عبارة كاملة');
  expect(home).toContain("svLen > 34 ? '0.72rem'");
  expect(home).toContain("searchTerm.length > 20 ? '0.86rem'");
  expect(css).toContain('3.5.3 truncation fix');
  expect(css).toContain('max-height:none !important');
 });
 it('gate measures real clipping',()=>{
  expect(gate).toContain('trunc353');
  expect(gate).toContain('trunc353.clipped !== 0');
  expect(gate).toContain('trunc353.maxArLines > 2');
 });
});
