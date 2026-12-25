import React, { useMemo } from 'react';
import { lessonsData } from '../learn/lessonsData';
import { levelLabel } from '../utils/bilingual';
import { dueCount } from '../services/srs.service';
import { TTSManager } from '../services/tts.service';
import { buildWordCardImage } from '../DetailsView';
import { FavoritesManager } from '../services/favorites.service';
import { DIALECT_TERMS } from '../data/dialectData';

/** نوع الكلمة بالعربية رقاقة بجانب الترجمة (3.4.2 بصورة محمد): صفة لا Adjektiv وحيداً يساراً. */
export const arabicTypeLabel = (type: string): string => {
    const s = String(type || '').toLowerCase();
    if (s.includes('adj')) return 'صفة';
    if (s.includes('verb')) return 'فعل';
    if (s.includes('subst') || s.includes('noun')) return 'اسم';
    if (s.includes('adv')) return 'ظرف';
    if (s.includes('prep')) return 'حرف جر';
    if (s.includes('pron')) return 'ضمير';
    if (s.includes('konj') || s.includes('subj')) return 'حرف ربط';
    if (s.includes('interj')) return 'تعجب';
    if (s.includes('räkn') || s.includes('numer')) return 'عدد';
    return 'كلمة';
};
/** رئيسية حية: كلمة اليوم (حتمية بالتاريخ) وأكمل درسك، دون ازدحام. */
/** كلمة يوم محدد حتمياً بالتاريخ من القاموس نفسه، مع جملة مثالها إن وُجدت. */
export const dailyWordForDay = (data: any[][], day: number) => {
    if (!data.length) return null;
    for (let i = 0; i < data.length; i++) {
        const row = data[(day * 7919 + i * 104729) % data.length];
        if (row && row[2] && row[3] && /^[A-Za-zÅÄÖåäö-]{3,14}$/.test(String(row[2]).trim())) {
            return { swedish: String(row[2]).trim(), arabic: String(row[3]).trim(), type: String(row[1] || ''),
                     exampleSv: String(row[7] || '').trim(), exampleAr: String(row[8] || '').trim() };
        }
    }
    return null;
};
/** كلمات الأسبوع السبع: اليوم وستة أيام قبله، حتمية بالتاريخ (3.3.7). */
export const weeklyWords = (data: any[][], today: number = Math.floor(Date.now() / 86400000)) =>
    Array.from({ length: 7 }, (_, i) => dailyWordForDay(data, today - 6 + i)).filter(Boolean) as Array<{ swedish: string; arabic: string; type: string; exampleSv: string; exampleAr: string }>;
/** سطور بطاقة صورة كلمات الأسبوع (3.3.7). */
export const weeklyCardLines = (words: Array<{ swedish: string; arabic: string }>): string[] =>
    ['Veckans ord · كلمات الأسبوع', ...words.map(w => `${w.swedish} · ${w.arabic}`), 'SnabbaLexin · قاموس سويدي عربي'];
