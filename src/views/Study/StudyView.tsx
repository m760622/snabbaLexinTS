import React, { useMemo, useState } from 'react';
import { buildQueue, gradeCard, Grade, SrsCard } from '../../services/srs.service';

/** شاشة دراسة بمراجعة متباعدة من المفضلة والأخطاء، باللغتين، دون اتصال. */
const StudyView: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const [queue, setQueue] = useState<SrsCard[]>(() => buildQueue());
    const [index, setIndex] = useState(0);
    const [revealed, setRevealed] = useState(false);
    const card = queue[index];
    const done = useMemo(() => index >= queue.length, [index, queue.length]);

    const grade = (g: Grade) => {
        if (!card) return;
        gradeCard(card.key, g);
        setRevealed(false);
        if (g === 'again') setQueue(q => [...q, card]);
        setIndex(i => i + 1);
    };

    const btn: React.CSSProperties = {
        flex: 1, padding: '14px 8px', borderRadius: '14px', fontWeight: 800,
        border: '1px solid var(--glass-border)', cursor: 'pointer', color: 'var(--text-main)',
        background: 'var(--bg-glass)', minHeight: '52px'
    };

    return (
        <div className="study-view" style={{ padding: '8px 4px 24px', color: 'var(--text-main)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ margin: 0, fontSize: '1.3rem' }}>🎓 Studera · <span dir="rtl">ادرس</span></h2>
                <button onClick={onClose} aria-label="Stäng · إغلاق" style={{ ...btn, flex: 'none', padding: '8px 16px' }}>✕</button>
            </div>
            <p style={{ opacity: 0.75 }}>
                Repetition med mellanrum från favoriter och fel · <span dir="rtl">مراجعة متباعدة من المفضلة والأخطاء، على جهازك دون حساب</span>
            </p>
            {queue.length === 0 || done ? (
                <div className="study-done" style={{ textAlign: 'center', padding: '40px 16px' }}>
                    <div style={{ fontSize: '3rem' }}>✅</div>
                    <p style={{ fontWeight: 700 }}>Klart för nu! · <span dir="rtl">انتهيت الآن! أضف كلمات للمفضلة أو العب لتظهر هنا.</span></p>
                </div>
            ) : (
                <>
                    <div style={{ opacity: 0.7, marginBottom: '10px' }}>{index + 1} / {queue.length} · Box {card.box}</div>
                    <button className="study-card" onClick={() => setRevealed(r => !r)} aria-label="Visa översättning · أظهر الترجمة"
                        style={{ width: '100%', boxSizing: 'border-box', borderRadius: '20px', padding: '36px 20px', cursor: 'pointer',
                            background: 'linear-gradient(135deg,#1b7fb8,#1d4ed8)', color: '#fff', border: 'none', display: 'block' }}>
                        <div style={{ fontSize: 'clamp(1.5rem,8vw,2.4rem)', fontWeight: 800, overflowWrap: 'anywhere' }}>{card.swedish}</div>
                        {revealed
                            ? <div dir="rtl" style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: '14px' }}>{card.arabic}</div>
                            : <div style={{ opacity: 0.85, marginTop: '14px' }}>Tryck för att visa · <span dir="rtl">اضغط لإظهار الترجمة</span></div>}
                    </button>
                    {revealed && (
                        <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                            <button className="study-grade-btn" style={btn} onClick={() => grade('again')}>🔁 Igen · 🔁 مجدداً<br /><span dir="rtl">مجدداً</span></button>
                            <button className="study-grade-btn" style={btn} onClick={() => grade('good')}>👍 Bra · 👍 جيد<br /><span dir="rtl">جيد</span></button>
                            <button className="study-grade-btn" style={btn} onClick={() => grade('easy')}>⭐ Lätt · ⭐ سهل<br /><span dir="rtl">سهل</span></button>
                        </div>
                    )}
                </>
            )}
        </div>
    );
};

export default StudyView;
