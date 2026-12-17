import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import FullSettings from '../FullSettings';
import React from 'react';

// Mock global objects
global.window.LanguageManager = { setLanguage: vi.fn() };
global.window.SettingsManager = { update: vi.fn() };

describe('FullSettings Component', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    document.documentElement.removeAttribute('data-theme');
  });

  it('renders correctly with title', () => {
    render(<FullSettings />);
    expect(screen.getByText(/Inställningar/i)).toBeInTheDocument();
    // زر التبديل النهاري/الداكن ظاهر دائماً أعلى الإعدادات دون فتح أي قسم
    expect(screen.getByRole('button', { name: /Ljust/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mörkt/i })).toBeInTheDocument();
  });

  it('toggles section when clicked', () => {
    render(<FullSettings />);
    // Initial section expanded is 'general' - language buttons are bilingual
    expect(screen.getByRole('button', { name: /Svenska · السويدية/ })).toBeInTheDocument();

    // Expand 'Appearance' via its real button header
    const appearanceHeader = screen.getByRole('button', { name: /Utseende · المظهر/ });
    expect(appearanceHeader).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(appearanceHeader);
    expect(screen.getByRole('button', { name: /Utseende · المظهر/ })).toHaveAttribute('aria-expanded', 'true');

    expect(screen.getByText(/Mobilvy/i)).toBeInTheDocument();
  });

  it('changes language when button clicked', () => {
    render(<FullSettings />);
    // Language buttons carry flag + bilingual text
    const swedishBtn = screen.getByRole('button', { name: /Svenska · السويدية/ });
    fireEvent.click(swedishBtn);

    expect(localStorage.getItem('appLanguage')).toBe('sv');
  });

  it('toggles dark/light via the prominent segmented button', () => {
    render(<FullSettings />);
    const darkBtn = screen.getByRole('button', { name: /Mörkt/i });
    const lightBtn = screen.getByRole('button', { name: /Ljust/i });

    fireEvent.click(darkBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('theme')).toBe('dark');
    expect(JSON.parse(localStorage.getItem('userSettings')).darkMode).toBe(true);
    expect(darkBtn).toHaveAttribute('aria-pressed', 'true');
    expect(lightBtn).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(lightBtn);
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('theme')).toBe('light');
    expect(JSON.parse(localStorage.getItem('userSettings')).darkMode).toBe(false);
    expect(lightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(darkBtn).toHaveAttribute('aria-pressed', 'false');
  });
});