/** رسم كلمات الأسبوع السبع بطاقة صورة PNG واحدة تُشارك مرة واحدة، بلا بنفسجي. */
export async function buildWeeklyCardImage(words: Array<{ swedish: string; arabic: string }>): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#0d4d73'); grad.addColorStop(1, '#1b7fb8');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(60, 110, 960, 1130, 48); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#0d4d73'; ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText('📅 Veckans ord', 540, 225, 880);
    ctx.direction = 'rtl'; ctx.fillStyle = '#134e4a'; ctx.font = '700 56px system-ui, sans-serif';
    ctx.fillText('كلمات الأسبوع', 540, 305, 880);
    ctx.direction = 'ltr';
    words.forEach((w, i) => {
        const y = 430 + i * 110;
        ctx.textAlign = 'left'; ctx.fillStyle = '#0d4d73'; ctx.font = '800 52px system-ui, sans-serif';
        ctx.fillText(w.swedish, 130, y, 440);
        ctx.textAlign = 'right'; ctx.direction = 'rtl'; ctx.fillStyle = '#334155'; ctx.font = '600 50px system-ui, sans-serif';
        ctx.fillText(w.arabic, 950, y, 440);
        ctx.direction = 'ltr';
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '800 42px system-ui, sans-serif';
    ctx.fillText('SnabbaLexin · قاموس سويدي عربي', 540, 1305, 940);
    return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
}

/** مفضلة الأسبوع: حتى سبع كلمات من المفضلة بتناوب أسبوعي حتمي من القاموس نفسه (3.3.8). */
export const weeklyFavorites = (data: any[][], favIds: string[], today: number = Math.floor(Date.now() / 86400000)) => {
    const byId = new Map(data.map(r => [String(r[0]), r]));
    const words = [...new Set(favIds)].map(id => byId.get(String(id))).filter(Boolean)
        .map(r => ({ swedish: String(r![2]).trim(), arabic: String(r![3]).trim(), type: String(r![1] || '') }));
    if (!words.length) return words;
    const week = Math.floor(today / 7);
    const start = (week * 7) % words.length;
    return Array.from({ length: Math.min(7, words.length) }, (_, i) => words[(start + i) % words.length]);
};
export const favWeeklyCategory = (words: Array<{ type?: string }>): string => {
    const counts = new Map<string, number>();
    for (const w of words) {
        const t = String(w.type || '').toLowerCase();
        const ar = t.includes('verb') ? 'أفعال' : t.includes('adj') ? 'صفات' : t.includes('subst') || t.includes('noun') ? 'أسماء' : 'كلمات';
        counts.set(ar, (counts.get(ar) || 0) + 1);
    }
    return [...counts.entries()].map(([k, n]) => `${k} ${n}`).join(' · ') || 'كلمات';
};
export const favWeeklyCardLines = (words: Array<{ swedish: string; arabic: string; type?: string }>): string[] =>
    ['Veckans favoriter · مفضلة الأسبوع', `التصنيف: ${favWeeklyCategory(words)}`, ...words.map(w => `${w.swedish} · ${w.arabic}`), 'SnabbaLexin · قاموس سويدي عربي'];
/** عبارة إسلامية مختارة حتمياً بالتاريخ من الطبقة المنسّقة (3.3.8). */
export const islamicPhraseForDay = (today: number = Math.floor(Date.now() / 86400000)) => {
    const list = DIALECT_TERMS.filter(t => t.kind === 'islamic');
    return list.length ? list[Math.abs(today * 31) % list.length] : null;
};
export const islamicCardLines = (p: { term: string; meaningAr: string; swedishApprox: string }): string[] =>
    ['عبارة إسلامية', p.term, p.meaningAr, p.swedishApprox, 'المقابل السويدي تقريبي · SnabbaLexin'];
/** رسم سطور بطاقة صورة عامة تُشارك مرة واحدة، بلا بنفسجي (3.3.8). */
export async function buildLinesCardImage(titleSv: string, titleAr: string, lines: string[]): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#0d4d73'); grad.addColorStop(1, '#1b7fb8');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(60, 110, 960, 1130, 48); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#0d4d73'; ctx.font = '800 58px system-ui, sans-serif';
    ctx.fillText(titleSv, 540, 225, 880);
    ctx.direction = 'rtl'; ctx.fillStyle = '#134e4a'; ctx.font = '700 54px system-ui, sans-serif';
    ctx.fillText(titleAr, 540, 305, 880);
    const step = Math.min(110, Math.floor(760 / Math.max(1, lines.length)));
    lines.forEach((line, i) => {
        const y = 430 + i * step;
        const ar = /[\u0600-\u06FF]/.test(line);
        ctx.direction = ar ? 'rtl' : 'ltr'; ctx.textAlign = 'center';
        ctx.fillStyle = '#134e4a'; ctx.font = `700 ${lines.length > 5 ? 46 : 42}px system-ui, sans-serif`;
        ctx.fillText(line, 540, y, 880);
    });
    ctx.direction = 'ltr'; ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '800 42px system-ui, sans-serif';
    ctx.fillText('SnabbaLexin · قاموس سويدي عربي', 540, 1305, 940);
    return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
}
/** سطور بطاقة صورة نتائج بحث مرتبة (3.4.1): أول سبع نتائج بترتيبها الحالي. */
export const resultsCardLines = (query: string, sortLabel: string, results: Array<{ swedish?: string; arabic?: string }>): string[] =>
    [`نتائج «${query}» · ترتيب: ${sortLabel}`, ...results.slice(0, 7).map(r => `${r.swedish || ''} · ${r.arabic || ''}`), 'SnabbaLexin · قاموس سويدي عربي'];
