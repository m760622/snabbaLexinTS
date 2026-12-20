import React, { useEffect, useState, useRef } from 'react';
import ReactDOM from 'react-dom';
import { TypeColorSystem } from './utils/type-color.util';
import { TTSManager } from './services/tts.service';
import { FavoritesManager } from './services/favorites.service';
import { showToast, TextSizeManager, HapticManager } from './utils/utils';
import { PronunciationLab } from './components/PronunciationLab';
import { SentenceBuilder } from './components/SentenceBuilder';
import { MiniQuiz } from './components/MiniQuiz';
import { AIStoryFlash } from './components/AIStoryFlash';
import { AIAnalysis } from './components/AIAnalysis';
import { LexinExtraSection } from './components/LexinExtraSection';
import { t } from './utils/i18n.util';
import { DictionaryDB } from './services/db.service';
import { getSwedishFontSize, getArabicFontSize } from './utils/font-size.util';
import { sameArabicRootRows, arabicRootLettersOf } from './utils/arabic-search.util';
import { conjugationRows } from './utils/conjugation.util';

interface DetailsViewProps {
    wordId: number | string;
    onBack: () => void;
}

/** سطور بطاقة صورة الكلمة (3.3.4) للمشاركة بجانب النص. */
export const wordCardLines = (swe: string, arb: string, type = '', example = '', exampleAr = ''): string[] =>
    [swe, arb, type, example, exampleAr, 'SnabbaLexin · قاموس سويدي عربي'].filter(Boolean);

/** رسم بطاقة الكلمة صورة PNG على الجهاز نفسه، بلا أي طلب خارجي وبلا بنفسجي. */
export async function buildWordCardImage(swe: string, arb: string, type = '', example = '', exampleAr = ''): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1080;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 1080, 1080);
    grad.addColorStop(0, '#0b6b4f'); grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1080);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(70, 150, 940, 780, 48); ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#0b6b4f'; ctx.font = '800 92px system-ui, sans-serif';
    ctx.fillText(swe, 540, 360, 860);
    ctx.direction = 'rtl'; ctx.fillStyle = '#134e4a'; ctx.font = '700 76px system-ui, sans-serif';
    ctx.fillText(arb, 540, 490, 860);
    ctx.direction = 'ltr';
    if (type) { ctx.fillStyle = '#5f7168'; ctx.font = '600 40px system-ui, sans-serif'; ctx.fillText(type, 540, 575, 860); }
    if (example) { ctx.fillStyle = '#334155'; ctx.font = 'italic 600 42px system-ui, sans-serif'; ctx.fillText(example, 540, 680, 860); }
    if (exampleAr) { ctx.direction = 'rtl'; ctx.fillStyle = '#475569'; ctx.font = '600 42px system-ui, sans-serif'; ctx.fillText(exampleAr, 540, 755, 860); ctx.direction = 'ltr'; }
    ctx.fillStyle = '#ffffff'; ctx.font = '800 44px system-ui, sans-serif';
    ctx.fillText('SnabbaLexin · قاموس سويدي عربي', 540, 1010, 940);
    return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
}

/** نص مشاركة كلمة واحدة بترجمتها (3.3.3) من صفحتها. */
export const buildWordShareText = (swe: string, arb: string, type = '', example = '', exampleAr = ''): string =>
    [`${swe} · ${arb}`, type, example && exampleAr ? `${example} · ${exampleAr}` : example, 'SnabbaLexin']
        .filter(Boolean).join('\n');



// Gas Bubbles Background
const BubblesBackground = ({ color, usePortal = true }: { color: string, usePortal?: boolean }) => {
    // Determine dynamic color for bubbles (lighter opacity)
    const bubbleColor = color;

    // Generate static random values to avoid re-renders causing jumps
    // Using a fixed seed-like approach or just useMemo with empty dep array
    const bubbles = React.useMemo(() => Array.from({ length: 20 }).map((_, i) => ({
        id: i,
        left: `${Math.random() * 100}%`,
        size: `${Math.random() * 15 + 5}px`, // 5px to 20px
        duration: `${Math.random() * 8 + 4}s`,
        delay: `${Math.random() * 5}s`,
        opacity: Math.random() * 0.5 + 0.3 // Brighter: 0.3 to 0.8
    })), []);

    // Style content
    const content = (
        <div style={{ position: usePortal ? 'fixed' : 'absolute', inset: 0, zIndex: usePortal ? 10 : 0, overflow: 'hidden', pointerEvents: 'none' }}>
            <style>{`
                @keyframes heavyRise {
                    0% { transform: translateY(120vh) scale(0.5); opacity: 0; }
                    20% { opacity: var(--bubble-opacity); }
                    80% { opacity: var(--bubble-opacity); }
                    100% { transform: translateY(-20vh) scale(1.2); opacity: 0; }
                }
            `}</style>
            {bubbles.map(b => (
                <div key={b.id} style={{
                    position: 'absolute',
                    left: b.left,
                    bottom: '-20px',
                    width: b.size,
                    height: b.size,
                    borderRadius: '50%',
                    background: bubbleColor,
                    opacity: b.opacity,
                    '--bubble-opacity': b.opacity,
                    animation: `heavyRise ${b.duration} infinite linear`,
                    animationDelay: b.delay,
                    boxShadow: `0 0 10px ${bubbleColor}40`,
                    zIndex: 'var(--z-background)'
                } as any} />
            ))}
        </div>
    );

    if (usePortal) return ReactDOM.createPortal(content, document.body);
    return content;
};

