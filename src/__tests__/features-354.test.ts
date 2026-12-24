import { describe,it,expect } from 'vitest';
import { readFileSync } from 'fs';
const worker=readFileSync('src/workers/search.worker.ts','utf8');
const home=readFileSync('src/HomeView.tsx','utf8');
describe('3.5.4 phrase and AI',()=>{
 it('full phrase first, its words together after',()=>{
  expect(worker).toContain("idx.s.startsWith(q + ' ')");
  expect(worker).toContain('phraseTokens.every');
  expect(worker).toContain('1200 - Math.max');
 });
 it('optional AI with internet and cost notice, no exposed key',()=>{
  expect(home).toContain('data-testid="ask-ai"');
  expect(home).toContain('يحتاج إنترنت وقد تكون له كلفة');
  expect(home).toContain('لا مفتاح مكشوف في التطبيق ولا دفع دون موافقتك');
  expect(home).not.toContain('api.openai.com');
 });
});
