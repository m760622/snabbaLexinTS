import React, { useMemo, useState } from 'react';
import { DIALECT_TERMS, normalizeDialect, normalizeSwedish } from '../data/dialectData';
import { TTSManager } from '../services/tts.service';

export const ISLAMIC_CATEGORIES = [
    { key: 'all', ar: 'الكل' },
    { key: 'daily', ar: 'أذكار يومية' },
    { key: 'greetings', ar: 'تحيات' },
    { key: 'dua', ar: 'دعوات' },
    { key: 'occasions', ar: 'مناسبات' },
    { key: 'quranic', ar: 'قرآنية' },
] as const;

const has = (t: string, words: string[]) => words.some(w => t.includes(w));

/** تصنيف حتمي للعبارات الإسلامية في خمسة أقسام، كل عبارة في قسم واحد. */
export function islamicCategory(term: string): string {
    const t = normalizeDialect(term);
    if (has(t, ['استخاره', 'رمضان', 'عيد', 'كل عام', 'حج مبرور', 'عمره مقبوله', 'تقبل الله صيامك', 'تقبل الله طاعتكم', 'تقبل الله منا ومنكم', 'لك صمت', 'ذهب الظما', 'عظم الله اجركم', 'احسن الله عزاءكم', 'شفاك الله', 'لا باس طهور', 'ان يشفيك', 'اذهب الباس', 'لا شفاء الا شفاوك', 'رحمه الله', 'رحمها الله', 'غفر الله له', 'جمعه مباركه', 'ابواب رحمتك', 'اسالك من فضلك', 'اعوذ بالله العظيم وبوجهه'])) return 'occasions';
    if (has(t, ['السلام عليكم', 'وعليكم السلام', 'اهلا وسهلا', 'حياك الله', 'جزاك الله', 'بارك الله فيك', 'بارك الله في عمرك', 'اطال الله عمرك', 'صباح الخير', 'مساء الخير', 'مرحبا'])) return 'greetings';
    if (has(t, ['رب العالمين', 'انا لله وانا اليه راجعون', 'ربنا اتنا', 'حسبنا الله', 'كنت من الظالمين', 'رب اشرح لي صدري', 'احلل عقده', 'رب زدني علما', 'رب هب لي', 'قره اعين', 'للمتقين اماما', 'ظلمنا انفسنا', 'رب اغفر لي ولوالدي', 'سبقونا بالايمان', 'غلا للذين امنوا', 'انك رووف رحيم', 'انت السميع العليم', 'انت التواب الرحيم', 'حسبي الله لا اله الا هو'])) return 'quranic';
    if (has(t, ['اللهم', 'يا حي يا قيوم', 'يا مقلب القلوب', 'ربنا', 'اسالك', 'اعوذ بك', 'اغفر لي', 'ارحمني', 'اهدني', 'ارزقني'])) return 'dua';
    return 'daily';
}

/** مفضلة العبارات الإسلامية المحفوظة (3.3.9): تقرأها شاشة العبارات وتبويب مفضلتي معاً. */
export const ISLAMIC_FAVORITES_KEY = 'snabba_islamic_favorites';
export function getIslamicFavorites(): string[] {
    try { const v = JSON.parse(localStorage.getItem(ISLAMIC_FAVORITES_KEY) || '[]'); return Array.isArray(v) ? v.map(String) : []; } catch { return []; }
}
export function toggleIslamicFavorite(term: string): string[] {
    const cur = getIslamicFavorites();
    const next = cur.includes(term) ? cur.filter(t => t !== term) : [...cur, term];
    try { localStorage.setItem(ISLAMIC_FAVORITES_KEY, JSON.stringify(next)); } catch { /* ignore */ }
    return next;
}