// Glass Card Component
const GlassCard = ({ title, icon, children, color, delay = 0, testId }: any) => (
    <details open className="glass-card details-section" data-testid={testId || 'details-section'} style={{
        background: 'var(--card)',
        backdropFilter: 'blur(25px) saturate(180%)',
        padding: '20px',
        borderRadius: '24px',
        border: '1px solid rgba(255,255,255,0.08)', borderInlineStart: `3px solid ${color}`,
        marginBottom: '16px',
        position: 'relative',
        overflow: 'hidden',
        animation: `glassSlideIn 0.5s ease-out ${delay}s both`
    }}>
        <summary style={{
            fontSize: '0.72rem', color: 'var(--ink-3)', marginBottom: '16px',
            display: 'flex', alignItems: 'center', gap: '10px', textTransform: 'uppercase',
            letterSpacing: '1.5px', fontWeight: '600', position: 'relative', minHeight: '24px'
        }}>
            <span style={{ fontSize: '1.1rem' }}>{icon}</span> {title}
        </summary>
        <div style={{ position: 'relative' }}>{children}</div>
    </details>
);

// Focus Mode Component
const FocusMode = ({ swe, arb, color, onClose }: { swe: string, arb: string, color: string, onClose: () => void }) => {
    useEffect(() => { TTSManager.speak(swe, 'sv'); }, [swe]);
    return (
        <div style={{
            position: 'fixed', inset: 0, background: 'var(--overlay)', backdropFilter: 'blur(90px)', zIndex: 'var(--z-modal)',
            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px'
        }}>

            <div style={{ fontSize: '4rem', fontWeight: '900', color: 'var(--ink)', textAlign: 'center', textShadow: `0 0 80px ${color}55`, marginBottom: '25px' }}>{swe}</div>
            <div style={{ width: '80px', height: '4px', background: `linear-gradient(90deg, transparent, ${color}, transparent)`, borderRadius: '10px', marginBottom: '25px' }} />
            <div dir="rtl" style={{ fontSize: '2.5rem', fontWeight: '700', color: 'var(--ink-2)', fontFamily: '"Tajawal", sans-serif', textAlign: 'center' }}>{arb}</div>
            <div style={{ display: 'flex', gap: '20px', marginTop: '50px' }}>
                <button onClick={() => TTSManager.speak(swe, 'sv')} style={{
                    background: `${color}25`, border: `2px solid ${color}60`, color: color,
                    padding: '15px 30px', borderRadius: '30px', fontSize: '1rem', fontWeight: '600', cursor: 'pointer'
                }}>🔊 Svenska · 🔊 السويدية</button>
                <button onClick={() => TTSManager.speak(arb, 'ar')} style={{
                    background: 'rgba(251,191,36,0.2)', border: '2px solid rgba(251,191,36,0.5)', color: 'var(--gold)',
                    padding: '15px 30px', borderRadius: '30px', fontSize: '1rem', fontWeight: '600', cursor: 'pointer'
                }}>🔊 Arabiska · العربية</button>
            </div>
            <button onClick={onClose} style={{
                marginTop: '40px', background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.2)',
                color: 'var(--ink)', width: '60px', height: '60px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                backdropFilter: 'blur(10px)', boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
                fontSize: '1.2rem', transition: 'transform 0.2s'
            }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
        </div>
    );
};

// Flip Card
const FlipCard = ({ swe, arb, color, onClose }: { swe: string, arb: string, color: string, onClose: () => void }) => {
    const [isFlipped, setIsFlipped] = useState(false);
    return (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', backdropFilter: 'blur(90px)', zIndex: 'var(--z-modal)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>

            <p style={{ color: 'var(--ink-3)', marginBottom: '25px', fontSize: '0.95rem' }}>Tryck på kortet för att vända · اضغط على البطاقة لقلبها</p>
            <div onClick={() => { setIsFlipped(!isFlipped); HapticManager.medium(); }} style={{ width: '320px', height: '220px', perspective: '1000px', cursor: 'pointer' }}>
                <div style={{ width: '100%', height: '100%', position: 'relative', transformStyle: 'preserve-3d', transition: 'transform 0.7s cubic-bezier(0.4, 0, 0.2, 1)', transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0)' }}>
                    <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', background: `linear-gradient(145deg, ${color}35, ${color}10)`, borderRadius: '28px', border: `2px solid ${color}50`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', boxShadow: `0 25px 50px ${color}25` }}>
                        <span style={{ fontSize: getSwedishFontSize(swe), fontWeight: '800', color: 'var(--ink)' }}>{swe}</span>
                    </div>
                    <div style={{ position: 'absolute', width: '100%', height: '100%', backfaceVisibility: 'hidden', background: 'linear-gradient(145deg, rgba(251,191,36,0.3), rgba(251,191,36,0.1))', borderRadius: '28px', border: '2px solid rgba(251,191,36,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotateY(180deg)', boxShadow: '0 25px 50px rgba(251,191,36,0.2)' }}>
                        <span dir="rtl" style={{ fontSize: getArabicFontSize(arb), fontWeight: '700', color: 'var(--ink)', fontFamily: '"Tajawal", sans-serif' }}>{arb}</span>
                    </div>
                </div>
            </div>
            <div style={{ display: 'flex', gap: '15px', marginTop: '35px' }}>
                <button onClick={() => TTSManager.speak(swe, 'sv')} style={{ background: `${color}25`, border: `1px solid ${color}50`, color: color, padding: '14px 28px', borderRadius: '30px', fontWeight: '600', cursor: 'pointer' }}>🔊 Svenska · 🔊 السويدية</button>
                <button onClick={() => TTSManager.speak(arb, 'ar')} style={{ background: 'rgba(251,191,36,0.2)', border: '1px solid rgba(251,191,36,0.45)', color: 'var(--gold)', padding: '14px 28px', borderRadius: '30px', fontWeight: '600', cursor: 'pointer' }}>🔊 Arabiska · العربية</button>
            </div>
            <button onClick={onClose} style={{
                marginTop: '30px', background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.2)',
                color: 'var(--ink)', width: '60px', height: '60px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                backdropFilter: 'blur(10px)', boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
                fontSize: '1.2rem', transition: 'transform 0.2s'
            }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
        </div>
    );
};

