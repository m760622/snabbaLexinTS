import React, { useState, useEffect, useRef } from 'react';
import { AppConfig } from '../../config';
import { DictionaryDB } from '../../services/db.service';
// @ts-ignore
import DBWorker from '../../workers/init-db.worker?worker';
import '../../../assets/css/welcome.css';

interface SplashViewProps {
    onComplete: (data: any[][]) => void;
}

// The init worker outlives the splash screen: after it hands the parsed
// dictionary to the UI ('data-ready') it keeps saving to IndexedDB in the
// background. Retaining it at module level keeps the worker and its
// message handler alive after SplashView unmounts, until 'complete'
// sets the ready-flags and terminates it.
let retainedWorker: Worker | null = null;

const SplashView: React.FC<SplashViewProps> = ({ onComplete }) => {
    const [progress, setProgress] = useState(0);
    const [status, setStatus] = useState('Ansluter... / جاري الاتصال...');
    const [tip, setTip] = useState<{ sv: string; ar: string }>(AppConfig.LOADING_TIPS[0]);
    const [failed, setFailed] = useState(false);
    const onCompleteRef = useRef(onComplete);
    onCompleteRef.current = onComplete;
    const startedRef = useRef(false);
    const deliveredRef = useRef(false);

    useEffect(() => {
        const tipInterval = setInterval(() => {
            setTip(AppConfig.LOADING_TIPS[Math.floor(Math.random() * AppConfig.LOADING_TIPS.length)]);
        }, 4000);
        return () => clearInterval(tipInterval);
    }, []);

    useEffect(() => {
        // One boot only: re-renders (and StrictMode effect replays) must
        // never spawn a second worker racing the same IndexedDB save.
        if (startedRef.current) return;
        startedRef.current = true;

        const deliver = (data: any[][]) => {
            if (deliveredRef.current || !data || data.length === 0) return;
            deliveredRef.current = true;
            setProgress(100);
            setStatus('Klar! / تم!');
            onCompleteRef.current(data);
        };

        const startWorker = () => {
            const worker: Worker = new DBWorker();
            retainedWorker = worker;

            worker.onmessage = (e: MessageEvent) => {
                const { type, value, status: workerStatus, error, data } = e.data;

                if (type === 'progress') {
                    if (!deliveredRef.current) {
                        setProgress(value);
                        if (workerStatus) setStatus(workerStatus);
                    }
                } else if (type === 'data-ready') {
                    // Search opens now; the worker keeps saving behind us.
                    deliver(data);
                } else if (type === 'complete') {
                    // Background save finished: only now mark data ready,
                    // so an interrupted save retries on the next open.
                    try {
                        localStorage.setItem('snabbaLexin_dataReady', 'true');
                        localStorage.setItem('snabbaLexin_version', AppConfig.DATA_VERSION);
                    } catch { /* storage unavailable: next open re-saves */ }
                    worker.terminate();
                    if (retainedWorker === worker) retainedWorker = null;
                } else if (type === 'persist-error' || (type === 'error' && deliveredRef.current)) {
                    console.warn('Background data save failed, will retry next open:', error);
                    try { localStorage.removeItem('snabbaLexin_dataReady'); } catch { /* ignore */ }
                    worker.terminate();
                    if (retainedWorker === worker) retainedWorker = null;
                } else if (type === 'error') {
                    console.error('Worker error:', error);
                    setStatus('Fel vid data / خطأ في البيانات');
                    setFailed(true);
                    worker.terminate();
                    if (retainedWorker === worker) retainedWorker = null;
                }
            };
            worker.onerror = (err) => {
                if (deliveredRef.current) return;
                console.error('Worker crashed:', err);
                setStatus('Fel vid data / خطأ في البيانات');
                setFailed(true);
            };

            // Absolute URL from the document base: a relative path inside
            // a worker resolves against assets/ and breaks under /snabba/.
            worker.postMessage({ type: 'init', url: new URL(AppConfig.DATA_PATH.root, document.baseURI).href });
        };

        const initData = async () => {
            try {
                const hasDataReady = localStorage.getItem('snabbaLexin_dataReady') === 'true';
                const storedVersion = localStorage.getItem('snabbaLexin_version');

                if (hasDataReady && storedVersion === AppConfig.DATA_VERSION) {
                    const cachedData = await DictionaryDB.getAllWords();
                    if (cachedData && cachedData.length > 0) {
                        deliver(cachedData);
                        return;
                    }
                }
            } catch (e) {
                // A broken cache must not block the app: fall through to
                // the worker, which re-reads the bundled/cached CSV.
                console.warn('Cached data unreadable, reloading:', e);
            }
            startWorker();
        };

        initData();
    }, [failed]);

    return (
        <div className="splash-screen">
            <div className="splash-particles">
                {Array.from({ length: 8 }).map((_, i) => <div key={i} className="particle"></div>)}
            </div>

            <div className="splash-waves">
                <div className="wave wave-1"></div>
                <div className="wave wave-2"></div>
                <div className="wave wave-3"></div>
            </div>

            <div className="splash-content" style={{ zIndex: 10 }}>
                <div className="splash-logo-container">
                    <div className="splash-logo-glow"></div>
                    <div className="splash-logo" style={{ fontSize: '4rem' }}>📚</div>
                </div>

                <h1 className="splash-title">SnabbaLexin</h1>
                <p className="splash-subtitle">
                    <span>Svensk-Arabiskt Lexikon</span><br />
                    <span>القاموس السويدي العربي</span>
                </p>

                <div className="splash-stats">
                    <span>📖 +34,000 ord / كلمة</span>
                </div>

                <div className="splash-progress-container" style={{ width: '80%', margin: '2rem auto' }}>
                    <div className="splash-loader" style={{ height: '8px', borderRadius: '4px', overflow: 'hidden' }}>
                        <div
                            className="splash-loader-bar"
                            style={{ width: `${progress}%`, height: '100%', background: '#0d9488', transition: 'width 0.3s ease' }}
                        ></div>
                    </div>
                    <div className="splash-progress-text" style={{ display: 'flex', justifyContent: 'space-between', marginTop: '10px', fontSize: '0.8rem' }}>
                        <span>{status}</span>
                        <span>{Math.round(progress)}%</span>
                    </div>
                </div>

                {failed && (
                    <button
                        onClick={() => { startedRef.current = false; setFailed(false); setProgress(0); setStatus('Ansluter... / جاري الاتصال...'); }}
                        style={{ padding: '12px 28px', borderRadius: '999px', border: 'none', background: '#0d9488', color: '#fff', fontSize: '1rem', fontWeight: 700, cursor: 'pointer', minHeight: '44px' }}
                    >
                        Försök igen / حاول مجدداً
                    </button>
                )}

                <div className="splash-tip" style={{ marginTop: '2rem', lineHeight: 1.7 }}>
                    <div dir="ltr">{tip.sv}</div>
                    <div dir="rtl" lang="ar">{tip.ar}</div>
                </div>
            </div>
        </div>
    );
};

export default SplashView;
