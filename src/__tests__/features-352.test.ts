import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
import { conjugationRows } from '../utils/conjugation.util';
const d=readFileSync('src/DetailsView.tsx','utf8');
const css=readFileSync('assets/css/design-system.css','utf8');
describe('3.5.2 details',()=>{
 it('arrow right, share standard, gold heart, labels 44',()=>{
  expect(d).toContain('M5 12h14'); expect(d).toContain('M12 15V4');
  expect(d).toContain('#f2b705'); expect(d.slice(d.indexOf('details-topbar'),d.indexOf('details-hero'))).not.toContain('#ef4444');
  expect(d).toContain("height: '44px'"); expect(d).toContain('مشاركة</span>');
 });
 it('unrelated form hidden, generic meaning hidden, dock flush',()=>{
  expect(conjugationRows('HBTQ.','Sexuell upphetsning','Sexologi.')).toEqual([]);
  expect(d).toContain("startsWith('مصطلح متعلق')");
  expect(css).toContain('.app-dock-wrap{bottom:0 !important');
 });
});
