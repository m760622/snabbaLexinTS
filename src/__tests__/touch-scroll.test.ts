import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import { isDrag, DRAG_THRESHOLD_PX } from '../utils/touch-scroll-guard';

// تمرير اللمس 3.1.9: قاعدة عالمية في unblock_me.css
// (* { touch-action: none }) تسرّبت لحزمة CSS كلها، فالعناصر الداخلية
// في الصفوف والبطاقات التقطت السحب ومنعت التمرير وفعّلت الضغط.
describe('touch scroll (3.1.9)', () => {
  it('no global * rule disables touch-action in bundled css', () => {
    for (const f of fs.readdirSync(path.resolve('assets/css'))) {
      if (!f.endsWith('.css')) continue;
      const css = fs.readFileSync(path.resolve('assets/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const m of css.matchAll(/^\*\s*\{([^}]*)\}/gm)) {
        expect(m[1], f).not.toContain('touch-action: none');
        expect(m[1], f).not.toContain('touch-action:none');
      }
    }
  });


  it('no unscoped global * rule in any bundled css (3.2.0)', () => {
    for (const f of fs.readdirSync(path.resolve('assets/css'))) {
      if (!f.endsWith('.css')) continue;
      const css = fs.readFileSync(path.resolve('assets/css', f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
      for (const m of css.matchAll(/(?:^|[,{}\n])\s*(\*(?:::before|::after)?)\s*[,{]/gm)) {
        throw new Error(f + ': unscoped global selector ' + m[1]);
      }
    }
    const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
    // روابط index.html يضمّنها Vite فعلاً؛ الميتة حُذفت وبقيت الحية الخمسة فقط
    const links = [...html.matchAll(/assets\/css\/([\w.-]+\.css)/g)].map(m => m[1]).sort();
    expect(links).toEqual(['mobile-enhancements.css', 'premium-v2.css', 'search-cards.css', 'settings.css', 'style.css']);
    for (const dead of ['details-premium.css', 'fill_blank.css', 'focus-mode.css', 'icons.css', 'listening.css', 'onboarding.css', 'temp_css.css']) {
      expect(fs.existsSync(path.resolve('assets/css', dead)), dead).toBe(false);
    }
  });

  it('unblock board keeps touch-action none, scoped to the board', () => {
    const css = fs.readFileSync(path.resolve('assets/css/unblock_me.css'), 'utf8');
    expect(css).toContain('#board, #board *');
  });

  it('rows and cards inside scrollers allow vertical pan', () => {
    const css = fs.readFileSync(path.resolve('assets/css/games-theme.css'), 'utf8');
    expect(css).toContain('touch-scroll-guard');
    expect(css).toContain('.settings-scroll-area button');
    expect(css).toContain('touch-action: pan-y !important');
    const main = fs.readFileSync(path.resolve('src/main-react.tsx'), 'utf8');
    expect(main).toContain('installTouchScrollGuard()');
  });

  it('iOS marketing version matches package version', () => {
    const pkg = JSON.parse(fs.readFileSync(path.resolve('package.json'), 'utf8'));
    const pbx = fs.readFileSync(path.resolve('ios/App/App.xcodeproj/project.pbxproj'), 'utf8');
    expect(pbx).toContain('MARKETING_VERSION = ' + pkg.version + ';');
  });

  it('drag threshold: short tap activates, vertical drag does not', () => {
    expect(isDrag(100, 400, 102, 405)).toBe(false);
    expect(isDrag(100, 400, 100, 400 - DRAG_THRESHOLD_PX - 40)).toBe(true);
  });
});
