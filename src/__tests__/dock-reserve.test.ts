import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';

// تمرير 3.1.8: درس هاتف محمد — تعريف --dock-height للجوال كان في
// style.css غير المضمّنة في البناء، فانهار حجز الشريط واختفى آخر
// المحتوى خلفه. التعريف يجب أن يعيش في ملف CSS مستورد فعلاً.
const ipad = fs.readFileSync(path.resolve('assets/css/ipad.css'), 'utf8');
const main = fs.readFileSync(path.resolve('src/main-react.tsx'), 'utf8');
const home = fs.readFileSync(path.resolve('src/HomeView.tsx'), 'utf8');

describe('dock reserve (3.1.8)', () => {
  it('base --dock-height defined outside any media query in bundled css', () => {
    const base = ipad.split('@media')[0];
    expect(base).toContain('--dock-height: calc(96px + env(safe-area-inset-bottom, 0px) * 0.3)');
    expect(main).toContain("import '../assets/css/ipad.css'");
  });

  it('HomeView reserve has a fallback so it can never collapse to 0', () => {
    expect(home).toContain(
      "marginBottom: 'var(--dock-height, calc(96px + env(safe-area-inset-bottom, 0px) * 0.3))'"
    );
  });
});
