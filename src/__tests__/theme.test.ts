import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ThemeManager } from '../utils/utils';

describe('ThemeManager light/dark', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.body.className = '';
  });

  it('defaults to light when no saved choice', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: false, addEventListener: vi.fn(),
    }));
    ThemeManager.init();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(document.body.classList.contains('dark-mode')).toBe(false);
  });

  it('defaults to light even when system is dark', () => {
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true, addEventListener: vi.fn(),
    }));
    ThemeManager.init();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });

  it('saved dark choice stays dark', () => {
    localStorage.setItem('theme', 'dark');
    ThemeManager.init();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.body.classList.contains('dark-mode')).toBe(true);
  });

  it('saved manual choice wins over system', () => {
    localStorage.setItem('theme', 'light');
    vi.stubGlobal('matchMedia', vi.fn().mockReturnValue({
      matches: true, addEventListener: vi.fn(),
    }));
    ThemeManager.init();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
  });
});
