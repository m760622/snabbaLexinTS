import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import path from 'path';
import { FavoritesManager } from '../services/favorites.service';
import { mistakesManager } from '../services/mistakes.service';

// Stage 3 (3.1.5): home entries for favorites/mistakes with real
// counters. Nothing may be seeded: a clean user sees 0 and 0.
describe('favorites & mistakes counters are real, never seeded', () => {
  beforeEach(() => {
    FavoritesManager.getAll().forEach(id => FavoritesManager.remove(id));
    mistakesManager.clearAll();
    localStorage.clear();
  });

  it('clean state is zero favorites and zero mistakes', () => {
    expect(FavoritesManager.count()).toBe(0);
    expect(mistakesManager.getMistakeCount()).toBe(0);
    expect(localStorage.getItem('favorites')).toBeNull();
  });

  it('adding and removing a favorite moves the counter and notifies', () => {
    const seen: boolean[] = [];
    const off = FavoritesManager.onChange((_id, isFav) => seen.push(isFav));
    FavoritesManager.add('42');
    expect(FavoritesManager.count()).toBe(1);
    expect(JSON.parse(localStorage.getItem('favorites') || '[]')).toEqual(['42']);
    FavoritesManager.remove('42');
    expect(FavoritesManager.count()).toBe(0);
    expect(seen).toEqual([true, false]);
    off();
  });

  it('adding and learning a mistake moves the counter and notifies', () => {
    const counts: number[] = [];
    const off = mistakesManager.onChange(c => counts.push(c));
    mistakesManager.addMistake({ word: 'hus', translation: 'بيت', game: 'quiz' });
    expect(mistakesManager.getMistakeCount()).toBe(1);
    expect(mistakesManager.getMistakes()[0].word).toBe('hus');
    mistakesManager.markAsLearned('hus');
    expect(mistakesManager.getMistakeCount()).toBe(0);
    expect(counts).toEqual([1, 0]);
    off();
  });

  it('home has both entries with counters and both lists have empty states', () => {
    const home = fs.readFileSync(path.resolve('src/HomeView.tsx'), 'utf8');
    const mistakes = fs.readFileSync(path.resolve('src/MistakesView.tsx'), 'utf8');
    expect(home).toContain('home-favorites-entry');
    expect(home).toContain('home-mistakes-entry');
    expect(home).toContain('favorites-empty');
    expect(home).toContain('مفضلتي');
    expect(home).toContain('Mina favoriter');
    expect(home).toContain('أخطائي');
    expect(home).toContain('Mina fel');
    expect(mistakes).toContain('mistakes-empty');
    // full list, not a 5-item preview
    expect(mistakes).not.toContain('slice(0, 5)');
    // no hardcoded dark card that breaks the light theme
    expect(mistakes).not.toContain('rgba(28, 28, 30');
  });

  it('no code seeds favorites or mistakes', () => {
    const srcDir = path.resolve('src');
    const files: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach(e => {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f); else if (/\.(ts|tsx)$/.test(e.name)) files.push(f);
    });
    walk(srcDir);
    for (const f of files) {
      if (f.includes('__tests__')) continue;
      const s = fs.readFileSync(f, 'utf8');
      expect(s, f).not.toMatch(/localStorage\.setItem\('(favorites|snabbalexin_mistakes)'/);
    }
  });
});
