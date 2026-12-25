import { compareArabic362 } from './utils/arabic-search.util';
import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { SearchResult, SearchStats } from './services/search.service';
import { SearchHistoryManager } from './services/search-history.service';
import { FavoritesManager } from './services/favorites.service';
import { TypeColorSystem, TypeColors } from './utils/type-color.util';
import { TTSManager } from './services/tts.service';
import { showToast, ThemeManager, HapticManager, measurePerformance, VoiceSearchManager } from './utils/utils';
import { detectVoiceLang } from './utils/voiceLang';
import { DailyContentService, DailyContent } from './services/daily-content.service';
import { DetailsView } from './DetailsView';
import { REMINDER_OPEN_EVENT, REMINDER_STUDY_EVENT, REMINDER_SNOOZE_EVENT, REMINDER_OPEN_ISLAMIC_EVENT, initReminderOpenListener, scheduleSnoozeReminder } from './services/reminder.service';
import { QuizComponent } from './components/QuizComponent';
import { DailyCard } from './components/DailyCard';
import { MistakesView } from './MistakesView';
import { mistakesManager } from './services/mistakes.service';
import { HomeExtras, buildLinesCardImage, resultsCardLines } from './components/HomeExtras';
import { SituationLists } from './components/SituationLists';
import { IslamicScreen, getIslamicFavorites, toggleIslamicFavorite } from './components/IslamicScreen';
import { dialectMatches, DIALECT_TERMS } from './data/dialectData';
import StudyView from './views/Study/StudyView';
import { QuizStats } from './services/quiz-stats.service';
import { SHELL_VERSION } from './version';
import { Achievements } from './services/achievements.service';
// @ts-ignore
import FullSettings from './views/Settings/FullSettings';
import LearnView from './views/Learn/LearnView';
import GamesView from './views/Games/GamesView';
import ProfileView from './views/Profile/ProfileView';
import AddWordView from './views/Add/AddWordView';
import ChangelogView from './views/Settings/ChangelogView';
import DeviceInfoView from './views/Settings/DeviceInfoView';
import SplashView from './views/Welcome/SplashView';

// --- Error Boundary ---
class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean }> {
    constructor(props: any) { super(props); this.state = { hasError: false }; }
    static getDerivedStateFromError() { return { hasError: true }; }
    componentDidCatch(error: any, info: any) { console.error("HomeView Crash:", error, info); }
    render() {
        if (this.state.hasError) return (
            <div style={{ padding: 40, textAlign: 'center', backgroundColor: '#121212', height: '100vh', color: 'white' }}>
                <h2 style={{ color: '#ff4d4d' }}>Något gick fel · حدث خطأ</h2>
                <button onClick={() => window.location.reload()} style={{ padding: '10px 20px', background: '#3b82f6', border: 'none', borderRadius: '8px', color: 'white', marginTop: '20px' }}>Ladda om · إعادة التحميل</button>
            </div>
        );
        return this.props.children;
    }
}

// --- UI Components ---

const WordCard = React.memo(({ word, isFav, onClick, onToggleFav, accentColor, density = 'compact', arabicQuery = false }: any) => {
    const [isPlaying, setIsPlaying] = useState(false);
    if (!word) return null;

    const typeInfo = TypeColorSystem.detect(word.type, word.swedish, word.forms, word.gender, word.arabic);
    const svLen = String(word.swedish || '').length;
    const arLen = String(word.arabic || '').length;
    const svFont = svLen > 42 ? '0.82rem' : svLen > 30 ? '0.88rem' : svLen > 18 ? '0.92rem' : '0.98rem';
    const twoLine = svLen > 22 || arLen > 26 || svLen + arLen > 42;
    const arFont = arLen > 70 ? '0.8rem' : arLen > 38 ? '0.86rem' : '0.92rem';
    const primaryColor = typeInfo?.color?.primary || accentColor;

    const handleSpeak = async (e: React.MouseEvent | React.TouchEvent) => {
        e.stopPropagation();
        if (isPlaying) return;
        HapticManager.light();
        setIsPlaying(true);
        try { await TTSManager.speak(word.swedish, 'sv'); } catch { /* TTS may fail on some devices, ignore */ }
        finally { setTimeout(() => setIsPlaying(false), 1500); }
    };

    const handleFav = (e: React.MouseEvent | React.TouchEvent) => {
        e.stopPropagation();
        HapticManager.medium();
        onToggleFav(word.id.toString());
    };

    const handleCopy = (e: React.MouseEvent | React.TouchEvent) => {
        e.stopPropagation();
        HapticManager.light();
        navigator.clipboard.writeText(`${word.swedish} - ${word.arabic}`);
        showToast('Kopierat! · تم النسخ!', 'success');
    };

    // صف نتيجة مضغوط نحو 70px (3.3.6): كلمة وترجمة ونقطة نوع ونجمة وسماعة،
    // والتعريف والصيغ والمثال في التفاصيل لا في النتيجة.
    if (density === 'compact') {
        let pressTimer: any = null; let longPressed = false;
        const clearPress = () => { if (pressTimer) clearTimeout(pressTimer); pressTimer = null; };
        return (
            <div className={`smart-card smart-card-compact ${twoLine ? 'compact-two-line' : 'compact-one-line'} ${isFav ? 'is-favorite' : 'not-favorite'}`} data-testid="result-row-compact" data-layout={twoLine ? 'two-line' : 'one-line'} data-longpress="speak" title="اضغط مطولاً لقراءة الكلمة" data-favorite={isFav ? '1' : '0'}
                onPointerDown={(e) => { if ((e.target as HTMLElement).closest('button')) return; longPressed = false; clearPress(); pressTimer = setTimeout(() => { longPressed = true; handleSpeak(e as any); }, 550); }}
                onPointerUp={clearPress} onPointerLeave={clearPress} onPointerCancel={clearPress}
                onContextMenu={(e) => e.preventDefault()}
                onClick={(e) => { if (longPressed) { e.preventDefault(); e.stopPropagation(); longPressed = false; return; } onClick(e); }}
                style={{ '--glow-color': primaryColor, background: isFav ? 'var(--fav-bg)' : undefined, borderColor: isFav ? '#f59e0b' : undefined } as React.CSSProperties}>
                                <div className="compact-text">
                    <div className="compact-line-sv">
                        <span className="compact-type-dot" data-testid="type-dot" style={{ background: primaryColor }} aria-hidden="true"></span>
                        <div className="compact-swedish" style={{ fontSize: svFont }}>{typeInfo?.gender ? `${typeInfo.gender} ` : ''}{word.swedish || 'Inget svenskt ord'}</div>
                                                                        
                    </div>
                    <div className="compact-arabic" dir="rtl" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', flexWrap: 'nowrap', gap: 6 }}><span className={`compact-arabic-text${(word.arabic||"").length>26?" compact-arabic-wrap":""}`} style={{ fontSize: arFont }}>{word.arabic || 'لا توجد ترجمة'}</span>{word.compoundPart && <span data-testid="compound-badge" className="phrase-badge">كلمة مركبة</span>}</div>
                </div>
                <div className="compact-btns"><button className={`smart-btn icon-only compact-btn fav-star ${isFav ? 'active is-favorite' : 'not-favorite'}`} data-testid="fav-star" onClick={(e) => handleFav(e as any)}
                    aria-label={isFav ? `Ta bort ${word.swedish} från favoriter / احذف ${word.swedish} من المفضلة` : `Spara ${word.swedish} i favoriter / احفظ ${word.swedish} في المفضلة`}
                    title={isFav ? 'Sparad · محفوظ' : 'Spara · حفظ'}>
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill={isFav ? '#f59e0b' : 'none'} stroke={isFav ? '#d97706' : '#9ca3af'} strokeWidth="2"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon></svg>
                </button></div>
            </div>
        );
    }

    return (
        <div
            className={`smart-card ${isFav ? 'is-favorite' : 'not-favorite'}`}
            data-testid="result-row-comfortable"
            data-favorite={isFav ? '1' : '0'}
            onClick={onClick}
            style={{ '--glow-color': primaryColor, background: isFav ? 'var(--fav-bg)' : undefined, borderColor: isFav ? '#f59e0b' : undefined } as React.CSSProperties}
        >
            {/* Progress Bar */}
            <div className="progress-bar">
                <div className="progress-fill" style={{ background: primaryColor, width: isFav ? '100%' : '30%' }}></div>
            </div>

            <div className="smart-inner">
                {/* Header: Status + Type + Actions */}
                <div className="smart-header">
                    <div className="header-left">
                        <span data-testid="type-badge" className="type-label" style={{ color: primaryColor }}>
                            <span className={`status-dot ${isFav ? 'mastered' : 'learning'}`} aria-hidden="true"></span>
                            {typeInfo?.color?.label ? `${typeInfo.color.label.sv} · ${typeInfo.color.label.ar}` : word.type}
                        </span>
                    </div>
                    <div className="smart-actions">
                        <button className={`smart-btn icon-only ${isPlaying ? 'active' : ''}`}
                            onClick={(e) => handleSpeak(e as any)}
                            aria-label={`Lyssna på ${word.swedish} · استمع إلى ${word.swedish}`}
                            title="Lyssna · استمع">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon>
                                <path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path>
                            </svg>
                        </button>
                        <button className="smart-btn icon-only"
                            onClick={(e) => handleCopy(e as any)}
                            aria-label={`Kopiera ${word.swedish} · انسخ ${word.swedish}`}
                            title="Kopiera · نسخ">
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                            </svg>
                        </button>
                        <button className={`smart-btn icon-only fav-star ${isFav ? 'active is-favorite' : 'not-favorite'}`} data-testid="fav-star"
                            onClick={(e) => handleFav(e as any)}
                            aria-label={isFav ? `Ta bort ${word.swedish} från favoriter / احذف ${word.swedish} من المفضلة` : `Spara ${word.swedish} i favoriter / احفظ ${word.swedish} في المفضلة`}
                            title={isFav ? 'Sparad · محفوظ' : 'Spara · حفظ'}
                            >
                            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="20" height="20" fill={isFav ? '#f59e0b' : 'none'} stroke={isFav ? '#d97706' : '#9ca3af'} strokeWidth="2">
                                <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"></polygon>
                            </svg>
                        </button>
                    </div>
                </div>

                {/* الكلمة وترجمتها جنباً إلى جنب بلا فراغ مهدور (إصلاح لقطة محمد) */}
                <div className="smart-body">
                    <div className="smart-word-col">
                        <div className="swedish-text">
                            {word.swedish || 'Inget svenskt ord'}
                        </div>
                        {word.forms && (
                            <div className="forms-text">{word.forms}</div>
                        )}
                    </div>
                    <div className="arabic-text smart-translation" dir="rtl">
                        {word.arabic || 'لا توجد ترجمة'}{arabicQuery && word.rootLetters && <span data-testid="root-badge" className="root-letters-badge" dir="rtl" title="حروف الجذر">{word.rootLetters}</span>}{word.meaningsCount > 1 && <span data-testid="meanings-badge" className="meanings-badge">{word.meaningsCount} معانٍ</span>}{isFav && <span data-testid="favorite-badge" className="favorite-badge">⭐ في مفضلتي</span>}{word.compoundPart && <span data-testid="compound-badge" className="phrase-badge">كلمة مركبة</span>}
                    </div>
                </div>

                {/* Definition */}
                {(word.definition || word.example) && (
                    <div className="definition-text">
                        {word.definition || word.example}
                    </div>
                )}
            </div>
        </div>
    );
}, (p, n) => p.word.id === n.word.id && p.isFav === n.isFav && p.accentColor === n.accentColor && p.density === n.density && p.word.phraseMatch === n.word.phraseMatch && p.word.compoundPart === n.word.compoundPart && p.word.meaningsCount === n.word.meaningsCount && p.arabicQuery === n.arabicQuery && p.word.rootLetters === n.word.rootLetters && p.word.exactPinned === n.word.exactPinned);

// --- Sub Views ---

// --- Main Container ---

/** ترجمة بديل البحث الصوتي من القاموس نفسه (3.3.3): سويدي بعربيته، وعربي بسويديته. */
export function voiceAltTranslation(alt: string): string {
    const data: any[][] = (window as any).dictionaryData || [];
    const q = alt.trim().toLowerCase();
    if (!q) return '';
    const rows = data.filter(r => String(r[2] || '').trim().toLowerCase() === q);
    if (rows.length) {
        const noun = rows.find(r => String(r[1] || '').toLowerCase().includes('substantiv'));
        return String((noun || rows[0])[3] || '');
    }
    const arRow = data.find(r => String(r[3] || '').trim() === alt.trim());
    return arRow ? String(arRow[2] || '') : '';
}

