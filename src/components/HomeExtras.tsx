import React, { useMemo } from 'react';
import { lessonsData } from '../learn/lessonsData';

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

    return (
        <div style={{ padding: '0 4px' }}>
            {word && (
                <button style={card} onClick={() => onSearch(word.swedish)} aria-label={`Dagens ord ${word.swedish} / كلمة اليوم`}>
                    <div style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>
                        📝 DAGENS ORD · <span dir="rtl">كلمة اليوم</span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '12px', marginTop: '6px' }}>
                        <span style={{ fontSize: '1.5rem', fontWeight: 800 }}>{word.swedish}</span>
                        <span dir="rtl" style={{ fontSize: '1.25rem', fontWeight: 700 }}>{word.arabic}</span>
                    </div>
                    {word.type && <div style={{ fontSize: '0.8rem', opacity: 0.65, marginTop: '2px' }}>{word.type}</div>}
                </button>
            )}
            <button style={card} onClick={onOpenStudy} aria-label="Studera repetition / ادرس مراجعة متباعدة">
                <div style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>
                    🎓 STUDERA · <span dir="rtl">ادرس</span>
                </div>
                <div style={{ fontSize: '1.05rem', fontWeight: 700, marginTop: '6px' }}>
                    Repetition från favoriter och fel · <span dir="rtl">مراجعة متباعدة من المفضلة والأخطاء</span>
                </div>
            </button>
            {nextLesson && (
                <button style={card} onClick={onOpenLearn} aria-label="Fortsätt lektionen / أكمل درسك">
                    <div style={{ fontSize: '0.75rem', letterSpacing: '1px', opacity: 0.7, fontWeight: 800 }}>
                        📚 FORTSÄTT LEKTIONEN · <span dir="rtl">أكمل درسك</span>
                    </div>
                    <div style={{ fontSize: '1.1rem', fontWeight: 700, marginTop: '6px' }}>{nextLesson.title}</div>
                    <div style={{ fontSize: '0.85rem', opacity: 0.7, marginTop: '2px' }}>
                        {nextLesson.sections.length} avsnitt · {nextLesson.level}
                    </div>
                </button>
            )}
        </div>
    );
};
