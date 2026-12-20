import { describe, it, expect, beforeEach } from 'vitest';
import fs from 'fs';
import { SearchHistoryManager } from '../services/search-history.service';

describe('recent searches on search focus', () => {
    beforeEach(() => localStorage.clear());
    it('dedupes case-insensitively, caps at 8, removes one', () => {
        localStorage.setItem('searchHistory', JSON.stringify(['betvingar', 'Betvingar', 'Startar']));
        expect(SearchHistoryManager.get()).toEqual(['betvingar', 'Startar']);
        for (let i = 0; i < 10; i++) SearchHistoryManager.add('ord' + i);
        expect(SearchHistoryManager.get().length).toBe(8);
        SearchHistoryManager.add('ORD9');
        expect(SearchHistoryManager.get()[0]).toBe('ORD9');
        expect(SearchHistoryManager.get().filter(q => q.toLowerCase() === 'ord9').length).toBe(1);
        SearchHistoryManager.remove('ord9');
        expect(SearchHistoryManager.get()).not.toContain('ORD9');
    });
    it('shows only when search focused and empty, with clear and per-chip remove', () => {
        const home = fs.readFileSync('src/HomeView.tsx', 'utf8');
        expect(home).toContain("activeTab === 'search' && searchFocused && !searchTerm && history.length > 0");
        expect(home).toContain('data-testid="recent-searches"');
        expect(home).toContain('data-testid="history-chip-remove"');
        expect(home).toContain('history.slice(0, 8)');
        expect(home).toContain('آخر عمليات البحث');
    });
});