const HomeViewInner: React.FC = () => {
    const [searchTerm, setSearchTerm] = useState('');
    const [activeTab, setActiveTab] = useState('search');
    const [results, setResults] = useState<SearchResult[]>([]);
    const [suggestions, setSuggestions] = useState<string[]>([]);
    const [aiNotice, setAiNotice] = useState(false);
    const [googleAiOpen, setGoogleAiOpen] = useState(false);
    // قاموسي (3.6.2): شاشة واضحة بكل كلمات محمد المحفوظة وعدّادها
    const [myDictOpen362, setMyDictOpen362] = useState(false);
    const [myDictQuery362, setMyDictQuery362] = useState('');
    const [myDictEdit362, setMyDictEdit362] = useState<any>(null);
    const [googleInside, setGoogleInside] = useState(false);
    const [serverAr360, setServerAr360] = useState('');
    const [serverState360, setServerState360] = useState<'idle'|'loading'|'done'|'error'>('idle');
    const [customAr, setCustomAr] = useState('');
    const [customSaveNotice361, setCustomSaveNotice361] = useState('');
    const [customWords, setCustomWords] = useState<any[]>(() => { try { return JSON.parse(localStorage.getItem('snabba_custom_words') || '[]'); } catch { return []; } });
    const saveCustomWords = (list: any[]) => { setCustomWords(list); try { localStorage.setItem('snabba_custom_words', JSON.stringify(list)); } catch {} };
    const [visibleCount, setVisibleCount] = useState(20);
    const [history, setHistory] = useState<string[]>([]);
    const [searchFocused, setSearchFocused] = useState(false);
    const [isDataReady, setIsDataReady] = useState(false);
    const [lexinSearchReady, setLexinSearchReady] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [favoritesSet, setFavoritesSet] = useState<Set<string>>(new Set());
    // ضغطة النجمة تحدّث مكانها فقط (3.3.8): مرجع لأحدث مفضلة يقرأه البحث عند الحاجة
    // دون أن تكون المفضلة تبعية لأثر البحث، فلا إعادة بحث ولا تحميل ولا وميض ولا قفزة تمرير.
    const favoritesRef = useRef<Set<string>>(new Set());
    const [mistakesCount, setMistakesCount] = useState(0);
    const [selectedWordId, setSelectedWordId] = useState<number | null>(null);
    const [dailyContent, setDailyContent] = useState<DailyContent | null>(null);
    // لون التمييز الافتراضي يتبع السمة (3.4.7): سماوي #156f9f نهاراً
    // (تباين 5.05 على الخلفية) وسماوي ساطع #38b6e3 ليلاً (6.15 على البطاقة)،
    // بدل قيمة واحدة للوضعين. اختيار لون آخر صراحة يوقف التتبع.
    const themeAccent = () => document.documentElement.getAttribute('data-theme') === 'dark' ? '#38b6e3' : '#156f9f';
    const accentFollowsThemeRef = useRef(true);
    const [accentColor, setAccentColor] = useState(themeAccent);
    useEffect(() => {
        const obs = new MutationObserver(() => { if (accentFollowsThemeRef.current) setAccentColor(themeAccent()); });
        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
        return () => obs.disconnect();
    }, []);
    const [stats, setStats] = useState({ streak: 0, unlocked: 0, total: 0 });
    const [quizConfig, setQuizConfig] = useState<{ mode: 'normal' | 'review', words: string[] }>({ mode: 'normal', words: [] });
    const [isListening, setIsListening] = useState(false);
    // ما سمعه البحث الصوتي (3.3.1): يظهر رقاقة قابلة للتصحيح بضغطة
    const [voiceHeard, setVoiceHeard] = useState('');
    // نسبة ثقة التعرف الصوتي (3.3.7): تظهر فقط إن أعطاها النظام فعلاً
    const [voiceConfidence, setVoiceConfidence] = useState<number | null>(null);
    // كثافة النتائج (3.3.6): مضغوطة افتراضياً، تُحفظ وتتغير من الإعدادات
    const [density, setDensity] = useState<'compact' | 'comfortable'>(() => { try { return localStorage.getItem('snabba_density') === 'comfortable' ? 'comfortable' : 'compact'; } catch { return 'compact'; } });
    const [headerScrolled, setHeaderScrolled] = useState(false);
    // حقول البحث الاثنا عشر (3.4.2 بصورة محمد المعتمدة): مفعّلة افتراضياً
    // وتُحفظ، وإطفاء أي حقل يخفي نتائجه فوراً فعلاً في البحث.
    const ALL_FIELDS = { swedish: true, definition: true, forms: true, arabic: true, example: true, root: true, synonyms: true, compound: true, phrase: true, dialect: true, islamic: true, situations: true };
    const [searchFields, setSearchFields] = useState<Record<string, boolean>>(() => {
        try { return { ...ALL_FIELDS, ...JSON.parse(localStorage.getItem('snabba_search_fields') || '{}') }; } catch { return ALL_FIELDS; }
    });
    const [fieldsOpen, setFieldsOpen] = useState(false);
    const fieldsOnCount = Object.keys(ALL_FIELDS).filter(k => searchFields[k]).length;
    const setField = (key: string, on: boolean) => setSearchFields(prev => { const next = { ...prev, [key]: on }; try { localStorage.setItem('snabba_search_fields', JSON.stringify(next)); } catch {} return next; });
    const resetFields = () => setSearchFields(() => { try { localStorage.setItem('snabba_search_fields', JSON.stringify(ALL_FIELDS)); } catch {} return ALL_FIELDS; });
    // تركيبات حقول جاهزة (3.3.9): قاموس فقط أو عبارات فقط بضغطة، تُحفظ وتقيّد البحث فعلاً
    const applyFieldsPreset = (preset: Record<string, boolean>) => setSearchFields(() => { try { localStorage.setItem('snabba_search_fields', JSON.stringify(preset)); } catch {} return preset; });
    const DICTIONARY_ONLY_FIELDS = { swedish: true, definition: true, forms: true, arabic: true, example: true, root: true, synonyms: true, compound: true, phrase: true, dialect: false, islamic: false, situations: true };
    const PHRASES_ONLY_FIELDS = { swedish: false, definition: false, forms: false, arabic: false, example: false, root: false, synonyms: false, compound: false, phrase: true, dialect: true, islamic: true, situations: false };
    // تركيبة ثالثة (3.4.0): عامية وإسلامية فقط
    const DIALECT_ISLAMIC_FIELDS = { swedish: false, definition: false, forms: false, arabic: false, example: false, root: false, synonyms: false, compound: false, phrase: false, dialect: true, islamic: true, situations: false };
    // ترتيب نتائج البحث (3.4.0): يُحفظ ويُطبق فوراً، والأقرب افتراضياً
    const [sortMode, setSortMode] = useState<string>(() => { try { return localStorage.getItem('snabba_sort_mode') || 'auto'; } catch { return 'auto'; } });
    const [sortManual, setSortManual] = useState<boolean>(() => { try { return localStorage.getItem('snabba_sort_manual') === '1'; } catch { return false; } });
    const [sortOpen, setSortOpen] = useState(false);
    const chooseSort = (m: string) => { setSortMode(m); setSortManual(m !== 'auto'); setSortOpen(false); try { localStorage.setItem('snabba_sort_mode', m); localStorage.setItem('snabba_sort_manual', m === 'auto' ? '0' : '1'); } catch {} };
    const SORT_OPTIONS: Array<[string, string]> = [['auto', 'تلقائي حسب لغة البحث'], ['relevance', 'الأقرب'], ['swedish', 'السويدية أ-ي'], ['arabic', 'العربية أ-ي'], ['type', 'نوع الكلمة'], ['favorites', 'المفضلة أولاً'], ['shortest', 'الأقصر أولاً']];
    const effectiveSort = sortManual ? sortMode : (!searchTerm.trim() ? 'relevance' : /[\u0621-\u064A]/.test(searchTerm) ? 'arabic' : 'swedish');
    const sortLabel = (SORT_OPTIONS.find(o => o[0] === effectiveSort) || SORT_OPTIONS[0])[1];
    // تسمية قصيرة لزر الترتيب (3.6.1) حتى يظهر كاملاً غير مقصوص في الصف
    const sortShort361 = ({ swedish: 'السويدية', arabic: 'العربية', relevance: 'الأقرب', type: 'النوع', favorites: 'المفضلة', shortest: 'الأقصر' } as Record<string, string>)[effectiveSort] || sortLabel;
    // دمج المكرر (3.4.0): نفس الكلمة السويدية بمعانٍ عدة صف واحد بشارة عدد معانيه، ثم الترتيب المختار
    const displayResults = useMemo(() => {
        const merged: any[] = []; const byKey = new Map<string, any>();
        for (const r of results as any[]) {
            const k = String(r.swedish || '').normalize('NFC').trim().replace(/[\u2010-\u2015]/g, '-').replace(/\s*-\s*/g, '-').replace(/\s+/g, ' ').toLowerCase();
            const ex = k ? byKey.get(k) : null;
            if (ex) { ex.meaningsCount = (ex.meaningsCount || 1) + 1; if (!ex.phraseMatch && r.phraseMatch) ex.phraseMatch = true; if (!ex.compoundPart && r.compoundPart) ex.compoundPart = true; }
            else { const c = { ...r, meaningsCount: 1 }; if (k) byKey.set(k, c); merged.push(c); }
        }
        const bySv = (a: any, b: any) => String(a.swedish || '').localeCompare(String(b.swedish || ''), 'sv');
        // 3.6.2: النتائج القريبة الضعيفة (بلا مطابقة قوية) تبقى بترتيب
        // الأقرب من العامل في الوضع التلقائي، فلا يعيد الأبجدي Gumma
        // قبل Mumie. الترتيب اليدوي الصريح يبقى كما اختاره محمد.
        const near362 = !sortManual && merged.length > 0 && Math.max(...merged.map((r: any) => r.score || 0)) < 900;
        if (near362) merged.sort((a: any, b: any) => (b.score || 0) - (a.score || 0) || bySv(a, b));
        else switch (effectiveSort) {
            case 'swedish': merged.sort(bySv); break;
            case 'arabic': merged.sort((a, b) => compareArabic362(a.arabic, b.arabic) || bySv(a, b)); break;
            case 'type': merged.sort((a, b) => String(a.type || '').localeCompare(String(b.type || '')) || bySv(a, b)); break;
            case 'favorites': merged.sort((a, b) => (favoritesSet.has(String(b.id)) ? 1 : 0) - (favoritesSet.has(String(a.id)) ? 1 : 0)); break;
            case 'shortest': merged.sort((a, b) => String(a.swedish || '').length - String(b.swedish || '').length || bySv(a, b)); break;
        }
        // المطابقة الحرفية تتصدر دائماً مهما كان الترتيب (3.4.8): بحث Stark
        // أول نتيجة Stark نفسها حتى مع ترتيب العربية أ-ي.
        // 3.6.1: المطابقة المطوية القوية تتصدر دائماً مهما كان
        // الترتيب التلقائي، فلا تسبقها نتائج قريبة بمسافة تحرير.
        const fold361 = (w: string) => w.toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e');
        const qFold361 = fold361(searchTerm.trim());
        const strong361 = merged.filter((r: any) => { const sv = String(r.swedish || '').trim().toLowerCase(); return sv !== searchTerm.trim().toLowerCase() && fold361(sv) === qFold361; });
        if (strong361.length && effectiveSort !== 'relevance') return [...strong361, ...merged.filter((r: any) => !strong361.includes(r))];
        const q = searchTerm.trim().toLowerCase();
        if (q) {
            const exact = sortManual ? merged.filter((r: any) => String(r.swedish || '').trim().toLowerCase() === q || String(r.arabic || '').trim() === searchTerm.trim() || (effectiveSort !== 'relevance' && String(r.arabic || '').split(/[^\u0621-\u064A]+/).includes(searchTerm.trim()))) : [];
            if (exact.length) { exact.forEach((r: any) => { r.exactPinned = effectiveSort !== 'relevance'; }); return [...exact, ...merged.filter((r: any) => !exact.includes(r))]; }
        }
        return merged;
    }, [results, effectiveSort, sortManual, favoritesSet, searchTerm]);
    // عبارة التذكير المفتوحة بطاقتها نفسها (3.4.0)
    const [islamicFocusTerm, setIslamicFocusTerm] = useState('');
    const fieldsPresetActive = (preset: Record<string, boolean>) => Object.keys(preset).every(k => !!searchFields[k] === preset[k]);
    // مفضلة العبارات الإسلامية في تبويب مفضلتي (3.3.9): تُقرأ عند فتح التبويب، وحذفها يحدّث في مكانها
    const [islamicFavs, setIslamicFavs] = useState<string[]>(() => getIslamicFavorites());
    useEffect(() => { if (activeTab === 'favorites') setIslamicFavs(getIslamicFavorites()); }, [activeTab]);
    const islamicFavTerms = DIALECT_TERMS.filter(t => t.kind === 'islamic' && islamicFavs.includes(t.term)
        && (!searchTerm.trim() || t.term.includes(searchTerm.trim()) || t.meaningAr.includes(searchTerm.trim())));
    useEffect(() => {
        const onDensity = (e: any) => setDensity(e?.detail === 'comfortable' ? 'comfortable' : 'compact');
        window.addEventListener('snabba-density', onDensity);
        return () => window.removeEventListener('snabba-density', onDensity);
    }, []);
    // بدائل ما سمعه البحث الصوتي (3.3.2): رقائق قابلة للضغط
    const [voiceAlternatives, setVoiceAlternatives] = useState<string[]>([]);
    const [voiceLang, setVoiceLang] = useState<'sv-SE' | 'ar-SA'>(() => localStorage.getItem('snabba_voice_lang') === 'ar-SA' ? 'ar-SA' : 'sv-SE');
    const chooseVoiceLang = (lang: 'sv-SE' | 'ar-SA') => { setVoiceLang(lang); voiceLangRef.current = lang; localStorage.setItem('snabba_voice_lang', lang); };
    // بحث صوتي يقرأ النتيجة الأولى بصوت عالٍ (3.2.9)، ويُطفأ من رقاقة بجانب لغة الصوت
    const [voiceReadFirst, setVoiceReadFirst] = useState(() => { try { return localStorage.getItem('snabba_voice_read_first') !== '0'; } catch { return true; } });
    const voiceReadFirstRef = useRef(voiceReadFirst);
    const pendingVoiceReadRef = useRef(false);
    const voiceLangRef = useRef(voiceLang);
    useEffect(() => {
        const sync = () => {
            const lang = localStorage.getItem('snabba_voice_lang') === 'ar-SA' ? 'ar-SA' : 'sv-SE';
            setVoiceLang(lang); voiceLangRef.current = lang;
            const rf = localStorage.getItem('snabba_voice_read_first') !== '0';
            setVoiceReadFirst(rf); voiceReadFirstRef.current = rf;
        };
        window.addEventListener('snabba-voice-settings', sync);
        return () => window.removeEventListener('snabba-voice-settings', sync);
    }, []);
    const voiceRetryRef = useRef(0);
    // ضغط مطوّل على بديل البحث الصوتي ينطقه قبل اختياره (3.3.4)
    const altPressTimerRef = useRef<any>(null);
    const altPressSpokeRef = useRef(false);
    const startAltPress = (alt: string) => {
        altPressSpokeRef.current = false;
        clearTimeout(altPressTimerRef.current);
        altPressTimerRef.current = setTimeout(() => {
            altPressSpokeRef.current = true;
            HapticManager.light();
            TTSManager.speak(alt, /[\u0600-\u06FF]/.test(alt) ? 'ar' : 'sv');
        }, 500);
    };
    const cancelAltPress = () => clearTimeout(altPressTimerRef.current);
    const MAX_VOICE_RETRIES = 2;
    const toggleVoiceReadFirst = () => {
        const next = !voiceReadFirst;
        setVoiceReadFirst(next);
        voiceReadFirstRef.current = next;
        try { localStorage.setItem('snabba_voice_read_first', next ? '1' : '0'); } catch { /* ignore */ }
        if (!next) { pendingVoiceReadRef.current = false; TTSManager.stop(); }
        showToast(next ? 'Läser första träffen · سيقرأ النتيجة الأولى 🔊' : 'Uppläsning av · أُطفئت قراءة النتيجة الأولى 🔇');
    };
    // تبديل تلقائي بحسب آخر بحث مكتوب، والمبدّل اليدوي يبقى يعمل ويُحفظ
    useEffect(() => {
        const detected = detectVoiceLang(searchTerm);
        if (detected && detected !== voiceLang) chooseVoiceLang(detected);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [searchTerm]);

    const handleVoiceSearch = () => {
        HapticManager.light();
        if (!VoiceSearchManager.isSupported()) {
            showToast('Röstinmatning stöds inte här · البحث بالصوت غير مدعوم على هذا الجهاز 🎤');
            return;
        }
        if (isListening) { VoiceSearchManager.stop(); setIsListening(false); voiceRetryRef.current = 0; return; }
        voiceRetryRef.current = 0;
        const ok = VoiceSearchManager.init((transcript: string, isFinal: boolean, alternatives?: string[], confidence?: number) => {
            const clean = transcript.trim().replace(/[.!?]+$/, '');
            if (clean) { setSearchTerm(clean); setVoiceHeard(clean); }
            if (alternatives && alternatives.length > 1) setVoiceAlternatives(alternatives);
            setVoiceConfidence(typeof confidence === 'number' ? confidence : null);
            if (isFinal) { setIsListening(false); if (clean && voiceReadFirstRef.current) pendingVoiceReadRef.current = true; }
        }, () => setIsListening(false));
        if (!ok) {
            showToast('Röstinmatning stöds inte här · البحث بالصوت غير مدعوم على هذا الجهاز 🎤');
            return;
        }
        setIsListening(true);
        VoiceSearchManager.start(voiceLang);
        setTimeout(() => setIsListening(false), 8000);
    };

    const searchWorkerRef = useRef<Worker | null>(null);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        favoritesRef.current = new Set(FavoritesManager.getAll());
        setFavoritesSet(favoritesRef.current);

        // Real history only: a new user opens on a clean home screen
        setHistory(SearchHistoryManager.get());

        const savedColor = localStorage.getItem('snabba_accent_color');
        // Mohammed's rule: no violet anywhere - a saved violet accent
        // from an old version is replaced by teal (detected by hue).
        const isViolet = (hex: string) => {
            const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
            if (!m) return false;
            const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255;
            return b > 90 && b >= r && r > g + 15;
        };
        const themeDefaults = ['#156f9f', '#1b7fb8', '#38b6e3', 'theme'];
        if (savedColor && isViolet(savedColor)) {
            accentFollowsThemeRef.current = true;
            setAccentColor(themeAccent());
            localStorage.setItem('snabba_accent_color', 'theme');
        } else if (savedColor && themeDefaults.includes(savedColor.toLowerCase())) {
            accentFollowsThemeRef.current = true;
            setAccentColor(themeAccent());
        } else if (savedColor) { accentFollowsThemeRef.current = false; setAccentColor(savedColor); }

        const updateStats = () => {
            const s = QuizStats.getStats();
            const p = Achievements.getProgress();
            setStats({ streak: s.currentStreak || 0, unlocked: p.unlocked, total: p.total });
        };
        updateStats();

        const savedFontScale = localStorage.getItem('fontSizePercent');
        if (savedFontScale) {
            const scale = parseInt(savedFontScale) / 100;
            document.documentElement.style.setProperty('--app-font-scale', String(scale));
            document.documentElement.style.fontSize = `${16 * scale}px`;
        }

        const handleOpenQuiz = (e: Event) => {
            const detail = (e as CustomEvent).detail;
            if (detail) {
                setQuizConfig({ mode: detail.mode || 'normal', words: detail.words || [] });
            } else {
                setQuizConfig({ mode: 'normal', words: [] });
            }
            handleTabChange('quiz');
        };
        window.addEventListener('openQuiz', handleOpenQuiz);

        const unsubscribeFavorites = FavoritesManager.onChange((id, isFav) => {
            setFavoritesSet(prev => { const next = new Set(prev); if (isFav) next.add(id); else next.delete(id); favoritesRef.current = next; return next; });
        });

        // Real counters only: read the user's actual stored data,
        // never seeded/demo entries.
        setMistakesCount(mistakesManager.getMistakeCount());
        const unsubscribeMistakes = mistakesManager.onChange((count) => setMistakesCount(count));

        return () => {
            window.removeEventListener('openQuiz', handleOpenQuiz);
            unsubscribeFavorites();
            unsubscribeMistakes();
        };
    }, []);

    useEffect(() => {
        const worker = new Worker(new URL('./workers/search.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = (e) => {
            const { type, payload } = e.data;
            if (type === 'LEXIN_SEARCH_LOADED') {
                // Re-run the current search so Lexin-translation hits appear.
                setLexinSearchReady(true);
            }
            if (type === 'SEARCH_RESULT') {
                if (pendingVoiceReadRef.current) {
                    pendingVoiceReadRef.current = false;
                    const first = payload.results && payload.results[0];
                    if (first && (first.swedish || first.arabic)) {
                        voiceRetryRef.current = 0;
                        // قراءة النتيجة الأولى بلغة البحث فقط (3.3.0)
                        const lang = voiceLangRef.current;
                        (async () => {
                            try {
                                if (lang === 'ar-SA') { if (first.arabic) await TTSManager.speak(first.arabic, 'ar'); }
                                else if (first.swedish) await TTSManager.speak(first.swedish, 'sv');
                            } catch { /* TTS may fail on some devices, ignore */ }
                        })();
                    } else if (voiceRetryRef.current < MAX_VOICE_RETRIES && VoiceSearchManager.isSupported()) {
                        // لا نتيجة: إعادة استماع تلقائية بحدّ محاولتين فقط، لا حلقة لا نهائية
                        voiceRetryRef.current += 1;
                        showToast('Ingen träff, lyssnar igen · لا نتيجة، أستمع مجدداً 🎤');
                        setTimeout(() => {
                            setIsListening(true);
                            VoiceSearchManager.start(voiceLangRef.current);
                            setTimeout(() => setIsListening(false), 8000);
                        }, 700);
                    } else {
                        voiceRetryRef.current = 0;
                    }
                }
                setTimeout(() => {
                    setResults(payload.results);
                    setSuggestions(payload.suggestions || []);
                    setVisibleCount(20); // Reset count on new results
                    setIsLoading(false);
                }, 300);
            }
        };
        searchWorkerRef.current = worker;
        return () => worker.terminate();
    }, []);

    // ضغط التنبيه يفتح أقدم كلمة مستحقة مباشرة (3.3.3)
    useEffect(() => {
        const openWord = (word: string) => {
            const data: any[][] = (window as any).dictionaryData || [];
            const row = data.find(r => String(r[2] || '').trim().toLowerCase() === word.trim().toLowerCase());
            setActiveTab('search');
            if (row) { setSelectedWordId(row[0] as any); window.history.pushState({ view: 'details', id: row[0] }, '', `?id=${row[0]}`); }
            else setSearchTerm(word);
        };
        const onEvent = (e: Event) => { const w = (e as CustomEvent).detail?.word; if (w) openWord(String(w)); };
        // زر دراسة في التنبيه (3.3.4): يفتح المراجعة وتبدأ بأقدم كلمة مستحقة
        const openStudy = () => { setSelectedWordId(null); setActiveTab('study'); };
        const onStudy = () => openStudy();
        window.addEventListener(REMINDER_OPEN_EVENT, onEvent);
        window.addEventListener(REMINDER_STUDY_EVENT, onStudy);
        const onSnooze = (e: any) => { scheduleSnoozeReminder(new Date(), e?.detail?.option || '1h'); };
        window.addEventListener(REMINDER_SNOOZE_EVENT, onSnooze);
        const openIslamic = (term?: string) => { setSelectedWordId(null); setIslamicFocusTerm(term || ''); setActiveTab('islamic'); };
        const onIslamic = (e: Event) => openIslamic(String((e as CustomEvent).detail?.term || ''));
        window.addEventListener(REMINDER_OPEN_ISLAMIC_EVENT, onIslamic);
        const stopNative = initReminderOpenListener(openWord, openStudy, openIslamic);
        return () => { window.removeEventListener(REMINDER_OPEN_EVENT, onEvent); window.removeEventListener(REMINDER_STUDY_EVENT, onStudy); window.removeEventListener(REMINDER_SNOOZE_EVENT, onSnooze); window.removeEventListener(REMINDER_OPEN_ISLAMIC_EVENT, onIslamic); stopNative(); };
    }, []);

    useEffect(() => {
        const h = () => setSelectedWordId(window.history.state?.id || null);
        window.addEventListener('popstate', h);
        return () => {
            window.removeEventListener('popstate', h);
        };
    }, []);

    useEffect(() => {
        const term = searchTerm.trim().toLowerCase();
        if (!isDataReady) return;
        const mode = activeTab === 'favorites' ? 'favorites' : 'all';
        if (!term && mode !== 'favorites') { setResults([]); return; }
        setIsLoading(true);
        (window as any).__snabbaSearchCount = ((window as any).__snabbaSearchCount || 0) + 1;
        searchWorkerRef.current?.postMessage({
            type: 'SEARCH',
            payload: { options: { query: term, mode: mode, type: 'all', sort: 'relevance', fields: searchFields }, favIds: Array.from(favoritesRef.current) }
        });
    }, [searchTerm, activeTab, isDataReady, lexinSearchReady, searchFields]);

    const handleTabChange = (tab: string) => {
        HapticManager.light();

        const update = () => {
            setActiveTab(tab);
            setSearchTerm('');
            setResults([]);
            setVisibleCount(50);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        };

        if ((document as any).startViewTransition) {
            (document as any).startViewTransition(update);
        } else {
            update();
        }
    };

    const handleScroll = useCallback(() => {
        if (!scrollContainerRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        setHeaderScrolled(scrollTop > 40);
        if (scrollTop + clientHeight >= scrollHeight - 300) {
            if (visibleCount < results.length) {
                setVisibleCount(prev => prev + 20);
            }
        }
    }, [visibleCount, results.length]);

    const handleWordClick = useCallback((id: number, word?: string) => {
        HapticManager.light();
        if (word) {
            SearchHistoryManager.add(word);
            setHistory(SearchHistoryManager.get());
        }
        const change = () => {
            setSelectedWordId(id);
            window.history.pushState({ view: 'details', id }, '', `?id=${id}`);
        };
        if ((document as any).startViewTransition) {
            (document as any).startViewTransition(change);
        } else {
            change();
        }
    }, []);

    const handleOpenMistakeWord = useCallback((word: string) => {
        const data: any[][] = (window as any).dictionaryData || [];
        const row = data.find(r => String(r[2] || '').trim().toLowerCase() === word.trim().toLowerCase());
        // Dictionary ids are strings (Lexin003479); pass through as-is.
        if (row) handleWordClick(row[0] as any, word);
        else { handleTabChange('search'); setTimeout(() => setSearchTerm(word), 50); }
    }, [handleWordClick]);

    // Stable identity: a fresh callback every render used to re-run the
    // splash boot effect and spawn duplicate init workers.
    const handleDataReady = useCallback((data: any[][]) => {
        (window as any).dictionaryData = data;
        setIsDataReady(true);
        setDailyContent(DailyContentService.getDailyContent(data));
        searchWorkerRef.current?.postMessage({
            type: 'INIT_DATA',
            payload: { data, lexinSearchUrl: new URL('data/lexin-search.json', window.location.href).href, lexinRefsUrl: new URL('data/lexin-refs.json', window.location.href).href }
        });
    }, []);

    if (!isDataReady) {
        return <SplashView onComplete={handleDataReady} />;
    }

    if (activeTab === 'quiz') return <QuizComponent onClose={() => handleTabChange('search')} mode={quizConfig.mode} targetWords={quizConfig.words} />;
    const renderContent = () => {
        if (selectedWordId) {
            return (
                <div style={{ flex: 1, position: 'relative', width: '100%', height: '100%', overflow: 'hidden', zIndex: 50 }}>
                    <ErrorBoundary><DetailsView wordId={selectedWordId} onBack={() => { setSelectedWordId(null); window.history.back(); }} /></ErrorBoundary>
                </div>
            );
        }

        return (
            <>
                <div style={styles.header} className={`app-header${headerScrolled ? ' app-header--scrolled' : ''}`}>
                    <div style={styles.topBar} className="app-topbar">
                        {/* Settings moved to dock */}
                        <div dir="ltr" data-testid="brand-capsule" data-accent-color={accentColor} style={{ ...styles.brandCapsule, boxShadow: `0 4px 18px ${accentColor}26`, whiteSpace: 'nowrap' }}>Snabba Lexin <span data-testid="app-version" dir="ltr" style={{ opacity: 0.85, fontSize: '0.82em', fontWeight: 800 }}>v{SHELL_VERSION}</span></div>

                    </div>
                    {(activeTab === 'search' || activeTab === 'favorites') && (
                        <div style={styles.searchRow} className="app-search-row">
                            <button data-testid="search-fields-button" aria-expanded={fieldsOpen} aria-label={`حقول البحث ${fieldsOnCount} من 12 · Sökfält ${fieldsOnCount} av 12`} onClick={() => setFieldsOpen(o => !o)}
                                style={{ flexShrink: 0, width: '82px', minHeight: '30px', height: '30px', borderRadius: '12px', border: 'none', background: 'var(--brand-fill)', color: '#fff', cursor: 'pointer', display: 'flex', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: '5px', padding: '2px 6px', boxSizing: 'border-box' }}>
                                <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                    <svg width="17" height="13" viewBox="0 0 24 18" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><line x1="2" y1="4" x2="22" y2="4"/><circle cx="16" cy="4" r="3" fill="var(--brand-fill)"/><line x1="2" y1="14" x2="22" y2="14"/><circle cx="8" cy="14" r="3" fill="var(--brand-fill)"/></svg>
                                    <span data-testid="search-fields-count" dir="ltr" style={{ background: '#fff', color: 'var(--brand-fill)', borderRadius: '999px', padding: '0 6px', fontWeight: 900, fontSize: '0.72rem', lineHeight: 1.5 }}>{fieldsOnCount}/12</span>
                                </span>
                                                            </button>
                            <div style={styles.searchBox} className="app-search-box">
                                                                <input id="searchInput" data-testid="search-input" type="text" dir={/[\u0600-\u06FF]/.test(searchTerm) ? 'rtl' : searchTerm ? 'ltr' : 'rtl'} placeholder="ابحث بالعربية أو السويدية" aria-label="Sök ord · ابحث عن كلمة" value={searchTerm} onFocus={() => { setSearchFocused(true); setHistory(SearchHistoryManager.get()); }} onBlur={(e) => { if (!e.currentTarget.closest('.app-header')?.contains(e.relatedTarget as Node)) setSearchFocused(false); }} onChange={(e) => { setSearchTerm(e.target.value); if (e.target.value !== voiceHeard) { setVoiceHeard(''); setVoiceAlternatives([]); } }} style={{ ...styles.premiumInput, fontSize: searchTerm.length > 26 ? '12px' : searchTerm.length > 18 ? '13px' : searchTerm.length > 14 ? '14px' : '16px', textAlign: /[\u0600-\u06FF]/.test(searchTerm) || !searchTerm ? 'right' : 'left', paddingLeft: /[\u0600-\u06FF]/.test(searchTerm) ? (searchTerm && results.length > 0 ? '128px' : '70px') : '12px', paddingRight: /[\u0600-\u06FF]/.test(searchTerm) || !searchTerm ? '12px' : (results.length > 0 ? '128px' : '70px') }} />
                                <button id="voiceSearchBtn" data-testid="voice-search" onClick={handleVoiceSearch}
                                    aria-pressed={isListening}
                                    aria-label={isListening ? 'Lyssnar, tryck för att stoppa · يستمع، اضغط للإيقاف' : voiceLang === 'ar-SA' ? 'ابحث بصوتك بالعربية · Sök med rösten på arabiska' : 'Sök med rösten på svenska · ابحث بصوتك بالسويدية'}
                                    title="Sök med rösten · ابحث بصوتك"
                                    style={{ position: 'absolute', ...((/[\u0600-\u06FF]/.test(searchTerm) || !searchTerm) ? { left: searchTerm ? '34px' : '4px' } : { right: searchTerm ? '34px' : '4px' }), zIndex: 2, top: '50%', transform: 'translateY(-50%)', width: '26px', height: '26px', minHeight: '26px', minWidth: '26px', padding: 0, borderRadius: '9px', border: '1px solid var(--glass-border)', background: isListening ? '#ef4444' : 'var(--bg-glass)', color: isListening ? '#fff' : 'var(--text-main)', fontSize: '13px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                    🎤
                                </button>
                                {searchTerm && <button data-testid="search-clear" aria-label="Rensa sökningen · امسح البحث" onMouseDown={(e) => e.preventDefault()} onClick={() => { setSearchTerm(''); setVoiceHeard(''); setVoiceAlternatives([]); document.getElementById('searchInput')?.focus(); }} style={{ position: 'absolute', ...((/[\u0600-\u06FF]/.test(searchTerm)) ? { left: '4px' } : { right: '4px' }), zIndex: 2, top: '50%', transform: 'translateY(-50%)', width: '26px', height: '26px', minHeight: '26px', minWidth: '26px', padding: 0, borderRadius: '9px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontSize: '13px', fontWeight: 900, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×</button>}
                                {searchTerm && results.length > 0 && <span data-testid="result-counter" dir="rtl" style={{ ...styles.resultCounterInside, ...((/[\u0600-\u06FF]/.test(searchTerm)) ? { left: '66px' } : { left: 'auto', right: '66px' }) }} role="status" aria-label={`${results.length} نتيجة`}>{results.length} نتيجة</span>}
                            </div>
                        </div>
                    )}
                    {(activeTab === 'search' || activeTab === 'favorites') && fieldsOpen && (
                        <div dir="rtl" data-testid="search-fields-panel" style={{ margin: '10px 20px 0', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '18px', padding: '10px 12px', boxSizing: 'border-box', color: 'var(--text-main)', textAlign: 'right' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2px' }}>
                                <h3 style={{ fontSize: '1rem', fontWeight: 900, margin: 0 }}>ابحث في</h3>
                                {fieldsOnCount === 12 && <span data-testid="search-fields-all-on" style={{ background: 'var(--brand-soft)', color: 'var(--brand-fill)', borderRadius: '999px', padding: '2px 10px', fontSize: '0.8rem', fontWeight: 800 }}>الكل مفعّل</span>}
                            </div>
                            {([['swedish','الكلمة السويدية'],['definition','التعريف السويدي'],['forms','الصيغ والتصريف'],['arabic','الترجمة العربية ومعناها'],['example','جملة المثال وترجمتها'],['root','الجذر العربي'],['synonyms','المرادفات والأضداد'],['compound','الكلمات المركبة المفككة'],['phrase','العبارات متعددة الكلمات'],['dialect','المصطلحات العامية'],['islamic','العبارات الإسلامية'],['situations','قوائم المواقف']] as const).map(([key, label]) => (
                                <div key={key} data-testid={`search-field-row-${key}`} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', borderTop: '1px solid var(--glass-border)', padding: '2px 0', minHeight: '30px', boxSizing: 'border-box' }}>
                                    <span style={{ fontWeight: 700, fontSize: '0.9rem', lineHeight: 1.25 }}>{label}</span>
                                    <button data-testid={`search-field-${key}`} role="switch" aria-checked={!!searchFields[key]} aria-label={label} onClick={() => setField(key, !searchFields[key])}
                                        style={{ flexShrink: 0, width: '44px', height: '24px', minHeight: '24px', borderRadius: '999px', border: 'none', cursor: 'pointer', background: searchFields[key] ? 'var(--brand-fill)' : '#c9d4cf', position: 'relative', padding: 0 }}>
                                        <span style={{ position: 'absolute', top: '3px', insetInlineStart: searchFields[key] ? '23px' : '3px', width: '18px', height: '18px', borderRadius: '50%', background: '#fff', color: 'var(--brand-fill)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.68rem', fontWeight: 900, transition: 'inset-inline-start .15s' }}>{searchFields[key] ? '✓' : ''}</span>
                                    </button>
                                </div>
                            ))}
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px' }}>
                                <button data-testid="search-fields-preset-dictionary" aria-pressed={fieldsPresetActive(DICTIONARY_ONLY_FIELDS)} onClick={() => applyFieldsPreset(DICTIONARY_ONLY_FIELDS)} style={{ flex: 1, minWidth: 0, minHeight: '40px', borderRadius: '14px', border: '1px solid var(--brand-fill)', padding: '4px 1px', whiteSpace: 'nowrap', background: fieldsPresetActive(DICTIONARY_ONLY_FIELDS) ? 'var(--brand-deep)' : 'var(--bg-glass)', color: fieldsPresetActive(DICTIONARY_ONLY_FIELDS) ? '#fff' : 'var(--text-main)', fontWeight: 900, fontSize: '0.78rem', cursor: 'pointer' }}>قاموس فقط</button>
                                <button data-testid="search-fields-preset-phrases" aria-pressed={fieldsPresetActive(PHRASES_ONLY_FIELDS)} onClick={() => applyFieldsPreset(PHRASES_ONLY_FIELDS)} style={{ flex: 1, minWidth: 0, minHeight: '40px', borderRadius: '14px', border: '1px solid var(--brand-fill)', padding: '4px 1px', whiteSpace: 'nowrap', background: fieldsPresetActive(PHRASES_ONLY_FIELDS) ? 'var(--brand-deep)' : 'var(--bg-glass)', color: fieldsPresetActive(PHRASES_ONLY_FIELDS) ? '#fff' : 'var(--text-main)', fontWeight: 900, fontSize: '0.78rem', cursor: 'pointer' }}>عبارات فقط</button>
                                <button data-testid="search-fields-preset-dialect-islamic" aria-pressed={fieldsPresetActive(DIALECT_ISLAMIC_FIELDS)} onClick={() => applyFieldsPreset(DIALECT_ISLAMIC_FIELDS)} style={{ flex: 1, minWidth: 0, minHeight: '40px', borderRadius: '14px', border: '1px solid var(--brand-fill)', padding: '4px 1px', whiteSpace: 'normal', lineHeight: 1.25, overflowWrap: 'anywhere', background: fieldsPresetActive(DIALECT_ISLAMIC_FIELDS) ? 'var(--brand-deep)' : 'var(--bg-glass)', color: fieldsPresetActive(DIALECT_ISLAMIC_FIELDS) ? '#fff' : 'var(--text-main)', fontWeight: 900, fontSize: '0.72rem', cursor: 'pointer' }}>عامية وإسلامية فقط</button>
                            </div>
                            <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '10px' }}>
                                <button data-testid="search-fields-all" onClick={resetFields} style={{ flex: 1, minHeight: '44px', borderRadius: '14px', border: 'none', background: 'var(--brand-deep)', color: '#fff', fontWeight: 900, fontSize: '1rem', cursor: 'pointer' }}>الكل</button>
                                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>يُحفظ اختيارك</span>
                            </div>
                            <div style={{ fontSize: '0.82rem', marginTop: '8px', fontWeight: 700 }}>إطفاء حقل يخفي نتائجه فوراً من البحث</div>
                        </div>
                    )}
                    {activeTab === 'search' && searchFocused && !searchTerm && (
                        <div dir="rtl" data-testid="recent-searches" style={{ marginTop: '10px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '18px', padding: '12px 14px', boxSizing: 'border-box', color: 'var(--text-main)' }}>
                            {history.length > 0 && (<>
                            <div data-testid="history-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', marginBottom: '6px' }}>
                                <h3 style={{ fontSize: '0.9rem', fontWeight: 800, margin: 0 }}>آخر عمليات البحث</h3>
                                <button data-testid="history-clear" onMouseDown={(e) => e.preventDefault()} onClick={() => { SearchHistoryManager.clear(); setHistory([]); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-main)', textDecoration: 'underline', fontSize: '0.85rem', fontWeight: 800, cursor: 'pointer', minHeight: '34px', padding: '4px 8px' }}>مسح الكل</button>
                            </div>
                            <div data-testid="history-chips">
                                {history.slice(0, 8).map((h) => (
                                    <div key={h.toLowerCase()} data-testid="history-row" style={{ display: 'flex', alignItems: 'center', gap: '2px', borderTop: '1px solid var(--glass-border)', minHeight: '48px', boxSizing: 'border-box' }}>
                                        <button data-testid="history-chip" dir="auto" onMouseDown={(e) => e.preventDefault()} onClick={() => setSearchTerm(h)} style={{ textAlign: 'right', background: 'transparent', border: 'none', color: 'var(--text-main)', fontSize: '0.95rem', fontWeight: 700, cursor: 'pointer', minHeight: '48px', padding: '4px 2px', maxWidth: '78%', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{h}{voiceAltTranslation(h) && <span dir="rtl" data-testid="history-translation" style={{ opacity: 0.75, fontWeight: 600 }}> · {voiceAltTranslation(h)}</span>}</button>
                                        <button data-testid="history-chip-remove" aria-label={`Ta bort ${h} · احذف ${h}`} onMouseDown={(e) => e.preventDefault()} onClick={() => { SearchHistoryManager.remove(h); setHistory(SearchHistoryManager.get()); }} style={{ background: 'transparent', border: 'none', color: 'var(--text-muted, #5c6f66)', fontSize: '0.85rem', cursor: 'pointer', minWidth: '34px', minHeight: '48px', padding: '4px' }}>✕</button>
                                    </div>
                                ))}
                            </div>
                            </>)}
                            <div data-testid="search-suggestions" style={{ marginTop: history.length > 0 ? '10px' : 0 }}>
                                <div style={{ fontSize: '0.85rem', fontWeight: 800, marginBottom: '8px' }}>اقتراحات سريعة</div>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                                    {['بيت', 'عمل', 'شكراً', 'مدرسة', 'طبيب', 'استخارة', 'hus', 'arbete'].map(q => (
                                        <button key={q} data-testid="search-suggestion" dir="auto" onMouseDown={(e) => e.preventDefault()} onClick={() => setSearchTerm(q)} style={{ background: 'var(--surface-secondary)', border: '1px solid var(--glass-border)', color: 'var(--text-main)', borderRadius: '999px', padding: '6px 14px', minHeight: '40px', cursor: 'pointer', fontWeight: 700 }}>{q}</button>
                                    ))}
                                </div>
                            </div>
                            <div dir="rtl" style={{ fontSize: '0.78rem', opacity: 0.75, marginTop: '8px', fontWeight: 600 }}>يظهر عند الضغط على البحث ويختفي عند الكتابة</div>
                        </div>
                    )}
                    {(activeTab === 'search' || activeTab === 'favorites') && voiceHeard && (
                        <div data-testid="voice-heard" role="status" style={{ display: 'flex', gap: '6px', justifyContent: 'flex-end', alignItems: 'center', marginTop: '8px', flexWrap: 'wrap' }}>
                            <span dir="rtl" style={{ fontSize: '0.85rem', fontWeight: 700 }}>🎤 سمعت: «{voiceHeard}»{voiceAltTranslation(voiceHeard) && <span data-testid="voice-heard-translation" dir="rtl"> · {voiceAltTranslation(voiceHeard)}</span>}{voiceConfidence !== null && <span data-testid="voice-confidence" dir="rtl"> · ثقة التعرف {Math.round(voiceConfidence * 100)}%</span>}</span>
                            <button data-testid="voice-heard-correct"
                                aria-label="Rätta det hörda · صحّح ما سمعته"
                                onClick={() => { const inp = document.getElementById('searchInput') as HTMLInputElement | null; if (inp) { inp.focus(); inp.select(); } }}
                                style={{ minHeight: '34px', padding: '6px 14px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #1b7fb8', background: 'var(--bg-glass)', color: 'var(--text-main)' }}>
                                ✏️ صحّح
                            </button>
                            <button data-testid="voice-heard-dismiss"
                                aria-label="Dölj · إخفاء"
                                onClick={() => { setVoiceHeard(''); setVoiceAlternatives([]); setVoiceConfidence(null); }}
                                style={{ minHeight: '34px', padding: '6px 12px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)' }}>
                                ✕
                            </button>
                            {voiceAlternatives.length > 1 && (
                                <span style={{ display: 'flex', gap: '6px', flexWrap: 'wrap', alignItems: 'center' }}>
                                    <span dir="rtl" style={{ fontSize: '0.8rem', opacity: 0.75, fontWeight: 700 }}>هل قصدت؟</span>
                                    {voiceAlternatives.map(alt => (
                                        <button key={alt} data-testid="voice-alternative"
                                            aria-pressed={alt === voiceHeard}
                                            aria-label={`Menade du ${alt} · هل قصدت ${alt}${voiceAltTranslation(alt) ? ' · ' + voiceAltTranslation(alt) : ''} · Håll inne för att höra · اضغط مطوّلاً لسماعه`}
                                            onPointerDown={() => startAltPress(alt)}
                                            onPointerUp={cancelAltPress}
                                            onPointerLeave={cancelAltPress}
                                            onPointerCancel={cancelAltPress}
                                            onContextMenu={(e) => e.preventDefault()}
                                            onClick={() => { if (altPressSpokeRef.current) { altPressSpokeRef.current = false; return; } setSearchTerm(alt); setVoiceHeard(alt); }}
                                            style={{ minHeight: '34px', padding: '6px 12px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #1b7fb8', background: alt === voiceHeard ? '#1b7fb8' : 'var(--bg-glass)', color: alt === voiceHeard ? '#fff' : 'var(--text-main)' }}>
                                            {alt}{voiceAltTranslation(alt) && <span dir="rtl" style={{ opacity: 0.85, fontWeight: 600 }}> · {voiceAltTranslation(alt)}</span>}
                                        </button>
                                    ))}
                                </span>
                            )}
                        </div>
                    )}
                </div>
                <div style={styles.contentArea}>
                    {['search', 'situations', 'islamic', 'favorites', 'mistakes', 'games', 'learn', 'profile', 'add', 'study'].includes(activeTab) && (
                        <div style={styles.scrollList} className="app-scroll" key={activeTab} ref={scrollContainerRef} onScroll={handleScroll}>
                            {activeTab === 'search' && !searchTerm && (
                                <div style={{ marginBottom: '8px' }} className="home-sections tab-content-active">
                                    <div className="home-greeting" dir="rtl">
                                        <div className="ds-kicker">قاموس سويدي عربي</div>
                                        <h1>ماذا تريد أن تتعلم اليوم؟</h1>
                                    </div>
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', padding: '0 4px', marginBottom: '10px' }}>
                                        <button
                                            data-testid="home-favorites-entry"
                                            onClick={() => handleTabChange('favorites')}
                                            aria-label={`مفضلتي · Mina favoriter (${favoritesSet.size})`}
                                            style={{ background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '18px', padding: '10px 14px', minHeight: '64px', cursor: 'pointer', color: 'var(--text-main)', textAlign: 'left', boxSizing: 'border-box', display: 'block', width: '100%' }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ fontSize: '1.3rem' }}>⭐</span>
                                                <span data-testid="home-favorites-count" style={{ background: '#1b7fb8', color: '#fff', fontSize: '0.85rem', padding: '2px 10px', borderRadius: '10px', fontWeight: 'bold' }}>{favoritesSet.size}</span>
                                            </div>
                                            <div dir="rtl" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '6px', textAlign: 'right' }}>مفضلتي</div>
                                            <div dir="rtl" style={{ fontSize: '0.85rem', opacity: 0.75, textAlign: 'right' }}>كلماتك المحفوظة</div>
                                        </button>
                                        <button
                                            data-testid="home-mistakes-entry"
                                            onClick={() => handleTabChange('mistakes')}
                                            aria-label={`أخطائي · Mina fel (${mistakesCount})`}
                                            style={{ background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '18px', padding: '10px 14px', minHeight: '64px', cursor: 'pointer', color: 'var(--text-main)', textAlign: 'left', boxSizing: 'border-box', display: 'block', width: '100%' }}
                                        >
                                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                                                <span style={{ fontSize: '1.3rem' }}>🎯</span>
                                                <span data-testid="home-mistakes-count" data-neutral={mistakesCount === 0 ? '1' : '0'} style={{ background: mistakesCount === 0 ? '#e2e8f0' : '#ef4444', color: mistakesCount === 0 ? '#334155' : '#fff', fontSize: '0.85rem', padding: '2px 10px', borderRadius: '10px', fontWeight: 'bold' }}>{mistakesCount}</span>
                                            </div>
                                            <div dir="rtl" style={{ fontWeight: 800, fontSize: '1.05rem', marginTop: '6px', textAlign: 'right' }}>أخطائي</div>
                                            <div dir="rtl" style={{ fontSize: '0.85rem', opacity: 0.75, textAlign: 'right' }}>كلمات أخطأت فيها</div>
                                        </button>
                                    </div>
                                    {dailyContent && dailyContent.type !== 'word' && <DailyCard content={dailyContent} onOpenSettings={() => setActiveTab('settings')} />}
                                    <button data-testid="home-my-dictionary-open" onClick={() => setMyDictOpen362(true)} style={{ width: '100%', minHeight: '48px', margin: '0 0 10px', borderRadius: '16px', border: '1px solid #1b7fb8', background: '#1b7fb8', color: '#fff', fontWeight: 900, fontSize: '1rem', cursor: 'pointer', boxSizing: 'border-box' }}>📖 قاموسي <span data-testid="home-my-dictionary-count" style={{ background: '#fff', color: '#0d4d73', borderRadius: '999px', padding: '1px 10px', marginInlineStart: '6px' }}>{customWords.length}</span></button>
                                    <HomeExtras onOpenLearn={() => handleTabChange('learn')} onOpenStudy={() => handleTabChange('study')} onOpenIslamic={() => { setIslamicFocusTerm(''); handleTabChange('islamic'); }} onSearch={(w) => setSearchTerm(w)} onOpenGoogleAi={() => { setCustomAr((customWords.find((c: any) => c.sv.toLowerCase() === searchTerm.trim().toLowerCase()) || {}).ar || ''); setGoogleAiOpen(true); }} />

                                </div>
                            )}
                            {activeTab === 'mistakes' && (
                                <MistakesView onBack={() => handleTabChange('search')} onOpenWord={handleOpenMistakeWord} />
                            )}
                            {(activeTab === 'search' || activeTab === 'favorites') && (
                                <div className="results-grid tab-content-active">
                                    {searchTerm && results.length > 0 && (
                                        <div dir="rtl" style={{ padding: '0 4px 6px' }}>
                                            <div data-testid="results-actions-row" style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                                            <button data-testid="sort-button" aria-expanded={sortOpen} aria-label={`ترتيب نتائج البحث: ${sortLabel}`} onClick={() => setSortOpen(o => !o)}
                                                style={{ flex: '1 1 0', minWidth: 0, boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap', minHeight: '31px', height: '31px', padding: '2px 6px', borderRadius: '999px', cursor: 'pointer', fontWeight: 900, border: '1px solid var(--brand-fill)', background: 'var(--brand-deep)', color: '#fff', fontSize: '0.78rem', textOverflow: 'ellipsis' }}>
                                                ⇅ ترتيب: {sortShort361}{effectiveSort === 'favorites' && <span data-testid="sort-favorites-count" style={{ background: '#fff', color: 'var(--brand-deep)', borderRadius: '999px', padding: '1px 9px', marginInlineStart: '8px', fontSize: '0.85rem' }}>⭐ {displayResults.filter((r: any) => favoritesSet.has(String(r.id))).length}</span>}
                                            </button>
                                            <button data-testid="results-share-image" aria-label="شارك النتائج المرتبة بصورة · Dela sorterade resultat som bild" onClick={async () => { const lines = resultsCardLines(searchTerm, sortLabel, displayResults); const blob = await buildLinesCardImage('Sökresultat', 'نتائج البحث', lines.slice(1)); if (!blob) return; const file = new File([blob], 'snabbalexin-sokresultat.png', { type: 'image/png' }); try { if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) await (navigator as any).share({ title: 'نتائج البحث · Sökresultat', text: lines.join('\n'), files: [file] }); else { const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = file.name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 4000); } } catch { /* ألغى المستخدم المشاركة */ } }}
                                                style={{ flex: '1 1 0', minWidth: 0, boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap', minHeight: '31px', height: '31px', padding: '2px 6px', borderRadius: '999px', cursor: 'pointer', fontWeight: 900, border: '1px solid var(--brand-fill)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontSize: '0.82rem' }}>
                                                🖼️ شاركها بصورة
                                            </button>
                                            <button data-testid="google-ai-open" onClick={() => { setCustomAr((customWords.find((c: any) => c.sv.toLowerCase() === searchTerm.trim().toLowerCase()) || {}).ar || ''); setGoogleAiOpen(true); }}
                                                style={{ flex: '0.8 1 0', minWidth: 0, boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap', minHeight: '31px', height: '31px', padding: '2px 6px', borderRadius: '999px', cursor: 'pointer', fontWeight: 900, border: '1px solid var(--brand-fill)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontSize: '0.82rem' }}>
                                                جوجل وذكاء
                                            </button>
                                            <button data-testid="results-my-dictionary-open" onClick={() => setMyDictOpen362(true)} style={{ flex: '0.8 1 0', minWidth: 0, boxSizing: 'border-box', overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis', minHeight: '31px', height: '31px', padding: '2px 6px', borderRadius: '999px', cursor: 'pointer', fontWeight: 900, border: '1px solid #1b7fb8', background: '#1b7fb8', color: '#fff', fontSize: '0.78rem' }}>📖 قاموسي ({customWords.length})</button>
                                            </div>
                                            {sortOpen && (
                                                <div data-testid="sort-panel" style={{ marginTop: '8px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '16px', padding: '8px', boxSizing: 'border-box' }}>
                                                    {SORT_OPTIONS.map(([mode, label]) => (
                                                        <button key={mode} data-testid={`sort-option-${mode}`} aria-pressed={sortMode === mode} onClick={() => chooseSort(mode)}
                                                            style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center', minHeight: '44px', padding: '6px 12px', borderRadius: '12px', cursor: 'pointer', fontWeight: 800, border: 'none', background: sortMode === mode ? 'var(--brand-deep)' : 'transparent', color: sortMode === mode ? '#fff' : 'var(--text-main)', fontSize: '0.98rem', textAlign: 'right' }}>
                                                            <span>{label}</span>{sortMode === mode && <span aria-hidden="true">✓</span>}
                                                        </button>
                                                    ))}
                                                    <div style={{ fontSize: '0.8rem', opacity: 0.75, padding: '4px 12px', fontWeight: 600 }}>يُحفظ اختيارك ويُطبق فوراً على النتائج</div>
                                                </div>
                                            )}
                                        </div>
                                    )}
                                    {searchTerm && results.length > 0 && (
                                        <div dir="rtl" data-testid="type-dot-legend" style={{ display: 'flex', gap: '8px', flexWrap: 'nowrap', overflow: 'hidden', whiteSpace: 'nowrap', padding: '0 4px 6px', fontSize: '0.72rem', opacity: 0.85 }}>
                                            <span>نوع الكلمة:</span>
                                            <span><i data-testid="legend-verb" style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: TypeColors.verb.primary, marginInlineEnd: 4 }} />فعل</span>
                                            <span><i data-testid="legend-noun" style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: TypeColors.en.primary, marginInlineEnd: 4 }} />اسم مذكر</span>
                                            <span><i data-testid="legend-ett" style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: TypeColors.ett.primary, marginInlineEnd: 4 }} />اسم محايد</span>
                                            <span><i data-testid="legend-adjective" style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: TypeColors.adjective.primary, marginInlineEnd: 4 }} />صفة</span>
                                            <span><i data-testid="legend-adverb" style={{ display: 'inline-block', width: 9, height: 9, borderRadius: '50%', background: TypeColors.adverb.primary, marginInlineEnd: 4 }} />ظرف</span>
                                        </div>
                                    )}
                                    {activeTab === 'favorites' && (
                                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '16px', padding: '0 4px' }}>
                                            <button
                                                onClick={() => handleTabChange('search')}
                                                aria-label="Tillbaka · رجوع"
                                                style={{ background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '12px', color: 'var(--text-main)', padding: '10px 14px', minHeight: '44px', cursor: 'pointer', fontWeight: 700 }}
                                            >
                                                ← رجوع
                                            </button>
                                            <h2 style={{ margin: 0, fontSize: '1.05rem', lineHeight: 1.25 }}>
                                                <span dir="rtl" style={{ display: 'block' }}>مفضلتي</span>

                                            </h2>
                                            <span data-testid="favorites-list-count" style={{ background: '#1b7fb8', color: '#fff', fontSize: '0.8rem', padding: '2px 10px', borderRadius: '10px', fontWeight: 'bold' }}>{favoritesSet.size + islamicFavs.length}</span>
                                        </div>
                                    )}
                                    {isLoading ? Array(5).fill(0).map((_, i) => <div key={i} style={{ ...styles.card, background: 'var(--surface-hover)', opacity: 0.5 }} className="shimmer"></div>) : (
                                        <>
                                            {suggestions.length > 0 && results.length > 0 && (
                                                <div dir="rtl" data-testid="did-you-mean" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', alignItems: 'center', padding: '4px 4px 10px' }}>
                                                    <span style={{ fontWeight: 700 }}>هل تقصد؟</span>
                                                    {suggestions.map(sg => (
                                                        <button key={sg} data-testid="search-suggestion" onClick={() => setSearchTerm(sg)} style={{ background: 'var(--bg-glass)', border: '1px solid #1b7fb8', color: 'var(--text-main)', borderRadius: '999px', padding: '8px 14px', minHeight: '40px', cursor: 'pointer', fontWeight: 700 }}>{sg}</button>
                                                    ))}
                                                </div>
                                            )}
                                            {activeTab === 'favorites' && islamicFavTerms.map(dt => (
                                                <div key={dt.term} dir="rtl" data-testid="favorites-islamic-card" style={{ background: 'var(--dialect-card-bg, #fff7d6)', border: '1px solid #b45309', borderRadius: '18px', padding: '14px 16px', margin: '0 4px 10px', color: 'var(--dialect-card-text, #5b2c04)', textAlign: 'right' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <strong style={{ fontSize: '1.15rem' }}>{dt.term}</strong>
                                                        <span data-testid="favorites-islamic-badge" style={{ background: '#92400e', color: '#fff', borderRadius: '999px', padding: '2px 10px', fontSize: '0.72rem', fontWeight: 800 }}>عبارة إسلامية</span>
                                                        <span style={{ background: '#92400e', color: '#fff', borderRadius: '999px', padding: '2px 10px', fontSize: '0.72rem', fontWeight: 800 }}>⭐ في مفضلتي</span>
                                                    </div>
                                                    <div style={{ marginTop: '6px', lineHeight: 1.7 }}>{dt.meaningAr}</div>
                                                    <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                                                        <span>المقابل السويدي التقريبي:</span>
                                                        <span dir="ltr" style={{ fontWeight: 800 }}>{dt.swedishApprox}</span>
                                                        <button data-testid="favorites-islamic-listen" aria-label={'استمع بالعربية إلى ' + dt.term} onClick={() => TTSManager.speak(dt.term, 'ar')} style={{ background: '#0d4d73', color: '#ffffff', border: '1px solid #0d4d73', borderRadius: '999px', padding: '6px 14px', minHeight: '40px', cursor: 'pointer', fontWeight: 800 }}>🔊 بالعربية</button>
                                                        <button data-testid="favorites-islamic-remove" aria-label={'أزل من مفضلتي: ' + dt.term} onClick={() => setIslamicFavs(toggleIslamicFavorite(dt.term))} style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #f59e0b', borderRadius: '999px', padding: '6px 14px', minHeight: '40px', cursor: 'pointer', fontWeight: 800, fontSize: '1.05rem' }}>★ إزالة</button>
                                                    </div>
                                                </div>
                                            ))}
                                            {activeTab === 'search' && searchTerm.trim().includes(' ') && isDataReady && !results.some((r: any) => r.phraseMatch) && (
                                                <div dir="rtl" data-testid="phrase-ai-card" style={{ background: 'var(--bg-glass)', border: '1px solid #1b7fb8', borderRadius: '16px', padding: '10px 12px', margin: '0 4px 8px', textAlign: 'right', color: 'var(--text-main)', fontSize: '15px', lineHeight: 1.45 }}>
                                                    <div style={{ fontWeight: 900, fontSize: '16px' }}>لم تجد عبارتك؟</div>
                                                    <div style={{ opacity: 0.85, marginTop: '2px', fontSize: '14px', lineHeight: 1.45 }}>اسأل الذكاء الاصطناعي فيشرحها بمثال. بحثك المحلي يعمل دائماً بلا إنترنت.</div>
                                                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                                                        <button data-testid="google-inside-results-open" onClick={() => { setGoogleAiOpen(true); translateInside360(); }} style={{ flex: '1 1 0', minHeight: '40px', height: '40px', borderRadius: '999px', border: 'none', background: '#1b7fb8', color: '#fff', fontWeight: 900, fontSize: '15px', cursor: 'pointer' }}>ترجم هنا داخلياً</button>
                                                        <button data-testid="ask-ai" onClick={() => setAiNotice(true)} style={{ flex: '1 1 0', minHeight: '40px', height: '40px', borderRadius: '999px', border: 'none', background: '#1b7fb8', color: '#fff', fontWeight: 900, fontSize: '15px', cursor: 'pointer' }}>✦ اسأل الذكاء الاصطناعي</button>
                                                    </div>
                                                    <div style={{ marginTop: '6px', fontSize: '13px', opacity: 0.85 }}>تنبيه: داخل الصفحة من قاموسك أو لصقك، بلا واجهة غير رسمية. إطار جوجل قد يُمنع؛ <a data-testid="google-translate" href={`https://translate.google.com/?sl=sv&tl=ar&text=${encodeURIComponent(searchTerm.trim())}&op=translate`} target="_blank" rel="noopener noreferrer">غوغل خارجياً</a> وترجمته قد تخطئ. الذكاء قد تكون له كلفة ولا يُرسل شيء دون موافقتك.</div>
                                                    {aiNotice && <div data-testid="ai-notice" style={{ marginTop: '6px', fontSize: '14px', lineHeight: 1.5 }}>الذكاء الاصطناعي غير مفعّل بعد: لا مفتاح مكشوف في التطبيق ولا دفع دون موافقتك، ويلزم خادم آمن أولاً. عبارتك محفوظة في بحثك المحلي وكلماتها ظاهرة في النتائج.</div>}
                                                </div>
                                            )}
                                            {activeTab === 'search' && searchTerm && customWords.filter((c: any) => c.sv.toLowerCase().includes(searchTerm.trim().toLowerCase()) || c.ar.includes(searchTerm.trim())).map((c: any) => { const two = c.sv.length > 22 || c.ar.length > 26 || c.sv.length + c.ar.length > 42; return (
                                                <div key={c.sv} dir="rtl" data-testid="custom-word-result" data-layout={two ? 'two-line' : 'one-line'} style={{ display: 'grid', gridTemplateAreas: two ? '"sv badge" "ar ar"' : '"sv ar badge"', gridTemplateColumns: two ? 'minmax(0,1fr) auto' : 'auto minmax(0,1fr) auto', gap: '2px 8px', alignItems: 'center', background: 'var(--fav-bg, #fff7d6)', border: '1px solid #f2b705', borderRadius: '16px', padding: '8px 12px', margin: '0 4px 6px', color: 'var(--text-main)', fontSize: '15px' }}>
                                                    <span dir="ltr" data-testid="custom-word-sv" style={{ gridArea: 'sv', fontWeight: 900, minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.25, textAlign: 'left' }}>{c.sv}</span><span data-testid="custom-word-ar" style={{ gridArea: 'ar', minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.4 }}>{c.ar}</span><span data-testid="custom-word-badge" style={{ gridArea: 'badge', fontSize: '12px', fontWeight: 800, whiteSpace: 'nowrap' }}>قاموسي</span>
                                                </div> ); })}
                                            {displayResults.slice(0, Math.min(visibleCount, 10)).map((word) => (
                                                <WordCard key={word.id} word={word} density={density} isFav={favoritesSet.has(word.id.toString())} onClick={() => handleWordClick(word.id, word.swedish)} onToggleFav={(id: string) => FavoritesManager.toggle(id)} accentColor={accentColor} arabicQuery={/[\u0621-\u064A]/.test(searchTerm)} />
                                            ))}
                                            {activeTab === 'search' && searchTerm && dialectMatches(searchTerm, 10).filter(dt => dt.kind === 'islamic' ? searchFields.islamic : searchFields.dialect).slice(0, 3).map(dt => (
                                                <div key={dt.term} dir="rtl" data-testid="dialect-card" onClick={() => { if (dt.kind === 'islamic') TTSManager.speak(dt.term, 'ar'); }} style={{ background: 'var(--dialect-card-bg, #fff7d6)', border: '1px solid #b45309', borderRadius: '14px', padding: '6px 10px', margin: '0 4px 8px', height: '66px', maxHeight: '66px', overflow: 'hidden', boxSizing: 'border-box', color: 'var(--dialect-card-text, #5b2c04)', cursor: dt.kind === 'islamic' ? 'pointer' : 'default' }}>
                                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap', overflow: 'hidden' }}>
                                                        <strong style={{ fontSize: '0.98rem', flex: '0 1 auto', minWidth: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dt.term}</strong><span data-testid="dialect-meaning" style={{ flex: '1 1 auto', minWidth: 0, fontSize: '0.86rem', lineHeight: 1.35, display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{dt.meaningAr}</span>
                                                        <span data-testid="dialect-badge" style={{ background: '#92400e', color: '#fff', borderRadius: '999px', padding: '1px 7px', fontSize: '0.68rem', fontWeight: 800, flex: '0 0 auto' }}>{dt.kind === 'islamic' ? 'عبارة إسلامية' : 'مصطلح عامي'}</span>
                                                    </div>
                                                            <div style={{ marginTop: '3px', display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', flexWrap: 'nowrap', overflow: 'hidden' }}>
                                                        <span>تقريبي:</span>
                                                        <span dir="ltr" data-testid="dialect-swedish" style={{ fontWeight: 800, flex: '1 1 auto', minWidth: 0, display: '-webkit-box', WebkitLineClamp: 1, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{dt.swedishApprox}</span>
                                                        <button data-testid="dialect-listen" aria-label={'استمع إلى ' + dt.swedishApprox} onClick={(e) => { e.stopPropagation(); TTSManager.speak(dt.swedishApprox, 'sv'); }} style={{ background: '#ffffff', color: '#5b2c04', border: '1px solid #b45309', borderRadius: '999px', padding: '1px 8px', minHeight: '30px', height: '30px', fontSize: '0.8rem', flex: '0 0 auto', cursor: 'pointer', fontWeight: 800 }}>🔊 استمع</button>
                                                        {dt.kind === 'islamic' && <button data-testid="dialect-listen-ar" aria-label={'استمع بالعربية إلى ' + dt.term} onClick={(e) => { e.stopPropagation(); TTSManager.speak(dt.term, 'ar'); }} style={{ background: '#0d4d73', color: '#ffffff', border: '1px solid #0d4d73', borderRadius: '999px', padding: '1px 8px', minHeight: '30px', height: '30px', fontSize: '0.8rem', flex: '0 0 auto', cursor: 'pointer', fontWeight: 800 }}>🔊 بالعربية</button>}
                                                        <span data-testid="dialect-note" style={{ fontSize: '0.72rem', opacity: 0.8 }}>ليست من Lexin</span>
                                                    </div>
                                                </div>
                                            ))}
                                            {displayResults.slice(10, visibleCount).map((word) => (
                                                <WordCard key={word.id} word={word} density={density} isFav={favoritesSet.has(word.id.toString())} onClick={() => handleWordClick(word.id, word.swedish)} onToggleFav={(id: string) => FavoritesManager.toggle(id)} accentColor={accentColor} arabicQuery={/[\u0621-\u064A]/.test(searchTerm)} />
                                            ))}
                                            {activeTab === 'favorites' && favoritesSet.size === 0 && islamicFavs.length === 0 && (
                                                <div data-testid="favorites-empty" style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-main)', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '20px', margin: '0 4px' }}>
                                                    <div style={{ fontSize: '2.2rem', marginBottom: '10px' }}>⭐</div>
                                                    <div dir="rtl" style={{ fontWeight: 800, fontSize: '1.1rem' }}>لا مفضلة بعد</div>
                                                    
                                                    <p dir="rtl" style={{ opacity: 0.75, margin: '10px 0 2px' }}>اضغط النجمة على أي كلمة لحفظها هنا.</p>
                                                    
                                                </div>
                                            )}
                                            {isDataReady && activeTab === 'favorites' && results.length === 0 && searchTerm && favoritesSet.size > 0 && <div style={styles.emptyState}>لا نتائج</div>}
                                            {isDataReady && activeTab === 'search' && results.length === 0 && searchTerm && (
                                                <div style={styles.emptyState} data-testid="search-no-results">
                                                    <div dir="rtl">لا نتائج</div>
                                                    {suggestions.length > 0 && (
                                                        <div style={{ marginTop: '16px' }}>
                                                            <div dir="rtl" style={{ fontWeight: 700, marginBottom: '10px' }}>هل تقصد؟</div>
                                                            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                                                                {suggestions.map(s => (
                                                                    <button key={s} data-testid="search-suggestion" aria-label={'Menade du ' + s + ' · هل تقصد ' + s} onClick={() => setSearchTerm(s)} style={{ background: 'var(--bg-glass)', border: '1px solid #1b7fb8', color: 'var(--text-main)', borderRadius: '999px', padding: '10px 18px', minHeight: '44px', cursor: 'pointer', fontWeight: 800, fontSize: '1rem' }}>{s}</button>
                                                                ))}
                                                            </div>
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </>
                                    )}
                                </div>
                            )}
                            {activeTab === 'situations' && <SituationLists onOpenIslamic={() => handleTabChange('islamic')} onSearch={(w) => { handleTabChange('search'); setTimeout(() => setSearchTerm(w), 60); }} />}
                            {activeTab === 'islamic' && <IslamicScreen focusTerm={islamicFocusTerm} />}
                            {activeTab === 'games' && <GamesView />}
                            {activeTab === 'learn' && (<div style={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0, width: '100%', boxSizing: 'border-box' }}>
                                <div dir="rtl" data-testid="learn-entries" style={{ display: 'flex', gap: '10px', padding: '0 4px 12px' }}>
                                    <button data-testid="learn-games-entry" onClick={() => handleTabChange('games')} style={{ flex: 1, minHeight: '48px', borderRadius: '14px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer' }}>🎮 ألعاب</button>
                                    <button data-testid="learn-study-entry" onClick={() => handleTabChange('study')} style={{ flex: 1, minHeight: '48px', borderRadius: '14px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer' }}>🎓 ادرس</button>
                                </div>
                                <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}><LearnView /></div>
                            </div>)}
                            {activeTab === 'study' && <StudyView onClose={() => handleTabChange('search')} />}
                            {activeTab === 'profile' && <ProfileView />}
                            {activeTab === 'add' && <AddWordView onBack={() => setActiveTab('search')} />}
                        </div>
                    )}
                    {/* Settings views outside scrollList to prevent nested scroll on iOS */}
                    {activeTab === 'settings' && (<>
                        <div dir="rtl" data-testid="settings-entries" style={{ display: 'flex', gap: '10px', padding: '12px 20px 0' }}>
                            <button data-testid="settings-profile-entry" onClick={() => handleTabChange('profile')} style={{ flex: 1, minHeight: '48px', borderRadius: '14px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer' }}>👤 حسابي</button>
                            <button data-testid="settings-add-entry" onClick={() => handleTabChange('add')} style={{ flex: 1, minHeight: '48px', borderRadius: '14px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer' }}>➕ إضافة كلمة</button>
                        </div>
                        <FullSettings
                            accentColor={accentColor}
                            onAccentChange={(c: string) => { const follows = ['#156f9f', '#38b6e3'].includes(c.toLowerCase()); accentFollowsThemeRef.current = follows; setAccentColor(follows ? themeAccent() : c); localStorage.setItem('snabba_accent_color', follows ? 'theme' : c); }}
                            onOpenChangelog={() => setActiveTab('changelog' as any)}
                            onOpenDeviceInfo={() => setActiveTab('device' as any)}
                        />
                    </>)}
                    {activeTab === 'changelog' && <ChangelogView onBack={() => setActiveTab('settings')} />}
                    {activeTab === 'device' && <DeviceInfoView onBack={() => setActiveTab('settings')} />}
                </div>
            </>
        );
    };

    const exactCustom358 = customWords.find((c: any) => c.sv.toLowerCase() === searchTerm.trim().toLowerCase());
    const exactResult358 = displayResults.find((r: any) => String(r.swedish || '').trim().toLowerCase() === searchTerm.trim().toLowerCase() || r.phraseMatch);
    const localAll360 = voiceAltTranslation(searchTerm.trim());
    const suggestedAr358 = exactCustom358?.ar || localAll360 || exactResult358?.arabic || '';
    const translateInside360 = async () => {
        setGoogleInside(true); setServerAr360('');
        const q = searchTerm.trim(); if (!q) { setServerState360('idle'); return; }
        if (suggestedAr358) { setCustomAr(suggestedAr358); setServerState360('idle'); return; }
        setCustomAr(''); setServerState360('loading');
        try {
            const res = await fetch('https://palai.cloud/snabba-api/translate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q }) });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.translation) throw new Error(data.error || 'translate failed');
            setServerAr360(String(data.translation)); setCustomAr(String(data.translation)); setServerState360('done');
        } catch { setServerState360('error'); }
    };
    return (
        <div style={styles.container} className="app-shell">
            {/* DEBUG: Yellow border - bottom aligns with Dock top */}
            <div style={{
                flex: 1,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
                marginBottom: 'var(--dock-height, calc(84px + env(safe-area-inset-bottom, 0px)))',
                transform: 'none',
                backgroundColor: 'transparent'
            }}>
                {renderContent()}
            </div>

            {/* Dock - Always visible */}
{googleAiOpen && (
    <div dir="rtl" data-testid="google-ai-screen" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 'var(--dock-height,96px)', zIndex: 150, background: 'var(--bg-app)', color: 'var(--text-main)', padding: 'calc(18px + env(safe-area-inset-top, 0px)) 16px 18px', overflowY: 'auto', boxSizing: 'border-box', fontSize: '15px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
            <strong data-testid="google-ai-title" style={{ fontSize: '17px', flex: 1, minWidth: 0, paddingInlineStart: '4px', lineHeight: 1.4 }}>بحث جوجل والذكاء الاصطناعي</strong>
            <button data-testid="google-ai-close" onClick={() => setGoogleAiOpen(false)} style={{ minHeight: '40px', padding: '6px 16px', borderRadius: '999px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 900, cursor: 'pointer' }}>إغلاق</button>
        </div>
        <input data-testid="google-ai-term" dir="auto" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder="اكتب كلمة أو عبارة سويدية أو عربية" aria-label="كلمة أو عبارة للبحث بجوجل والذكاء الاصطناعي" style={{ width: '100%', marginTop: '14px', fontSize: '18px', fontWeight: 800, padding: '12px 14px', borderRadius: '14px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', boxSizing: 'border-box' }} />
        <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <button data-testid="google-inside-open" onClick={translateInside360} style={{ flex: 1, minHeight: '44px', borderRadius: '999px', border: 'none', background: '#1b7fb8', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>ترجم هنا داخلياً</button>
            <button data-testid="ask-ai-screen" onClick={() => setAiNotice(true)} style={{ flex: 1, minHeight: '44px', borderRadius: '999px', border: 'none', background: '#1b7fb8', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>✦ اسأل الذكاء الاصطناعي</button>
        </div>
        {aiNotice && <div data-testid="ai-notice-screen" style={{ marginTop: '8px', fontSize: '14px', lineHeight: 1.5 }}>الذكاء الاصطناعي مجهّز على الخادم بسقف كلفة توافق عليه يومي وشهري ولا يُفعَّل إلا بموافقتك الصريحة على الكلفة: لا مفتاح مكشوف ولا دفع دون موافقتك.</div>}
        <div style={{ marginTop: '8px', fontSize: '13px', opacity: 0.85 }}>ترجمة جوجل الرسمية واجهة مدفوعة بمفتاح وفوترة لم توافق عليها بعد، فلا نستخدم واجهة غير رسمية ولا مفتاحاً مكشوفاً. الترجمة هنا حقيقية داخل الصفحة: قاموسك المحلي أولاً، ثم خادمك الآمن palai.cloud بترجمة آلية مجانية (MyMemory) مع ذاكرة تخزين، ونصك يُرسل للخادم لهذا الغرض فقط. أو <a data-testid="google-translate-screen" style={{ color: '#1b7fb8', fontWeight: 900, textDecoration: 'underline', textUnderlineOffset: '3px' }} href={`https://translate.google.com/?sl=sv&tl=ar&text=${encodeURIComponent(searchTerm.trim())}&op=translate`} target="_blank" rel="noopener noreferrer">فتح غوغل خارجياً</a> عند الحاجة، وترجمته قد تخطئ.</div>
        <div data-testid="google-inside-card" style={{ marginTop: '14px', background: 'var(--bg-glass)', border: '1px solid #1b7fb8', borderRadius: '16px', padding: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}><div style={{ fontWeight: 900 }}>ترجمة داخل الصفحة</div><span data-testid="google-inside-badge" style={{ background: '#dbeafe', color: '#0d4d73', borderRadius: '999px', padding: '2px 10px', fontSize: '12px', fontWeight: 900 }}>داخل التطبيق</span></div>
            {googleInside && <div data-testid="google-inside-result" style={{ marginTop: '10px', background: 'var(--surface-hover, #eef6fb)', borderRadius: '12px', padding: '10px 12px' }}>
                <div dir="ltr" style={{ fontWeight: 900, fontSize: '18px', textAlign: 'left', overflowWrap: 'anywhere' }}>{searchTerm.trim() || '—'}</div>
                <div data-testid="google-inside-ar" style={{ marginTop: '6px', fontWeight: 900, fontSize: '18px', lineHeight: 1.5 }}>{suggestedAr358 || serverAr360 || (serverState360 === 'loading' ? 'جارٍ الترجمة داخل الصفحة…' : serverState360 === 'error' ? 'تعذّرت الترجمة الآلية الآن؛ تحقق من الإنترنت أو اكتب ترجمتك أسفل ثم احفظها.' : 'اضغط «ترجم هنا داخلياً» فتأتيك الترجمة في هذه البطاقة.')}</div>
                <div style={{ marginTop: '4px', fontSize: '13px', opacity: 0.85 }}>{exactCustom358 ? 'المصدر: قاموسي المحلي على جهازك.' : (localAll360 || exactResult358) ? 'المصدر: قاموسك المحلي كاملاً داخل التطبيق، بلا إنترنت.' : serverAr360 ? 'المصدر: ترجمة آلية عبر خادمك الآمن palai.cloud (MyMemory)، قد تخطئ فراجعها قبل الحفظ.' : 'المصدر: قاموسك المحلي أولاً ثم خادمك الآمن، بلا واجهة غير رسمية.'}</div>
            </div>}
            <div style={{ fontWeight: 900, marginTop: '12px' }}>ترجمتها في قاموسي</div>
            <textarea data-testid="custom-ar-input" value={customAr} onChange={(e) => setCustomAr(e.target.value)} placeholder="اكتب ترجمتك أو عدّل الترجمة هنا قبل الحفظ" rows={3} style={{ width: '100%', marginTop: '8px', borderRadius: '12px', padding: '10px', boxSizing: 'border-box', fontSize: '16px', direction: 'rtl', letterSpacing: 0 }} />
            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                <button data-testid="custom-save" onClick={() => { const sv = searchTerm.trim(); const ar = customAr.trim() || suggestedAr358 || serverAr360; if (!sv || !ar) { setCustomSaveNotice361('اكتب الترجمة أو ترجم هنا داخلياً أولاً ثم أضفها لقاموسك.'); showToast('اكتب الترجمة أولاً ثم أضفها لقاموسك', { type: 'error', position: 'bottom' }); return; } saveCustomWords([{ sv, ar }, ...customWords.filter((c: any) => c.sv.toLowerCase() !== sv.toLowerCase())]); setCustomAr(ar); setCustomSaveNotice361('حُفظت في قاموسك المحلي وتظهر في البحث بلا إنترنت ✓'); }} style={{ flex: 1, minHeight: '44px', borderRadius: '999px', border: 'none', background: '#1b7fb8', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>أضفها لقاموسي</button>
                <button data-testid="custom-edit" onClick={() => { const el = document.querySelector('[data-testid="custom-ar-input"]') as HTMLTextAreaElement; if (el) { el.focus(); el.select(); } }} style={{ flex: 1, minHeight: '44px', borderRadius: '999px', border: '1px solid #1b7fb8', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 900, cursor: 'pointer' }}>عدّلها قبل الحفظ</button>
            </div>
            {customSaveNotice361 && <div data-testid="custom-save-notice" role="status" style={{ marginTop: '10px', background: '#e6f4ea', color: '#14532d', border: '1px solid #4caf7d', borderRadius: '12px', padding: '10px 12px', fontWeight: 900 }}>{customSaveNotice361}</div>}
        </div>
        <div data-testid="google-local-dictionary" style={{ marginTop: '14px' }}><div style={{ fontWeight: 900 }}>قاموسي المحلي على جهازك</div>
            {customWords.length === 0 && <div style={{ marginTop: '8px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '14px', padding: '10px 12px', opacity: 0.9 }}>لا كلمات محفوظة بعد؛ احفظ الترجمة أعلاه فتظهر هنا وفي البحث بلا إنترنت.</div>}
            {customWords.map((c: any) => (
                <div key={c.sv} data-testid="custom-word-saved" style={{ display: 'grid', gridTemplateAreas: '"sv del" "ar ar"', gridTemplateColumns: 'minmax(0,1fr) auto', gap: '2px 8px', alignItems: 'center', marginTop: '8px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '14px', padding: '8px 12px' }}>
                    <span dir="ltr" data-testid="custom-saved-sv" style={{ gridArea: 'sv', fontWeight: 800, minWidth: 0, overflowWrap: 'anywhere', textAlign: 'left', lineHeight: 1.3 }}>{c.sv}</span><span data-testid="custom-saved-ar" style={{ gridArea: 'ar', minWidth: 0, overflowWrap: 'anywhere', lineHeight: 1.5, letterSpacing: 0 }}>{c.ar}</span>
                    <button data-testid="custom-delete" aria-label={'احذف ' + c.sv} onClick={() => saveCustomWords(customWords.filter((x: any) => x.sv !== c.sv))} style={{ gridArea: 'del', minHeight: '36px', padding: '4px 12px', borderRadius: '999px', border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer', flexShrink: 0 }}>حذف</button>
                </div>))}
        </div>
        {displayResults.length > 0 && <div data-testid="google-inside-results" style={{ marginTop: '14px' }}><div style={{ fontWeight: 900 }}>نتائج كلمتك في قاموسك</div>
            {displayResults.slice(0, 4).map((r: any) => (
                <div key={r.id} data-testid="google-inside-result-row" style={{ display: 'flex', gap: '8px', alignItems: 'center', marginTop: '8px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '14px', padding: '8px 12px' }}>
                    <span dir="ltr" style={{ fontWeight: 800, minWidth: 0, overflowWrap: 'anywhere', textAlign: 'left' }}>{r.swedish}</span><span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>{r.arabic}</span><span aria-hidden="true">⭐</span>
                </div>))}
        </div>}
    </div>
)}

{myDictOpen362 && (
    <div dir="rtl" data-testid="my-dictionary-screen" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 'var(--dock-height,96px)', zIndex: 160, background: 'var(--bg-app)', color: 'var(--text-main)', padding: 'calc(18px + env(safe-area-inset-top, 0px)) 16px 18px', overflowY: 'auto', boxSizing: 'border-box' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <strong style={{ fontSize: '1.15rem', flex: 1 }}>📖 قاموسي <span data-testid="my-dictionary-count" style={{ background: '#1b7fb8', color: '#fff', borderRadius: '999px', padding: '1px 10px', fontSize: '0.9rem' }}>{customWords.length}</span></strong>
            <button data-testid="my-dictionary-close" onClick={() => setMyDictOpen362(false)} style={{ minHeight: '40px', padding: '6px 16px', borderRadius: '999px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', fontWeight: 900, cursor: 'pointer' }}>إغلاق</button>
        </div>
        <input data-testid="my-dictionary-search" dir="auto" value={myDictQuery362} onChange={(e) => setMyDictQuery362(e.target.value)} placeholder="ابحث في قاموسي بالسويدية أو العربية" aria-label="ابحث في قاموسي" style={{ width: '100%', marginTop: '14px', fontSize: '16px', fontWeight: 700, padding: '12px 14px', borderRadius: '14px', border: '1px solid var(--glass-border)', background: 'var(--bg-glass)', color: 'var(--text-main)', boxSizing: 'border-box' }} />
        {customWords.length === 0 && <div data-testid="my-dictionary-empty" style={{ marginTop: '14px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '14px', padding: '14px', lineHeight: 1.6 }}>قاموسك فارغ بعد. ابحث عن كلمة ثم اضغط «جوجل وذكاء» و«أضفها لقاموسي» فتظهر هنا وفي البحث بلا إنترنت.</div>}
        {customWords.filter((c: any) => !myDictQuery362.trim() || c.sv.toLowerCase().includes(myDictQuery362.trim().toLowerCase()) || c.ar.includes(myDictQuery362.trim())).map((c: any) => (
            <div key={c.sv} data-testid="my-dictionary-row" style={{ marginTop: '10px', background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '14px', padding: '10px 12px' }}>
                {myDictEdit362?.sv === c.sv ? (<>
                    <input data-testid="my-dictionary-edit-sv" dir="ltr" value={myDictEdit362.sv} onChange={(e) => setMyDictEdit362({ ...myDictEdit362, sv: e.target.value })} style={{ width: '100%', padding: '10px', borderRadius: '10px', border: '1px solid var(--glass-border)', boxSizing: 'border-box', fontWeight: 800 }} />
                    <input data-testid="my-dictionary-edit-ar" dir="rtl" value={myDictEdit362.ar} onChange={(e) => setMyDictEdit362({ ...myDictEdit362, ar: e.target.value })} style={{ width: '100%', marginTop: '8px', padding: '10px', borderRadius: '10px', border: '1px solid var(--glass-border)', boxSizing: 'border-box', fontWeight: 800 }} />
                    <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
                        <button data-testid="my-dictionary-edit-save" onClick={() => { if (myDictEdit362.sv.trim() && myDictEdit362.ar.trim()) { saveCustomWords(customWords.map((x: any) => x.sv === c.sv ? { sv: myDictEdit362.sv.trim(), ar: myDictEdit362.ar.trim() } : x)); setMyDictEdit362(null); } }} style={{ flex: 1, minHeight: '40px', borderRadius: '999px', border: 'none', background: '#1b7fb8', color: '#fff', fontWeight: 900, cursor: 'pointer' }}>حفظ</button>
                        <button data-testid="my-dictionary-edit-cancel" onClick={() => setMyDictEdit362(null)} style={{ flex: 1, minHeight: '40px', borderRadius: '999px', border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-main)', fontWeight: 900, cursor: 'pointer' }}>إلغاء</button>
                    </div></>) : (<>
                    <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span dir="ltr" style={{ fontWeight: 900, flex: 1, minWidth: 0, overflowWrap: 'anywhere', textAlign: 'left' }}>{c.sv}</span>
                        <button data-testid="my-dictionary-edit" onClick={() => setMyDictEdit362({ ...c })} style={{ minHeight: '36px', padding: '4px 12px', borderRadius: '999px', border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer' }}>عدّل</button>
                        <button data-testid="my-dictionary-delete" aria-label={'احذف ' + c.sv} onClick={() => saveCustomWords(customWords.filter((x: any) => x.sv !== c.sv))} style={{ minHeight: '36px', padding: '4px 12px', borderRadius: '999px', border: '1px solid var(--glass-border)', background: 'transparent', color: 'var(--text-main)', fontWeight: 800, cursor: 'pointer' }}>حذف</button>
                    </div>
                    <div style={{ marginTop: '4px', lineHeight: 1.6, overflowWrap: 'anywhere' }}>{c.ar}</div></>)}
            </div>))}
    </div>
)}
            <div style={styles.dockContainer} className="app-dock-wrap">
                <div style={styles.dock} className="app-dock">
                    {(['search', 'situations', 'learn', 'favorites', 'settings'] as const).map(tab => {
                        const icons = { search: '🔍', situations: '🧭', learn: '📚', favorites: '⭐', settings: '⚙️' };
                        const dockLabels = { search: 'بحث', situations: 'مواقف', learn: 'تعلّم', favorites: 'مفضلتي', settings: 'إعدادات' };
                        const isActive = !selectedWordId && (activeTab === tab || (tab === 'situations' && activeTab === 'islamic') || (tab === 'learn' && ['games','study'].includes(activeTab)) || (tab === 'settings' && ['profile','add'].includes(activeTab)));
                        return (
                            <button key={tab}
                                onClick={() => {
                                    if (selectedWordId) {
                                        // Coming from DetailsView - close it and go to the tab
                                        // (لا history.back هنا: يعيد فتح التفاصيل من حالة التاريخ)
                                        setSelectedWordId(null);
                                        handleTabChange(tab);
                                    } else if (tab !== activeTab) {
                                        // Change tab if different from current
                                        handleTabChange(tab);
                                    }
                                }}
                                className="app-dock-item" data-tab={tab}
                                style={{ ...styles.dockItem, backgroundColor: isActive ? 'rgba(243,227,189,0.22)' : 'transparent', boxShadow: isActive ? `0 4px 18px ${accentColor}26` : 'none', color: '#f7ead2', transform: 'none' }}
                                aria-label={dockLabels[tab]}
                                title={dockLabels[tab]}
                            >
                                <span className="dock-icon" aria-hidden="true">{icons[tab]}</span>
                                <span className="dock-label" dir="rtl">{dockLabels[tab]}</span>
                                {isActive && <div style={{ position: 'absolute', bottom: '3px', width: '4px', height: '4px', borderRadius: '50%', background: '#f3e3bd' }} />}
                            </button>
                        );
                    })}
                </div>
            </div>

        </div>
    );
};

const styles: { [key: string]: React.CSSProperties } = {
    container: { height: '100dvh', width: '100%', maxWidth: 'var(--app-max-width)', position: 'fixed', inset: 0, margin: '0 auto', overflow: 'hidden', backgroundColor: 'var(--bg-app)', color: 'var(--text-main)', display: 'flex', flexDirection: 'column', zIndex: 0, touchAction: 'pan-y', overscrollBehavior: 'contain', boxSizing: 'border-box' },
    header: { flexShrink: 0, paddingTop: 'env(safe-area-inset-top, 0px)', paddingBottom: '10px', zIndex: 100, position: 'relative' },
    topBar: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 20px 2px' },
    brandCapsule: { background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', padding: '8px 25px', borderRadius: '50px', fontSize: '1.2rem', fontWeight: 'bold', backdropFilter: 'blur(10px)' },
    statsBadge: { background: 'var(--bg-glass)', padding: '6px 12px', borderRadius: '10px', fontSize: '0.8rem', border: '1px solid var(--glass-border)', backdropFilter: 'blur(10px)', display: 'flex', alignItems: 'center' },
    iconBtn: { background: 'transparent', border: 'none', fontSize: '22px', cursor: 'pointer' },
    searchRow: { display: 'flex', direction: 'ltr', padding: '0 20px', gap: '8px', alignItems: 'center' },
    searchBox: { position: 'relative', flex: 1, display: 'flex', alignItems: 'center' },
    premiumInput: { width: '100%', height: '30px', padding: '3px 12px', textAlign: 'start', boxSizing: 'border-box', borderRadius: '18px', border: '1px solid var(--glass-border)', backgroundColor: 'var(--bg-glass)', color: 'var(--text-main)', fontSize: '1rem', outline: 'none', backdropFilter: 'blur(15px)' },
    searchIconInside: { position: 'absolute', right: '15px', color: '#8e8e93', fontSize: '18px' },
    resultCounterInside: { position: 'absolute', left: '56px', zIndex: 1, color: '#636366', fontSize: '0.72rem', whiteSpace: 'nowrap', pointerEvents: 'none' },
    contentArea: { flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0, zIndex: 10 },
    scrollList: { flex: 1, overflowY: 'auto', overflowX: 'hidden', padding: '10px 16px 24px 16px', WebkitOverflowScrolling: 'touch', touchAction: 'pan-y', minHeight: 0, overscrollBehavior: 'contain', boxSizing: 'border-box' },
    emptyState: { textAlign: 'center', padding: '40px', color: '#8e8e93' },
    card: { backgroundColor: 'var(--bg-glass)', borderRadius: '20px', marginBottom: '15px', display: 'flex', flexDirection: 'column', padding: '18px', cursor: 'pointer', border: '1px solid var(--glass-border)', margin: '0 4px 15px 4px', backdropFilter: 'blur(10px)', minHeight: '120px', touchAction: 'pan-y' },
    menuCard: { flex: 1, background: 'var(--bg-glass)', borderRadius: '24px', padding: '25px', textAlign: 'center', cursor: 'pointer', border: '1px solid var(--glass-border)', display: 'flex', flexDirection: 'column', alignItems: 'center', backdropFilter: 'blur(10px)', touchAction: 'pan-y' },
    actionRow: { display: 'flex', gap: '12px', alignItems: 'center' },
    actionBtn: { background: 'transparent', border: 'none', color: '#8e8e93', cursor: 'pointer', display: 'flex', alignItems: 'center', fontSize: '20px' },
    cardMainContent: { display: 'flex', flexDirection: 'column', gap: '4px' },
    swedish: { fontWeight: '800', color: 'var(--text-main)' },
    arabic: { color: 'var(--text-arabic)', textAlign: 'right' },
    dockContainer: { position: 'fixed', bottom: 0, left: 0, right: 0, display: 'flex', justifyContent: 'center', zIndex: 300 },
    dock: { display: 'flex', width: '100%', boxSizing: 'border-box', background: 'var(--bg-glass-strong)', backdropFilter: 'blur(20px)', padding: '8px 6px calc(8px + env(safe-area-inset-bottom, 0px))', borderRadius: '20px 20px 0 0', border: '1px solid var(--glass-border)', borderBottom: 'none', gap: '4px', boxShadow: '0 -6px 24px rgba(0,0,0,0.28)' },
    dockItem: { flex: 1, minWidth: 0, height: '54px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1px', fontSize: '19px', borderRadius: '15px', cursor: 'pointer', border: 'none', color: 'var(--text-main)', background: 'transparent', position: 'relative', transition: 'all 0.3s' }
};

export const HomeView: React.FC = () => (<ErrorBoundary><HomeViewInner /></ErrorBoundary>);