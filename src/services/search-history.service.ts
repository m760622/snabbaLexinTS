
import { AppConfig } from '../config';

export class SearchHistoryManager {
    private static readonly MAX_ITEMS = 8;
    private static readonly STORAGE_KEY = AppConfig.STORAGE_KEYS.SEARCH_HISTORY || 'searchHistory';

    /**
     * Add a query to history
     * Moves to top if already exists. Limits to MAX_ITEMS.
     */
    static add(query: string): void {
        const trimmed = query.trim();
        if (!trimmed) return;

        const history = this.get();

        // Remove existing to avoid duplicates (and move to top)
        const filtered = history.filter(q => q.toLowerCase() !== trimmed.toLowerCase());

        // Add to front
        filtered.unshift(trimmed);

        // Limit
        const final = filtered.slice(0, this.MAX_ITEMS);

        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(final));
    }

    /**
     * Get recent searches
     */
    static get(): string[] {
        try {
            const json = localStorage.getItem(this.STORAGE_KEY);
            const raw: string[] = json ? JSON.parse(json) : [];
            // حذف تكرار قديم بلا حساسية لحالة الأحرف (betvingare/Betvingar واحدة)
            const seen = new Set<string>();
            // دمج المكرر باختلاف حالة الأحرف وصيغة التصريف (3.4.0):
            // Betvingar وbetvingare عملية واحدة، وأحدثهما يبقى.
            const keyOf = (q: string) => {
                let k = String(q).trim().toLowerCase();
                if (k.length > 6) k = k.replace(/(are|ar|er|or|en|et|a|e|r)$/, '');
                return k;
            };
            return raw.filter(q => { const k = keyOf(String(q)); if (!k || seen.has(k)) return false; seen.add(k); return true; }).slice(0, this.MAX_ITEMS);
        } catch (e) {
            console.error('Failed to load search history', e);
            return [];
        }
    }

    /** Remove one query (case-insensitive). */
    static remove(query: string): void {
        const k = query.trim().toLowerCase();
        localStorage.setItem(this.STORAGE_KEY, JSON.stringify(this.get().filter(q => q.toLowerCase() !== k)));
    }

    /**
     * Clear history
     */
    static clear(): void {
        localStorage.removeItem(this.STORAGE_KEY);
    }
}