export const IslamicScreen: React.FC<{ focusTerm?: string }> = ({ focusTerm = '' }) => {
    const phrases = useMemo(() => DIALECT_TERMS.filter(t => t.kind === 'islamic'), []);
    const [cat, setCat] = useState('all');
    const [query, setQuery] = useState(focusTerm);
    const [favs, setFavs] = useState<Set<string>>(() => {
        return new Set(getIslamicFavorites());
    });
    const counts = useMemo(() => {
        const c: Record<string, number> = { all: phrases.length };
        for (const p of phrases) { const k = islamicCategory(p.term); c[k] = (c[k] || 0) + 1; }
        return c;
    }, [phrases]);
    const q = normalizeDialect(query);
    const qs = normalizeSwedish(query);
    const visible = phrases.filter(p => (cat === 'all' || islamicCategory(p.term) === cat)
        && (!q || normalizeDialect(p.term).includes(q) || normalizeDialect(p.meaningAr).includes(q) || (qs.length >= 3 && normalizeSwedish(p.swedishApprox).includes(qs))));
    const toggleFav = (term: string) => setFavs(new Set(toggleIslamicFavorite(term)));
    // تذكير عبارة المفضلة يفتح بطاقتها نفسها (3.4.0): بحثها مكتوب وبطاقتها مميزة ومُمرَّرة إليها
    React.useEffect(() => {
        if (!focusTerm) return;
        setQuery(focusTerm);
        const t = setTimeout(() => document.querySelector('[data-testid="islamic-phrase-card"][data-focused="1"]')?.scrollIntoView({ block: 'center' }), 350);
        return () => clearTimeout(t);
    }, [focusTerm]);
    const catAr = (k: string) => ISLAMIC_CATEGORIES.find(c => c.key === k)?.ar || k;
    return (
        <div dir="rtl" data-testid="islamic-screen" style={{ background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '18px', padding: '16px 18px', margin: '0 0 14px', color: 'var(--text-main)', textAlign: 'right', boxSizing: 'border-box' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <div>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900 }}>🕌 العبارات الإسلامية</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>معناها ومقابلها السويدي التقريبي، ليست من Lexin</div>
                </div>
                <span data-testid="islamic-count" style={{ background: 'var(--brand-soft)', color: 'var(--brand-fill)', borderRadius: '14px', padding: '8px 14px', fontWeight: 900, whiteSpace: 'nowrap' }}>{visible.length} عبارة</span>
            </div>
            <input data-testid="islamic-search" type="text" dir="rtl" value={query} onChange={e => setQuery(e.target.value)}
                placeholder="ابحث في العبارات" aria-label="ابحث في العبارات الإسلامية"
                style={{ width: '100%', marginTop: '12px', padding: '13px 16px', borderRadius: '16px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontSize: '1rem', boxSizing: 'border-box', outline: 'none' }} />
            <div data-testid="islamic-categories" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                {ISLAMIC_CATEGORIES.map(c => (
                    <button key={c.key} data-testid={`islamic-cat-${c.key}`} aria-pressed={cat === c.key} onClick={() => setCat(c.key)}
                        style={{ minHeight: '42px', padding: '6px 16px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid var(--brand-fill)', background: cat === c.key ? 'var(--brand-deep)' : 'var(--bg-glass)', color: cat === c.key ? '#fff' : 'var(--text-main)' }}>
                        {c.ar} <span dir="ltr" style={{ opacity: 0.85 }}>{counts[c.key] || 0}</span>
                    </button>
                ))}
            </div>
            <div style={{ marginTop: '12px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {visible.map(p => {
                    const isFav = favs.has(p.term);
                    return (
                        <div key={p.term} data-testid="islamic-phrase-card" data-favorite={isFav ? '1' : '0'} data-focused={focusTerm && p.term === focusTerm ? '1' : '0'}
                            style={{ background: focusTerm && p.term === focusTerm ? 'rgba(27,127,184,0.18)' : isFav ? 'rgba(245,158,11,0.16)' : 'var(--surface-secondary)', border: `2px solid ${focusTerm && p.term === focusTerm ? '#1b7fb8' : isFav ? '#f59e0b' : 'var(--glass-border)'}`, borderRadius: '16px', padding: '12px 14px', boxSizing: 'border-box' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                                <span style={{ background: '#fef3c7', color: '#92400e', borderRadius: '999px', padding: '2px 10px', fontSize: '0.78rem', fontWeight: 800 }}>{catAr(islamicCategory(p.term))}</span>
                                {isFav && <span data-testid="islamic-favorite-badge" style={{ background: '#92400e', color: '#fff', borderRadius: '999px', padding: '2px 10px', fontSize: '0.78rem', fontWeight: 800 }}>⭐ في مفضلتي</span>}
                            </div>
                            <div style={{ fontSize: '1.15rem', fontWeight: 900, marginTop: '6px' }}>{p.term}</div>
                            <div style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginTop: '2px' }}>{p.meaningAr}</div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '8px', flexWrap: 'wrap' }}>
                                <button data-testid="islamic-listen" aria-label={`استمع: ${p.term}`} onClick={() => TTSManager.speak(p.term, 'ar')}
                                    style={{ minHeight: '40px', padding: '6px 16px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid var(--brand-fill)', background: 'var(--brand-soft)', color: 'var(--brand-deep)' }}>🔊 استمع</button>
                                <button data-testid="islamic-fav-star" aria-pressed={isFav} aria-label={isFav ? 'في مفضلتي، اضغط للإزالة' : 'أضف إلى مفضلتي'} onClick={() => toggleFav(p.term)}
                                    style={{ minWidth: '44px', minHeight: '40px', borderRadius: '999px', cursor: 'pointer', fontSize: '1.15rem', border: `1px solid ${isFav ? '#f59e0b' : 'var(--glass-border)'}`, background: isFav ? '#fef3c7' : 'var(--bg-glass)', color: isFav ? '#d97706' : '#8a9a92' }}>{isFav ? '★' : '☆'}</button>
                                <span style={{ fontSize: '0.85rem' }}>تقريبياً <span dir="ltr" style={{ color: 'var(--brand-fill)', fontWeight: 700 }}>{p.swedishApprox}</span></span>
                            </div>
                        </div>
                    );
                })}
                {visible.length === 0 && <div data-testid="islamic-empty" style={{ textAlign: 'center', padding: '24px', fontWeight: 700 }}>لا عبارات مطابقة</div>}
            </div>
        </div>
    );
};
