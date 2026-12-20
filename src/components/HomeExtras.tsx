import React, { useMemo } from 'react';
import { lessonsData } from '../learn/lessonsData';
import { levelLabel } from '../utils/bilingual';
import { dueCount } from '../services/srs.service';
import { SituationLists } from './SituationLists';
import { TTSManager } from '../services/tts.service';
import { buildWordCardImage } from '../DetailsView';

/** رئيسية حية: كلمة اليوم (حتمية بالتاريخ) وأكمل درسك، دون ازدحام. */
export const HomeExtras: React.FC<{ onOpenLearn: () => void; onOpenStudy: () => void; onSearch: (w: string) => void }> = ({ onOpenLearn, onOpenStudy, onSearch }) => {
    const word = useMemo(() => {
        const data: any[][] = (window as any).dictionaryData || [];
        if (!data.length) return null;
        const day = Math.floor(Date.now() / 86400000);
        // اختر كلمة نظيفة: سويدية قصيرة وترجمة عربية موجودة
        for (let i = 0; i < data.length; i++) {
            const row = data[(day * 7919 + i * 104729) % data.length];
            if (row && row[2] && row[3] && /^[A-Za-zÅÄÖåäö-]{3,14}$/.test(String(row[2]).trim())) {
                return { swedish: String(row[2]).trim(), arabic: String(row[3]).trim(), type: String(row[1] || '') };
            }
        }
        return null;
    }, []);

    const due = useMemo(() => { try { return dueCount(); } catch { return 0; } }, []);

    const nextLesson = useMemo(() => {
        let done: string[] = [];
        try { done = JSON.parse(localStorage.getItem('learn_completed') || '[]'); } catch { /* ignore */ }
        return lessonsData.find(l => !done.includes(l.id)) || lessonsData[0];
    }, []);

    const card: React.CSSProperties = {
        background: 'var(--bg-glass)', border: '1px solid var(--glass-border)',
        borderRadius: '18px', padding: '16px 18px', margin: '0 0 14px', cursor: 'pointer',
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

    return (
        <div className="home-extras" style={{ padding: '0 4px' }}>
            {word && (
              <div style={{ position: 'relative' }}>
                <button style={card} data-testid="daily-word" onClick={async () => { onSearch(word.swedish); await Promise.race([TTSManager.speak(word.swedish, 'sv'), new Promise(r => setTimeout(r, 2500))]); await TTSManager.speak(word.arabic, 'ar'); }} aria-label={`Dagens ord ${word.swedish}, lyssna och öppna · كلمة اليوم ${word.swedish}، استمع وافتح`}>
                    <div style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>
                        📝 DAGENS ORD</div><div dir="rtl" style={{ fontSize: '0.95rem', fontWeight: 800, textAlign: 'right' }}>كلمة اليوم
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginTop: '6px' }}>
                        <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>{word.swedish}</span>
                        <span dir="rtl" style={{ fontSize: '1.25rem', fontWeight: 700 }}>{word.arabic}</span>
                    </div>
                    {word.type && <div style={{ fontSize: '0.8rem', opacity: 0.65, marginTop: '2px' }}>{word.type}</div>}
                </button>
                <button data-testid="daily-word-share-image" onClick={shareDailyWordImage}
                    aria-label={`Dela dagens ord som bildkort · شارك كلمة اليوم بصورة بطاقة: ${word.swedish} · ${word.arabic}`}
                    style={{ position: 'absolute', top: '12px', insetInlineEnd: '12px', minHeight: '36px', padding: '6px 12px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #0d9488', background: 'var(--bg-glass)', color: 'var(--text-main)' }}>
                    🖼️ <span dir="rtl">شاركها بصورة</span>
                </button>
              </div>
            )}
            <button style={card} data-testid="review-today" onClick={onOpenStudy}
                aria-label={`Repetera idag: ${due} ord · راجع اليوم: ${due} كلمة مستحقة`}>
                <div style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>
                    🔁 REPETERA IDAG</div><div dir="rtl" style={{ fontSize: '0.95rem', fontWeight: 800, textAlign: 'right' }}>راجع اليوم
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginTop: '6px' }}>
                    <span style={{ fontSize: '1.5rem', fontWeight: 800 }} data-testid="review-today-count">{due}</span>
                    <span dir="rtl" style={{ fontSize: '1rem', fontWeight: 700 }}>
                        {due > 0 ? 'كلمة مستحقة من المفضلة والأخطاء، اضغط للدراسة' : 'لا كلمات مستحقة اليوم، أحسنت'}
                    </span>
                </div>
                <div style={{ fontSize: '0.85rem', opacity: 0.75, marginTop: '2px' }}>
                    {due > 0 ? 'Ord att repetera från favoriter och fel' : 'Inga ord att repetera idag'}
                </div>
            </button>
            <SituationLists onSearch={onSearch} />
            <button style={card} onClick={onOpenStudy} data-testid="home-study-card" aria-label="ادرس مراجعة متباعدة · Studera repetition">
                <div dir="rtl" style={{ display: 'flex', alignItems: 'baseline', gap: '8px', textAlign: 'right' }}>
                    <span style={{ fontSize: '1rem', fontWeight: 900 }}>🎓 ادرس</span>
                    <span dir="ltr" style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>STUDERA</span>
                </div>
                <div dir="rtl" style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '6px', textAlign: 'right' }}>
                    مراجعة متباعدة من المفضلة والأخطاء
                </div>
                <div dir="ltr" style={{ fontSize: '0.85rem', opacity: 0.75, marginTop: '2px', textAlign: 'right' }}>
                    Repetition från favoriter och fel
                </div>
            </button>
            {nextLesson && (
                <button style={card} onClick={onOpenLearn} data-testid="home-lesson-card" aria-label="أكمل درسك · Fortsätt lektionen">
                    <div dir="rtl" style={{ display: 'flex', alignItems: 'baseline', gap: '8px', textAlign: 'right' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 900 }}>📚 أكمل درسك</span>
                        <span dir="ltr" style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>FORTSÄTT LEKTIONEN</span>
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
