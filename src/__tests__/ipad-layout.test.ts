import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// آيباد 3.1.7: التخطيط الواسع من 768px فقط، والجوال لا يتغير.
const css = fs.readFileSync(path.resolve('assets/css/ipad.css'), 'utf8');
const main = fs.readFileSync(path.resolve('src/main-react.tsx'), 'utf8');
const home = fs.readFileSync(path.resolve('src/HomeView.tsx'), 'utf8');

describe('iPad layout (3.1.7)', () => {
  it('every rule lives inside a min-width media query (phone untouched)', () => {
    const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
    // احذف كتل @media المتوازنة الأقواس، يجب ألا يبقى شيء خارجها
    let rest = noComments;
    for (;;) {
      const i = rest.indexOf('@media');
      if (i < 0) break;
      let depth = 0; let j = rest.indexOf('{', i);
      for (; j < rest.length; j++) {
        if (rest[j] === '{') depth++;
        if (rest[j] === '}' && --depth === 0) break;
      }
      rest = rest.slice(0, i) + rest.slice(j + 1);
    }
    // الاستثناء الوحيد: حجز الشريط السفلي الأساسي لكل العروض (3.1.8)
    expect(rest).toContain('--dock-height: calc(87px + env(safe-area-inset-bottom, 0px) * 0.3)');
    expect(rest.replace(/:root\s*\{[^}]*\}/, '').trim()).toBe('');
    expect(css).toContain('@media (min-width: 768px)');
    expect(css).toContain('@media (min-width: 1024px)');
  });

  it('two/three columns and a wider dock, no violet', () => {
    expect(css).toContain('.results-grid');
    expect(css).toContain('repeat(3, minmax(0, 1fr))');
    expect(css).toContain('.games-view-grid');
    expect(css).toContain('.lessons-grid');
    expect(css).toContain('.settings-scroll-area');
    expect(css).toContain('min(640px');
    expect(css.toLowerCase()).not.toMatch(/#8b5cf6|#a855f7|#7c3aed|#6366f1|#d946ef|purple|violet/);
  });

  it('ipad.css loads last and HomeView carries the hooks', () => {
    expect(main.indexOf('games-theme.css')).toBeLessThan(main.indexOf('ipad.css'));
    for (const hook of ['app-shell', 'app-scroll', 'home-sections', 'results-grid', 'app-dock', 'app-dock-item'])
      expect(home).toContain(hook);
  });
});
