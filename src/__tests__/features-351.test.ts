import { describe, it, expect } from 'vitest';
import { readFileSync } from 'fs';
const css = readFileSync('assets/css/design-system.css','utf8');
const home = readFileSync('src/HomeView.tsx','utf8');
describe('3.5.2 smart row', () => {
  it('card 52px one row fav 22 no speaker', () => {
    expect(css).toContain('height:52px !important');
    expect(css).toContain('flex-direction:row !important');
    expect(css).toContain('width:22px !important');
    const compact = home.slice(home.indexOf("density === 'compact'"), home.indexOf('result-row-comfortable'));
    expect(compact).not.toContain('🔊');
    expect(compact).toContain('fav-star');
  });
});
