import React, { useState, useEffect } from 'react';
import { mistakesManager, MistakeEntry } from './services/mistakes.service';
import { TTSManager } from './services/tts.service';
import { HapticManager } from './utils/utils';

/**
 * Mina fel / أخطائي — the full list of the user's real mistakes.
 * Nothing is seeded: with no mistakes this shows an honest empty
 * state in both languages. Cards open the word, speak it, or
 * remove it from the list (learned).
 */
const MistakeCard = ({ entry, onLearned, onSpeak, onOpen }: {
    entry: MistakeEntry,
    onLearned: (w: string) => void,
    onSpeak: (w: string) => void,
    onOpen: (w: string) => void
}) => (
    <div
        data-testid="mistake-card"
        onClick={() => onOpen(entry.word)}
        style={{
            marginBottom: '12px',
            borderLeft: '7px solid #ef4444',
            background: 'var(--bg-glass)',
            border: '1px solid var(--glass-border)',
            borderLeftWidth: '7px',
            borderLeftColor: '#ef4444',
            borderRadius: '16px',
            backdropFilter: 'blur(10px)',
            padding: '12px 16px',
            width: '100%',
            boxSizing: 'border-box',
            cursor: 'pointer',
            color: 'var(--text-main)',
            touchAction: 'pan-y'
        }}
    >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
            <span style={{ color: '#ef4444', border: '1px solid #ef4444', borderRadius: '8px', padding: '2px 8px', fontSize: '0.65rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                MISSTAG ({entry.attempts}x)
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
                <button
                    aria-label={`Lyssna på ${entry.word} · استمع إلى ${entry.word}`}
                    onClick={(e) => { e.stopPropagation(); onSpeak(entry.word); }}
                    style={{ color: '#ef4444', background: 'var(--surface-secondary)', border: '1px solid var(--glass-border)', borderRadius: '12px', width: '44px', height: '44px', minWidth: '44px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M19.07 4.93a10 10 0 0 1 0 14.14M15.54 8.46a5 5 0 0 1 0 7.07"></path></svg>
                </button>
                <button
                    aria-label={`Ta bort ${entry.word} från Mina fel · احذف ${entry.word} من أخطائي`}
                    onClick={(e) => { e.stopPropagation(); onLearned(entry.word); }}
                    style={{ color: '#0d9488', background: 'var(--surface-secondary)', border: '1px solid var(--glass-border)', borderRadius: '12px', width: '44px', height: '44px', minWidth: '44px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>
                </button>
            </div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
            <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{entry.word}</div>
            <div dir="rtl" style={{ fontSize: '1.05rem', opacity: 0.9, textAlign: 'right' }}>{entry.translation}</div>
            {entry.game && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', opacity: 0.65, marginTop: '4px' }}>
                    <span>Från: {entry.game}</span>
                    <span dir="rtl">من التدريب</span>
                </div>
            )}
        </div>
    </div>
);

export const MistakesView: React.FC<{ onBack: () => void; onOpenWord: (word: string) => void }> = ({ onBack, onOpenWord }) => {
    const [mistakes, setMistakes] = useState<MistakeEntry[]>(() => mistakesManager.getMistakes());

    useEffect(() => mistakesManager.onChange(() => setMistakes(mistakesManager.getMistakes())), []);

    const handleMarkLearned = (word: string) => {
        HapticManager.medium();
        mistakesManager.markAsLearned(word);
    };

    const handleSpeak = (word: string) => {
        HapticManager.light();
        TTSManager.speak(word, 'sv');
    };

    return (
        <div className="tab-content-active" style={{ padding: '0 4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px' }}>
                <button
                    onClick={onBack}
                    aria-label="Tillbaka · رجوع"
                    style={{ background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '12px', color: 'var(--text-main)', padding: '10px 14px', minHeight: '44px', cursor: 'pointer', fontWeight: 700 }}
                >
                    ← Tillbaka · <span dir="rtl">Tillbaka · رجوع</span>
                </button>
                <h2 style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.25 }}>
                    <span dir="rtl" style={{ display: 'block' }}>أخطائي</span>
                    <span style={{ display: 'block', fontSize: '0.85rem', opacity: 0.75, fontWeight: 700 }}>Mina fel</span>
                </h2>
                <span data-testid="mistakes-list-count" style={{ background: '#ef4444', color: '#fff', fontSize: '0.8rem', padding: '2px 10px', borderRadius: '10px', fontWeight: 'bold' }}>{mistakes.length}</span>
            </div>

            {mistakes.length === 0 ? (
                <div data-testid="mistakes-empty" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-main)', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '20px' }}>
                    <div style={{ fontSize: '2.2rem', marginBottom: '10px' }}>🎯</div>
                    <div dir="rtl" style={{ fontWeight: 800, fontSize: '1.1rem' }}>لا أخطاء بعد</div>
                    <div style={{ fontWeight: 700, marginTop: '4px' }}>Inga fel ännu</div>
                    <p dir="rtl" style={{ opacity: 0.75, margin: '10px 0 2px' }}>الكلمات التي تخطئ فيها في التدريب تظهر هنا لتتدرّب عليها.</p>
                    <p style={{ opacity: 0.75, margin: 0 }}>Ord du missar i övningar hamnar här så att du kan öva på dem.</p>
                </div>
            ) : (
                <>
                    <button
                        onClick={() => {
                            HapticManager.medium();
                            window.dispatchEvent(new CustomEvent('openQuiz', { detail: { mode: 'review', words: mistakes.map(m => m.word) } }));
                        }}
                        style={{
                            width: '100%',
                            background: 'linear-gradient(135deg, #ef4444 0%, #b91c1c 100%)',
                            color: '#fff',
                            border: 'none',
                            padding: '14px',
                            minHeight: '48px',
                            borderRadius: '14px',
                            fontWeight: 'bold',
                            marginBottom: '16px',
                            cursor: 'pointer',
                            boxShadow: '0 4px 15px rgba(239, 68, 68, 0.3)'
                        }}
                    >
                        🎯 Starta snabb-repetition · <span dir="rtl">ابدأ مراجعة سريعة</span>
                    </button>
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                        {mistakes.map(m => (
                            <MistakeCard key={m.word} entry={m} onLearned={handleMarkLearned} onSpeak={handleSpeak} onOpen={onOpenWord} />
                        ))}
                    </div>
                </>
            )}
        </div>
    );
};