// Quick Quiz
const QuickQuiz = ({ swe, arb, options, color, onClose }: { swe: string, arb: string, options: string[], color: string, onClose: () => void }) => {
    const [selected, setSelected] = useState<string | null>(null);
    const [isCorrect, setIsCorrect] = useState<boolean | null>(null);
    const handleSelect = (opt: string) => { setSelected(opt); setIsCorrect(opt === arb); HapticManager.medium(); setTimeout(() => onClose(), 1800); };
    return (
        <div style={{ position: 'fixed', inset: 0, background: 'var(--overlay)', backdropFilter: 'blur(90px)', zIndex: 'var(--z-modal)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>

            <div style={{ fontSize: '0.9rem', color: 'var(--ink-3)', marginBottom: '15px' }}>⚡ Snabbutmaning · تحدي سريع</div>
            <div style={{ fontSize: getSwedishFontSize(swe), fontWeight: '800', color: 'var(--ink)', marginBottom: '35px', textShadow: `0 0 40px ${color}40` }}>{swe}</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', width: '100%', maxWidth: '320px' }}>
                {options.map((opt, i) => (
                    <button key={i} onClick={() => !selected && handleSelect(opt)} disabled={!!selected}
                        style={{
                            background: selected === opt ? (isCorrect ? 'rgba(16,185,129,0.2)' : 'rgba(239,68,68,0.2)') : 'var(--card-2)',
                            border: `2px solid ${selected === opt ? (isCorrect ? '#10b981' : '#ef4444') : 'var(--line)'}`,
                            color: 'var(--ink)', padding: '18px', borderRadius: '18px', fontSize: '1.1rem', fontWeight: '600', cursor: selected ? 'default' : 'pointer',
                            fontFamily: '"Tajawal", sans-serif', direction: 'rtl', transition: 'all 0.3s'
                        }}>{opt}</button>
                ))}
            </div>
            {isCorrect !== null && <div style={{ marginTop: '30px', fontSize: '2rem', color: isCorrect ? '#10b981' : '#ef4444' }}>{isCorrect ? '✅ أحسنت!' : '❌ حاول مرة أخرى'}</div>}
            <button onClick={onClose} style={{
                marginTop: '30px', background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.2)',
                color: 'var(--ink)', width: '60px', height: '60px', borderRadius: '50%',
                display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                backdropFilter: 'blur(10px)', boxShadow: '0 10px 30px rgba(0,0,0,0.3)',
                fontSize: '1.2rem', transition: 'transform 0.2s'
            }}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
            </button>
        </div>
    );
};

// Smart Link
const SmartLinkedText = ({ text, onLinkClick }: { text: string, onLinkClick: (word: string) => void }) => {
    if (!text) return null;
    const parts = text.split(/([ \t\n,.!?;:"]+|[أ-ي]+)/);
    return (<span>{parts.map((part, i) => {
        const isSwedish = part.match(/^[a-zåäöA-ZÅÄÖ]{3,}$/);
        const isArabic = part.match(/^[أ-ي]{2,}$/);
        if (isSwedish || isArabic) return (<span key={i} onClick={(e) => { e.stopPropagation(); onLinkClick(part); }}
            style={{ cursor: 'pointer', borderBottom: '1.5px dashed rgba(255,255,255,0.35)', color: isArabic ? 'var(--gold)' : 'var(--link-blue)', transition: 'all 0.2s' }}>{part}</span>);
        return <span key={i}>{part}</span>;
    })}</span>);
};

// Form Chip
const FormChip = ({ form, color }: { form: string, color: string }) => (
    <button onClick={(e) => { e.stopPropagation(); HapticManager.light(); TTSManager.speak(form.trim(), 'sv'); }}
        style={{ background: `${color}12`, border: `1px solid ${color}30`, color: color, padding: '10px 18px', borderRadius: '25px', fontSize: '0.9rem', fontWeight: '600', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
        <span style={{ fontSize: '0.75rem' }}>🔊</span>{form.trim()}
    </button>
);

export const DetailsView: React.FC<DetailsViewProps> = ({ wordId, onBack }) => {
    const [wordData, setWordData] = useState<any[] | null>(null);
    const [activeTab, setActiveTab] = useState<'info' | 'interact'>('info');
    const [isFav, setIsFav] = useState(false);
    const [isHeartPop, setIsHeartPop] = useState(false);
    const [isRepeating, setIsRepeating] = useState(false);
    const [relatedWords, setRelatedWords] = useState<any[]>([]);
    const [rootWords, setRootWords] = useState<any[]>([]);
    const [rootLetters, setRootLetters] = useState('');
    const [similarFavorites, setSimilarFavorites] = useState<any[]>([]);
    const [showFlipCard, setShowFlipCard] = useState(false);
    const [showQuickQuiz, setShowQuickQuiz] = useState(false);
    const [showFocusMode, setShowFocusMode] = useState(false);
    const [quizOptions, setQuizOptions] = useState<string[]>([]);
    const [knowledgeLevel, setKnowledgeLevel] = useState(0);
    const [scrollY, setScrollY] = useState(0);
    const [hasSpoken, setHasSpoken] = useState(false);
    const [isDarkMode, setIsDarkMode] = useState(true);

    const stopRepeatRef = useRef(false);
    const containerRef = useRef<HTMLDivElement>(null);

    const allData = (window as any).dictionaryData as any[][];

    // Detect theme mode
    useEffect(() => {
        const checkTheme = () => {
            const theme = document.documentElement.getAttribute('data-theme');
            setIsDarkMode(theme !== 'light');
        };
        checkTheme();
        const observer = new MutationObserver(checkTheme);
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        return () => observer.disconnect();
    }, []);

    const type = wordData?.[1] || '';
    const swe = wordData?.[2] || '';
    const arb = wordData?.[3] || '';
    const arbExt = wordData?.[4] || '';
    const def = wordData?.[5] || '';
    const forms = wordData?.[6] || '';
    const exSwe = wordData?.[7] || '';
    const exArb = wordData?.[8] || '';
    const gender = wordData?.[13] || '';

    const toggleFavorite = () => {
        HapticManager.medium();
        const newState = FavoritesManager.toggle(wordId.toString());
        setIsFav(newState);
        if (newState) { setIsHeartPop(true); setTimeout(() => setIsHeartPop(false), 300); }
    };

    const handleRepeat = async () => {
        HapticManager.light();
        if (isRepeating) { stopRepeatRef.current = true; setIsRepeating(false); TTSManager.stop(); return; }
        setIsRepeating(true); stopRepeatRef.current = false;
        for (let i = 0; i < 3; i++) {
            if (stopRepeatRef.current) break;
            await TTSManager.speak(swe, 'sv', { speed: 0.9, pitch: 1.05 });
            if (i < 2 && !stopRepeatRef.current) await new Promise(r => setTimeout(r, 800));
        }
        setIsRepeating(false);
    };

    const handleScroll = () => {
        if (containerRef.current) setScrollY(containerRef.current.scrollTop);
    };

    useEffect(() => {
        if (allData) {
            const found = allData.find(row => row[0].toString() === wordId.toString());
            if (found) {
                setWordData(found);
                setIsFav(FavoritesManager.has(wordId.toString()));
                setKnowledgeLevel(FavoritesManager.has(wordId.toString()) ? 75 : Math.floor(Math.random() * 40) + 10);

                setRootWords(sameArabicRootRows(found, allData));
                setRootLetters(arabicRootLettersOf(found));
                const sweWord = found[2];
                setRelatedWords(allData.filter(row => row[2] !== sweWord && (row[2].toLowerCase().includes(sweWord.toLowerCase().slice(0, 3)) || row[1] === found[1])).slice(0, 5));

                const favIds = FavoritesManager.getAll();
                setSimilarFavorites(allData.filter(row => favIds.includes(row[0].toString()) && row[0].toString() !== wordId.toString() && row[1] === found[1]).slice(0, 4));

                const wrongOptions = allData.filter(row => row[3] !== found[3] && row[3]).sort(() => Math.random() - 0.5).slice(0, 3).map(r => r[3]);
                setQuizOptions([...wrongOptions, found[3]].sort(() => Math.random() - 0.5));
            }
        }
        if (containerRef.current) containerRef.current.scrollTop = 0;
        setHasSpoken(false);
    }, [wordId, allData]);

    // Auto-speak on load (Smart Card feature)
    useEffect(() => {
        if (swe && !hasSpoken) {
            setTimeout(() => TTSManager.speak(swe, 'sv'), 500);
            setHasSpoken(true);
        }
    }, [swe, hasSpoken]);

    const handleSmartLink = (word: string) => {
        HapticManager.light();
        const found = allData?.find(row => row[2].toLowerCase() === word.toLowerCase());
        if (found) {
            window.history.pushState({ view: 'details', id: found[0] }, '', `?id=${found[0]}`);
            window.dispatchEvent(new PopStateEvent('popstate', { state: { view: 'details', id: found[0] } }));
        }
    };

    const [note, setNote] = useState('');
    const [isSavingNote, setIsSavingNote] = useState(false);
    useEffect(() => { const loadNote = async () => { const n = await DictionaryDB.getNote(wordId.toString()); setNote(n || ''); }; loadNote(); }, [wordId]);
    const handleSaveNote = async () => { setIsSavingNote(true); await DictionaryDB.saveNote(wordId.toString(), note); setIsSavingNote(false); showToast('تم حفظ الملاحظة!'); };

    if (!wordData) return <div style={{ padding: '40px', textAlign: 'center', color: 'var(--ink)' }}>{t('details.loading')}</div>;

    const typeInfo = TypeColorSystem.detect(type, swe, forms, '', arb);
    const primaryColor = typeInfo.color.primary;
    const formsList = forms ? forms.split(',').map((f: string) => f.trim()).filter((f: string) => f) : [];

    // Dynamic background opacity based on scroll
    const headerOpacity = Math.min(0.98, 0.85 + scrollY / 500);



    return (
        <div ref={containerRef} onScroll={handleScroll} className="details-page-container" style={{
            height: '100%', width: '100%', overflowY: 'auto', WebkitOverflowScrolling: 'touch',
            background: 'var(--bg-glass)', display: 'flex', flexDirection: 'column',
            maskImage: 'linear-gradient(to bottom, black 85%, transparent 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, black 85%, transparent 100%)',
            overscrollBehavior: 'contain',
            touchAction: 'pan-y', // Fix for mobile scrolling
            minHeight: 'calc(100% + 1px)', // Fix #3: Always allow scroll
            zIndex: 'var(--z-content)',
            paddingBottom: '40px' // Fix #2 basic padding, plus the spacer below
        }}>
            <style>{`
                @keyframes waveMove { 0% { transform: translateX(0); } 100% { transform: translateX(-50%); } }
                @keyframes glassSlideIn { from { opacity: 0; transform: translateY(20px) scale(0.98); } to { opacity: 1; transform: translateY(0) scale(1); } }
                @keyframes floatHero { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-8px); } }
            `}</style>

            {/* Background Bubbles Effect - Premium Feel - Floating OVER content via Portal */}




            {/* Fluid Header */}
            <div style={{
                display: 'flex', justifyContent: 'space-between', padding: '12px 16px', position: 'sticky', top: 0, zIndex: 'var(--z-header)',
                background: 'var(--header-bar)', backdropFilter: 'blur(30px) saturate(180%)',
                borderBottom: `1px solid ${primaryColor}15`, transition: 'background 0.3s'
            }}>
                <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
                    <button aria-label="Tillbaka · رجوع" onClick={() => { HapticManager.light(); onBack(); }}
                        style={{ background: 'var(--card-2)', border: 'none', color: 'var(--ink)', width: '38px', height: '38px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer' }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M19 12H5" /><polyline points="12 19 5 12 12 5" /></svg>
                    </button>
                    <span style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--ink-3)' }}>Detaljer · التفاصيل</span>
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                    <button data-testid="share-word-image" aria-label={`Dela ordet som bildkort · شارك الكلمة بصورة بطاقة: ${swe} · ${arb}`}
                        onClick={async () => {
                            HapticManager.light();
                            const blob = await buildWordCardImage(swe, arb, type, exSwe, exArb);
                            if (!blob) { showToast('Kunde inte skapa bild · تعذّر إنشاء الصورة'); return; }
                            const file = new File([blob], `snabbalexin-${swe}.png`, { type: 'image/png' });
                            const text = buildWordShareText(swe, arb, type, exSwe, exArb);
                            try {
                                if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
                                    await (navigator as any).share({ title: `${swe} · ${arb}`, text, files: [file] });
                                } else {
                                    const url = URL.createObjectURL(blob);
                                    const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
                                    setTimeout(() => URL.revokeObjectURL(url), 4000);
                                    showToast('Bildkort nedladdat · نُزّلت صورة البطاقة ✓');
                                }
                            } catch { /* ألغى المستخدم المشاركة */ }
                        }}
                        style={{ background: 'var(--card-2)', border: 'none', color: 'var(--ink)', width: '38px', height: '38px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '1rem' }}>🖼️</button>
                    <button data-testid="share-word" aria-label={`Dela ordet som text · شارك الكلمة كنص: ${swe} · ${arb}`}
                        onClick={async () => {
                            HapticManager.light();
                            const text = buildWordShareText(swe, arb, type, exSwe, exArb);
                            try {
                                if ((navigator as any).share) await (navigator as any).share({ title: `${swe} · ${arb}`, text });
                                else { await navigator.clipboard.writeText(text); showToast('Kopierat · نُسخت الكلمة كنص ✓'); }
                            } catch { /* ألغى المستخدم المشاركة */ }
                        }}
                        style={{ background: 'var(--card-2)', border: 'none', color: 'var(--ink)', width: '38px', height: '38px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: '1rem' }}>↗</button>
                    <button onClick={() => { HapticManager.light(); setShowFocusMode(true); }}
                        style={{ background: `${primaryColor}18`, border: `1px solid ${primaryColor}35`, color: primaryColor, padding: '8px 14px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer' }}>🎯 Fokus · تركيز</button>
                    <button aria-label="Favorit · مفضلة" onClick={toggleFavorite}
                        style={{
                            background: isFav ? 'rgba(239,68,68,0.12)' : 'var(--card-2)', border: 'none', color: isFav ? '#ef4444' : 'var(--ink-3)',
                            width: '38px', height: '38px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                            transform: isHeartPop ? 'scale(1.15)' : 'scale(1)', transition: 'all 0.2s'
                        }}>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill={isFav ? "#ef4444" : "none"} stroke={isFav ? "#ef4444" : "currentColor"} strokeWidth="2.5">
                            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /></svg>
                    </button>
                </div>
            </div>

            {/* FLOATING CARD HERO */}
            <div style={{
                padding: '30px 16px 40px',
                background: `linear-gradient(180deg, ${primaryColor}08 0%, transparent 100%)`,
                zIndex: 'var(--z-floating)'
            }}>
                {/* Main Floating Card */}
                <div className="details-hero" style={{
                    background: 'var(--hero-card)',
                    backdropFilter: 'blur(10px)',
                    borderRadius: '28px',
                    padding: '30px 24px',
                    border: `1px solid ${primaryColor}25`,
                    boxShadow: `
                        0 20px 60px rgba(0,0,0,0.5),
                        0 8px 25px rgba(0,0,0,0.3),
                        0 0 0 1px rgba(255,255,255,0.05),
                        inset 0 1px 0 rgba(255,255,255,0.05)
                    `,
                    position: 'relative',
                    overflow: 'hidden',
                    transform: 'none !important',
                    animation: 'none !important'
                }}>
                    {/* Top gradient accent */}
                    <div style={{
                        position: 'absolute',
                        top: 0,
                        left: '50%',
                        transform: 'translateX(-50%)',
                        background: `linear-gradient(90deg, transparent, ${primaryColor}, transparent)`,
                        borderRadius: '0 0 10px 10px'
                    }} />

                    {/* Local Bubbles for Hero Card */}
                    <BubblesBackground color={primaryColor} usePortal={false} />

                    {/* Swedish Word - Option 3: BOLD HEADLINE (CLEAN) */}
                    <h2 className="details-word" style={{
                        color: 'var(--ink)', // Always white as requested
                        fontSize: getSwedishFontSize(swe), // Dynamic based on text length
                        fontWeight: '900', // Ultra Bold
                        textTransform: 'uppercase', // Uppercase for headline feel
                        letterSpacing: '4px', // Wide spacing
                        margin: 0,
                        textAlign: 'center',
                        lineHeight: 1.1,

                        // Black shadow as requested
                        textShadow: 'none',
                        background: 'none',
                        WebkitTextFillColor: 'initial',

                        // 🔒 FORCE STOP ALL MOVEMENTS & ALLOW SCROLL
                        animation: 'none',
                        transition: 'none',
                        transform: 'none',
                        pointerEvents: 'none', // Fix scrolling issue

                        maxWidth: '100%',
                        padding: '0 10px'
                    }}>{swe}</h2>

                    {/* Divider - White */}
                    <div style={{
                        width: '50px',
                        height: '2px',
                        background: 'var(--ink)',
                        margin: '16px auto',
                        borderRadius: '10px'
                    }} />

                    {/* Arabic Word */}
                    <p dir="rtl" className="details-meaning" style={{
                        fontSize: getArabicFontSize(arb), // Dynamic based on text length
                        color: 'var(--ink-2)',
                        margin: 0,
                        textAlign: 'center',
                        fontFamily: '"Tajawal", sans-serif',
                        fontWeight: '700',
                        pointerEvents: 'none' // Fix scrolling issue
                    }}>{arb}</p>

                    {/* Type Badge + Progress */}
                    <div style={{
                        display: 'flex',
                        justifyContent: 'center',
                        alignItems: 'center',
                        gap: '15px',
                        marginTop: '20px'
                    }}>
                        {gender && (
                            <span className="details-badge details-badge-gold" dir="ltr">{gender}</span>
                        )}
                        <span className="details-badge" style={{
                            background: `${primaryColor}18`,
                            color: primaryColor,
                            border: `1px solid ${primaryColor}40`,
                            padding: '6px 16px',
                            borderRadius: '20px',
                            fontSize: '0.7rem',
                            fontWeight: '700',
                            textTransform: 'uppercase',
                            letterSpacing: '1.5px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px'
                        }}>
                            {type === 'verb' ? '⚡' : type === 'substantiv' ? '📦' : type === 'adjektiv' ? '🎨' : '✨'} {type}
                        </span>
                        <span style={{
                            background: 'var(--line)',
                            color: 'var(--ink-2)',
                            padding: '6px 14px',
                            borderRadius: '20px',
                            fontSize: '0.75rem',
                            fontWeight: '600'
                        }}>
                            {knowledgeLevel}% {knowledgeLevel >= 70 ? '⭐' : knowledgeLevel >= 40 ? '📚' : '🆕'}
                        </span>
                    </div>
                </div>
            </div>

            {/* 3. Tabs System (Moved Here) */}
            <div style={{ padding: '0 16px', maxWidth: '600px', margin: '0 auto', width: '100%', marginBottom: '0', marginTop: '-20px', position: 'sticky', top: '65px', zIndex: 'var(--z-floating)' }}>
                <div style={{ display: 'flex', background: 'var(--header-bar)', backdropFilter: 'blur(15px)', borderRadius: '16px 16px 0 0', padding: '4px', border: `1px solid ${primaryColor}25`, borderBottom: 'none', boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
                    <button onClick={() => { HapticManager.light(); setActiveTab('info'); }}
                        style={{ flex: 1, padding: '12px', background: activeTab === 'info' ? `${primaryColor}25` : 'transparent', border: activeTab === 'info' ? `1px solid ${primaryColor}30` : 'none', color: activeTab === 'info' ? 'var(--ink)' : 'var(--ink-3)', borderRadius: '12px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.3s' }}>📋 Information · معلومات</button>
                    <button onClick={() => { HapticManager.light(); setActiveTab('interact'); }}
                        style={{ flex: 1, padding: '12px', background: activeTab === 'interact' ? `${primaryColor}25` : 'transparent', border: activeTab === 'interact' ? `1px solid ${primaryColor}30` : 'none', color: activeTab === 'interact' ? 'var(--ink)' : 'var(--ink-3)', borderRadius: '12px', fontWeight: '600', fontSize: '0.85rem', cursor: 'pointer', transition: 'all 0.3s' }}>🎯 Lär dig · تعلّم</button>
                </div>
            </div>

            {showFlipCard && <FlipCard swe={swe} arb={arb} color={primaryColor} onClose={() => setShowFlipCard(false)} />}
            {showQuickQuiz && <QuickQuiz swe={swe} arb={arb} options={quizOptions} color={primaryColor} onClose={() => setShowQuickQuiz(false)} />}
            {showFocusMode && <FocusMode swe={swe} arb={arb} color={primaryColor} onClose={() => setShowFocusMode(false)} />}

            {/* Content Container */}
            <div style={{ padding: '0 16px', maxWidth: '600px', margin: '0 auto', width: '100%', position: 'relative', zIndex: 'var(--z-content)', marginTop: '10px' }}>
                {activeTab === 'info' ? (
                    <>
                        {/* Smart Knowledge Bar (Inside Info Tab) */}
                        <div style={{
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px',
                            margin: '-16px -16px 16px -16px', // Full width relative to this tab container
                            background: `linear-gradient(90deg, ${primaryColor}12, transparent)`,
                            borderBottom: '1px solid rgba(255,255,255,0.05)',
                            borderRadius: '0'
                        }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                                {/* Small Progress Ring */}
                                <div style={{ position: 'relative', width: '50px', height: '50px' }}>
                                    <svg width="50" height="50" style={{ transform: 'rotate(-90deg)' }}>
                                        <circle cx="25" cy="25" r="20" fill="none" stroke="var(--line)" strokeWidth="4" />
                                        <circle cx="25" cy="25" r="20" fill="none" stroke={primaryColor} strokeWidth="4"
                                            strokeDasharray={2 * Math.PI * 20} strokeDashoffset={(2 * Math.PI * 20) - (knowledgeLevel / 100) * (2 * Math.PI * 20)}
                                            strokeLinecap="round" style={{ transition: 'stroke-dashoffset 1s ease-out' }} />
                                    </svg>
                                    <div style={{
                                        position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
                                        fontSize: '0.7rem', fontWeight: '700', color: primaryColor
                                    }}>{knowledgeLevel}%</div>
                                </div>
                                <div>
                                    <div style={{ fontSize: '0.72rem', color: 'var(--ink-3)', marginBottom: '3px' }}>Din kunskapsnivå · مستوى معرفتك</div>
                                    <div style={{ fontSize: '1rem', fontWeight: '600', color: 'var(--ink)' }}>
                                        {knowledgeLevel >= 70 ? '⭐ متقن' : knowledgeLevel >= 40 ? '📚 تتعلم' : '🆕 جديد'}
                                    </div>
                                </div>
                            </div>
                            <div className="details-actions" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                                <button onClick={() => { HapticManager.light(); TTSManager.speak(swe, 'sv'); }}
                                    style={{
                                        background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--ink)',
                                        padding: '9px 16px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer'
                                    }}>🔊 Lyssna · استمع</button>
                                <button onClick={() => { HapticManager.light(); setShowFlipCard(true); }}
                                    style={{
                                        background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--ink)',
                                        padding: '9px 16px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer'
                                    }}>🎴 Kort · بطاقة</button>
                                <button onClick={() => { HapticManager.light(); setShowQuickQuiz(true); }}
                                    style={{
                                        background: `${primaryColor}18`, border: `1px solid ${primaryColor}35`, color: primaryColor,
                                        padding: '9px 16px', borderRadius: '20px', fontSize: '0.8rem', fontWeight: '600', cursor: 'pointer'
                                    }}>⚡ Utmaning · تحدي</button>
                            </div>
                        </div>

                        <AIAnalysis word={swe} type={type} forms={forms} />
                        <AIStoryFlash swe={swe} arb={arb} type={type} exampleSwe={exSwe} exampleArb={exArb} />
                        {(arbExt || def) && (
                        <GlassCard title={t('details.meaning')} icon="📝" color={primaryColor} delay={0.1} testId="details-section-meaning">
                            {arbExt && <div dir="rtl" style={{ fontSize: '1rem', color: 'var(--ink-2)', fontFamily: '"Tajawal", sans-serif', lineHeight: 1.6, marginBottom: def ? '12px' : 0 }}>{arbExt}</div>}
                            {def && <div style={{ fontSize: '0.95rem', lineHeight: 1.7, color: 'var(--ink-2)', padding: '14px', background: 'var(--card-2)', borderRadius: '14px' }}><SmartLinkedText text={def} onLinkClick={handleSmartLink} /></div>}
                        </GlassCard>
                        )}


                        <LexinExtraSection wordId={wordId.toString()} color={primaryColor} />

                        {(exSwe || exArb) && (
                            <GlassCard title="Exempelmening · جملة مثال" icon="💬" color={primaryColor} delay={0.2} testId="details-section-example">
                                <div data-testid="example-sentence">
                                    {exSwe && (
                                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                                            <p style={{ flex: 1, margin: 0, fontSize: '1.05rem', lineHeight: 1.7, color: 'var(--ink)', fontWeight: '600' }}>{exSwe}</p>
                                            <button aria-label={`Lyssna på exempelmeningen · استمع إلى جملة المثال`} onClick={() => { HapticManager.light(); TTSManager.speak(exSwe, 'sv'); }}
                                                style={{ background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--ink)', width: '44px', height: '44px', borderRadius: '12px', cursor: 'pointer', fontSize: '1rem', flexShrink: 0 }}>🔊</button>
                                        </div>
                                    )}
                                    {exArb && <p dir="rtl" style={{ margin: '10px 0 0', fontSize: '1.05rem', lineHeight: 1.8, color: 'var(--ink-2)', fontFamily: '"Tajawal", sans-serif', textAlign: 'right' }}>{exArb}</p>}
                                    <p style={{ margin: '10px 0 0', fontSize: '0.75rem', opacity: 0.6 }}>Ur Lexin (Isof, CC BY 4.0) · من Lexin</p>
                                </div>
                            </GlassCard>
                        )}

                        {formsList.length > 0 && (
                            <GlassCard title="Böjningstabell · جدول التصريف" icon="🔗" color={primaryColor} delay={0.3} testId="details-section-conjugation">
                                <table data-testid="conjugation-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
                                    <tbody>
                                        {conjugationRows(type, swe, forms).map((row, i) => (
                                            <tr key={i} style={{ borderBottom: '1px solid rgba(255,255,255,0.06)' }}>
                                                <td style={{ padding: '10px 8px', fontSize: '0.85rem', color: 'var(--ink-3)', fontWeight: '700', whiteSpace: 'nowrap' }}>
                                                    {row.labelSv} · <span dir="rtl">{row.labelAr}</span>
                                                </td>
                                                <td style={{ padding: '10px 8px', fontSize: '1rem', fontWeight: '700', color: 'var(--ink)' }}>{row.form}</td>
                                                <td style={{ padding: '6px 0', width: '48px', textAlign: 'right' }}>
                                                    <button aria-label={`Lyssna på ${row.form} · استمع إلى ${row.form}`} onClick={() => { HapticManager.light(); TTSManager.speak(row.form, 'sv'); }}
                                                        style={{ background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.1)', color: 'var(--ink)', width: '44px', height: '44px', borderRadius: '12px', cursor: 'pointer' }}>🔊</button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </GlassCard>
                        )}

                        {rootWords.length > 0 && (
                            <GlassCard title={rootLetters ? `Samma arabiska rot (${rootLetters}) · من نفس الجذر: ${rootLetters}` : "Samma arabiska rot · من نفس الجذر"} icon="🌱" color={primaryColor} testId="details-section-root">
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingTop: '4px' }}>
                                    {rootWords.map(rw => (
                                        <button key={rw[0]} data-testid="same-root-word" aria-label={rw[2] + ' · ' + rw[3]} onClick={() => handleSmartLink(rw[2])}
                                            style={{ background: 'var(--card)', padding: '12px 16px', borderRadius: '16px', flex: '1 1 30%', minWidth: '120px', minHeight: '44px', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.05)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                            <div style={{ fontWeight: '700', color: 'var(--ink)', fontSize: '0.95rem', whiteSpace: 'nowrap' }}>{rw[2]}</div>
                                            <div dir="rtl" style={{ fontSize: '0.85rem', color: primaryColor, fontFamily: '"Tajawal", sans-serif', opacity: 0.9 }}>{rw[3]}</div>
                                        </button>
                                    ))}
                                </div>
                            </GlassCard>
                        )}
                        {relatedWords.length > 0 && (
                        <GlassCard title="Liknande ord · كلمات مشابهة" icon="✨" color={primaryColor} testId="details-section-similar">
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingBottom: '0', paddingTop: '4px' }}>
                                {relatedWords.map(rw => (
                                    <button key={rw[0]} onClick={() => handleSmartLink(rw[2])}
                                        style={{ background: 'var(--card)', padding: '16px 20px', borderRadius: '18px', flex: '1 1 30%', minWidth: '135px', minHeight: '80px', cursor: 'pointer', border: '1px solid rgba(255,255,255,0.05)', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
                                        <div style={{ fontWeight: '700', color: 'var(--ink)', fontSize: '1rem', marginBottom: '6px', whiteSpace: 'nowrap' }}>{rw[2]}</div>
                                        <div dir="rtl" style={{ fontSize: '0.85rem', color: primaryColor, fontFamily: '"Tajawal", sans-serif', opacity: 0.9 }}>{rw[3]}</div>
                                    </button>
                                ))}
                            </div>
                        </GlassCard>
                        )}
                        {(similarFavorites.length > 0) && (
                            <GlassCard title="Liknande sparade ord · كلمات مشابهة حفظتها" icon="⭐" color={primaryColor} delay={0}>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', paddingBottom: '0' }}>
                                    {similarFavorites.map(w => (
                                        <button key={w[0]} onClick={() => handleSmartLink(w[2])}
                                            style={{ background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.08)', padding: '12px 18px', borderRadius: '16px', flex: '1 1 30%', color: 'var(--ink)', fontSize: '0.9rem', fontWeight: '600', cursor: 'pointer', whiteSpace: 'nowrap', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
                                            <span>{w[2]}</span><span style={{ fontSize: '0.75rem', color: primaryColor }}>{w[3]}</span>
                                        </button>
                                    ))}
                                </div>
                            </GlassCard>
                        )}
                        <GlassCard title="Dina anteckningar · ملاحظاتك" icon="✍️" color={primaryColor} delay={0.4}>
                            <textarea value={note} onChange={e => setNote(e.target.value)} placeholder="اكتب ملاحظة..."
                                style={{ width: '100%', minHeight: '85px', background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.06)', borderRadius: '14px', padding: '14px', color: 'var(--ink)', fontSize: '0.9rem', resize: 'none', marginBottom: '12px' }} />
                            <button onClick={handleSaveNote} disabled={isSavingNote}
                                style={{ width: '100%', padding: '13px', borderRadius: '14px', background: `linear-gradient(135deg, ${primaryColor}, ${primaryColor}bb)`, border: 'none', color: '#ffffff', fontWeight: '600', fontSize: '0.95rem', cursor: 'pointer', opacity: isSavingNote ? 0.6 : 1, boxShadow: `0 8px 25px ${primaryColor}30` }}>
                                {isSavingNote ? '⏳ جاري الحفظ...' : '💾 حفظ الملاحظة'}
                            </button>
                        </GlassCard>
                    </>
                ) : (
                    <>

                        <PronunciationLab word={swe} />
                        <div style={{ height: '14px' }} />
                        <MiniQuiz wordData={wordData} />
                        <div style={{ height: '14px' }} />
                        {exSwe && (
                            <SentenceBuilder sentence={exSwe} translation={exArb} color={primaryColor} />
                        )}

                    </>
                )}
            </div>





            <div className="details-action-bar" data-testid="details-action-bar" role="group" aria-label="Ordåtgärder · إجراءات الكلمة">
                <button data-testid="details-study" onClick={() => { HapticManager.light(); setShowFlipCard(true); }}>🎓 Studera · <span dir="rtl">ادرس</span></button>
                <button data-testid="details-favorite" aria-pressed={isFav} onClick={toggleFavorite}>{isFav ? '⭐' : '☆'} Favorit · <span dir="rtl">مفضلة</span></button>
                <button data-testid="details-share" onClick={async () => { HapticManager.light(); const text = buildWordShareText(swe, arb, type, exSwe, exArb); try { if ((navigator as any).share) await (navigator as any).share({ title: `${swe} · ${arb}`, text }); else { await navigator.clipboard.writeText(text); showToast('Kopierat · نُسخت الكلمة كنص ✓'); } } catch { /* ألغى المستخدم المشاركة */ } }}>↗ Dela · <span dir="rtl">شارك</span></button>
            </div>
            <div style={{ height: '120px', flexShrink: 0 }} />
        </div>
    );
};