const shareCardFile = async (blob: Blob | null, name: string, title: string, text: string) => {
    if (!blob) return;
    const file = new File([blob], name, { type: 'image/png' });
    try {
        if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
            await (navigator as any).share({ title, text, files: [file] });
        } else {
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
            setTimeout(() => URL.revokeObjectURL(url), 4000);
        }
    } catch { /* ألغى المستخدم المشاركة */ }
};

export const HomeExtras: React.FC<{ onOpenLearn: () => void; onOpenStudy: () => void; onOpenIslamic?: () => void; onSearch: (w: string) => void; onOpenGoogleAi?: () => void }> = ({ onOpenLearn, onOpenStudy, onOpenIslamic, onSearch, onOpenGoogleAi }) => {
    const word = useMemo(() => dailyWordForDay((window as any).dictionaryData || [], Math.floor(Date.now() / 86400000)), []);
    const week = useMemo(() => weeklyWords((window as any).dictionaryData || []), []);
    const favWeek = useMemo(() => weeklyFavorites((window as any).dictionaryData || [], FavoritesManager.getAll()), []);
    const islamicPhrase = useMemo(() => islamicPhraseForDay(), []);

    const due = useMemo(() => { try { return dueCount(); } catch { return 0; } }, []);

    const nextLesson = useMemo(() => {
        let done: string[] = [];
        try { done = JSON.parse(localStorage.getItem('learn_completed') || '[]'); } catch { /* ignore */ }
        return lessonsData.find(l => !done.includes(l.id)) || lessonsData[0];
    }, []);

    const card: React.CSSProperties = {
        background: 'var(--bg-glass)', border: '1px solid var(--glass-border)',
        borderRadius: '18px', padding: '12px 16px', margin: '0 0 10px', cursor: 'pointer',
        color: 'var(--text-main)', textAlign: 'left', width: '100%', boxSizing: 'border-box', display: 'block'
    };

    // بطاقة صورة لكلمة اليوم تُشارك بجانب النص (3.3.6)
    const shareDailyWordImage = async () => {
        if (!word) return;
        const blob = await buildWordCardImage(word.swedish, word.arabic, word.type);
        if (!blob) return;
        const file = new File([blob], `snabbalexin-dagens-ord-${word.swedish}.png`, { type: 'image/png' });
        const text = `Dagens ord · كلمة اليوم\n${word.swedish} · ${word.arabic}\nSnabbaLexin · قاموس سويدي عربي`;
        try {
            if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
                await (navigator as any).share({ title: `Dagens ord · كلمة اليوم: ${word.swedish}`, text, files: [file] });
            } else {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
            }
        } catch { /* ألغى المستخدم المشاركة */ }
    };

    // بطاقة صورة أسبوعية بكلمات الأسبوع السبع تُشارك مرة واحدة (3.3.7)
    const shareWeeklyWordsImage = async () => {
        if (week.length !== 7) return;
        const blob = await buildWeeklyCardImage(week);
        if (!blob) return;
        const file = new File([blob], 'snabbalexin-veckans-ord.png', { type: 'image/png' });
        const text = weeklyCardLines(week).join('\n');
        try {
            if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
                await (navigator as any).share({ title: 'Veckans ord · كلمات الأسبوع', text, files: [file] });
            } else {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
            }
        } catch { /* ألغى المستخدم المشاركة */ }
    };

    return (
        <div className="home-extras" style={{ padding: '0 4px' }}>
            {word && (
              <div style={{ position: 'relative' }}>
                <button style={card} data-testid="daily-word" data-example-sv={word.exampleSv} onClick={async () => { onSearch(word.swedish); await Promise.race([TTSManager.speak(word.swedish, 'sv'), new Promise(r => setTimeout(r, 2500))]); await Promise.race([TTSManager.speak(word.arabic, 'ar'), new Promise(r => setTimeout(r, 2500))]); if (word.exampleSv) await TTSManager.speak(word.exampleSv, 'sv'); }} aria-label={`Dagens ord ${word.swedish}, lyssna och öppna · كلمة اليوم ${word.swedish}، استمع وافتح`}>
                    <div dir="rtl" style={{ fontSize: '0.95rem', fontWeight: 800, textAlign: 'right' }}>📝 كلمة اليوم</div>
                    <div dir="rtl" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginTop: '6px' }}>
                        <span dir="ltr" style={{ fontSize: word.swedish.length > 12 ? '1.1rem' : '1.35rem', fontWeight: 800, flexShrink: 0 }}>{word.swedish}</span>
                        <span style={{ display: 'flex', alignItems: 'baseline', gap: '8px', flex: 1, minWidth: 0, justifyContent: 'flex-end' }}>
                            <span data-testid="daily-word-type-ar" style={{ background: 'var(--brand-soft)', color: 'var(--brand-fill)', borderRadius: '999px', padding: '2px 12px', fontSize: '0.82rem', fontWeight: 900, flexShrink: 0 }}>{arabicTypeLabel(word.type)}</span>
                            {/* 3.6.3: ترجمة كلمة اليوم سطران كحد أقصى بخط يصغر مع الطول، بلا قص */}
                            <span dir="rtl" data-testid="daily-word-ar" style={{ fontSize: word.arabic.length > 42 ? '0.88rem' : word.arabic.length > 24 ? '1rem' : '1.25rem', fontWeight: 700, lineHeight: 1.35, minWidth: 0 }}>{word.arabic}</span>
                        </span>
                    </div>
                </button>
                <div dir="rtl" data-testid="home-share-grid" style={{ display: 'flex', gap: '8px', margin: '0 0 10px', flexWrap: 'nowrap' }}>
                <button data-testid="daily-word-share-image" onClick={shareDailyWordImage}
                    aria-label={`Dela dagens ord som bildkort · شارك كلمة اليوم بصورة بطاقة: ${word.swedish} · ${word.arabic}`}
                    style={{ display: 'inline-block', verticalAlign: 'top', width: 'calc(20% - 7px)', minWidth: 0, margin: '0', minHeight: '40px', padding: '4px 2px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', border: '1px solid #1b7fb8', background: 'var(--bg-glass)', color: 'var(--text-main)', boxSizing: 'border-box' }}>
                    🖼️ <span dir="rtl">شاركها</span>
                </button>
                <button data-testid="home-google-ai-open" onClick={onOpenGoogleAi}
                    aria-label="بحث جوجل والذكاء الاصطناعي · Google och AI-sök"
                    style={{ position: 'relative', display: 'inline-block', verticalAlign: 'top', width: 'calc(20% - 7px)', minWidth: 0, margin: '0', minHeight: '48px', padding: '15px 2px 4px', borderRadius: '999px', cursor: 'pointer', fontWeight: 900, fontSize: '0.72rem', letterSpacing: 0, whiteSpace: 'normal', lineHeight: 1.2, overflow: 'hidden', border: '1px solid #1b7fb8', background: '#1b7fb8', color: '#fff', boxSizing: 'border-box' }}>
                    <span data-testid="home-google-ai-new" style={{ position: 'absolute', top: '3px', left: '6px', background: '#f2b705', color: '#0d4d73', borderRadius: '999px', padding: '0 7px', fontSize: '0.58rem', fontWeight: 900, lineHeight: '15px' }}>جديد</span>
                    <span dir="rtl">جوجل وذكاء</span>
                </button>
                {favWeek.length > 0 && (
                <button data-testid="fav-weekly-share-image" onClick={async () => shareCardFile(await buildLinesCardImage('⭐ Veckans favoriter', 'مفضلة الأسبوع', [`التصنيف: ${favWeeklyCategory(favWeek)}`, ...favWeek.map(w => `${w.swedish} · ${w.arabic}`)]), 'snabbalexin-veckans-favoriter.png', 'Veckans favoriter · مفضلة الأسبوع', favWeeklyCardLines(favWeek).join('\n'))}
                    aria-label="Dela veckans favoriter som bildkort · شارك مفضلة الأسبوع بصورة بطاقة"
                    style={{ display: 'inline-block', verticalAlign: 'top', width: 'calc(20% - 7px)', minWidth: 0, margin: '0', minHeight: '40px', padding: '4px 2px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', border: '1px solid #1b7fb8', background: 'var(--bg-glass)', color: 'var(--text-main)', boxSizing: 'border-box' }}>
                    ⭐ <span dir="rtl">مفضلة</span>
                </button>
                )}
                {islamicPhrase && (
                <button data-testid="islamic-phrase-share-image" onClick={async () => shareCardFile(await buildLinesCardImage('Islamiskt uttryck', 'عبارة إسلامية', islamicCardLines(islamicPhrase).slice(1, 4)), 'snabbalexin-islamiskt-uttryck.png', 'عبارة إسلامية', islamicCardLines(islamicPhrase).join('\n'))}
                    aria-label="Dela dagens islamiska uttryck som bildkort · شارك عبارة إسلامية مختارة بصورة بطاقة"
                    style={{ display: 'inline-block', verticalAlign: 'top', width: 'calc(20% - 7px)', minWidth: 0, margin: '0', minHeight: '40px', padding: '4px 2px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', border: '1px solid #1b7fb8', background: 'var(--bg-glass)', color: 'var(--text-main)', boxSizing: 'border-box' }}>
                    🕌 <span dir="rtl">عبارة</span>
                </button>
                )}
                {week.length === 7 && (
                <button data-testid="weekly-words-share-image" onClick={shareWeeklyWordsImage}
                    aria-label={`Dela veckans sju ord som bildkort · شارك كلمات الأسبوع السبع بصورة بطاقة`}
                    style={{ display: 'inline-block', verticalAlign: 'top', width: 'calc(20% - 7px)', minWidth: 0, margin: '0', minHeight: '40px', padding: '4px 2px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, fontSize: '0.72rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', border: '1px solid #1b7fb8', background: 'var(--bg-glass)', color: 'var(--text-main)', boxSizing: 'border-box' }}>
                    📅 <span dir="rtl">الأسبوع</span>
                </button>
                )}
                </div>
              </div>
            )}
            <button style={card} data-testid="review-today" onClick={onOpenStudy}
                aria-label={`Repetera idag: ${due} ord · راجع اليوم: ${due} كلمة مستحقة`}>
                <div dir="rtl" style={{ fontSize: '0.95rem', fontWeight: 800, textAlign: 'right' }}>🔁 راجع اليوم</div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginTop: '6px' }}>
                    <span style={{ fontSize: '1.5rem', fontWeight: 800 }} data-testid="review-today-count">{due}</span>
                    <span dir="rtl" style={{ fontSize: '1rem', fontWeight: 700 }}>
                        {due > 0 ? 'كلمة مستحقة من المفضلة والأخطاء، اضغط للدراسة' : 'لا كلمات مستحقة اليوم، أحسنت'}
                    </span>
                </div>

            </button>
            <button style={card} onClick={onOpenIslamic} data-testid="home-islamic-entry" aria-label="العبارات الإسلامية · Islamiska uttryck">
                <div dir="rtl" style={{ display: 'flex', alignItems: 'baseline', gap: '8px', textAlign: 'right' }}>
                    <span style={{ fontSize: '1rem', fontWeight: 900 }}>🕌 العبارات الإسلامية</span>
                </div>
                <div dir="rtl" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '6px', textAlign: 'right' }}>
                    أذكار ودعوات وتحيات بمعناها ومقابلها السويدي
                </div>
            </button>
            <button style={card} onClick={onOpenStudy} data-testid="home-study-card" aria-label="ادرس مراجعة متباعدة · Studera repetition">
                <div dir="rtl" style={{ display: 'flex', alignItems: 'baseline', gap: '8px', textAlign: 'right' }}>
                    <span style={{ fontSize: '1rem', fontWeight: 900 }}>🎓 ادرس</span>

                </div>
                <div dir="rtl" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '6px', textAlign: 'right' }}>
                    مراجعة متباعدة من المفضلة والأخطاء
                </div>

            </button>
            {nextLesson && (
                <button style={card} onClick={onOpenLearn} data-testid="home-lesson-card" aria-label="أكمل درسك · Fortsätt lektionen">
                    <div dir="rtl" style={{ display: 'flex', alignItems: 'baseline', gap: '8px', textAlign: 'right' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 900 }}>📚 أكمل درسك</span>
    
                    </div>
                    <div dir="ltr" style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '6px', textAlign: 'right' }}>{nextLesson.title}</div>
                    <div dir="rtl" style={{ fontSize: '0.85rem', opacity: 0.8, marginTop: '2px', textAlign: 'right' }}>
                        {nextLesson.sections.length} أقسام · {levelLabel(nextLesson.level).split(' · ').reverse().join(' · ')}
                    </div>
                </button>
            )}
        </div>
    );
};
