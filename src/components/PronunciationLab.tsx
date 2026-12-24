import React, { useEffect, useRef, useState } from 'react';
import { AudioVisualizer, PronunciationRecorder, HapticFeedback } from '../utils/ui-enhancements.util';
import { TTSManager } from '../services/tts.service';
import { PronunciationHelper } from '../utils/pronunciation.util';

interface PronunciationLabProps {
    word: string;
}

export const PronunciationLab: React.FC<PronunciationLabProps> = ({ word }) => {
    const [isRecording, setIsRecording] = useState(false);
    const [score, setScore] = useState<number | null>(null);
    const [state, setState] = useState<'idle' | 'listening' | 'recording' | 'processing' | 'result'>('idle');
    const [lastBlob, setLastBlob] = useState<Blob | null>(null);
    const [micError361, setMicError361] = useState(false);

    const visualizerContainerRef = useRef<HTMLDivElement>(null);
    const visualizerRef = useRef<AudioVisualizer | null>(null);
    const recorderRef = useRef<PronunciationRecorder | null>(null);
    const recognitionRef = useRef<any>(null);
    const audioContextRef = useRef<AudioContext | null>(null);
    const audioSourceRef = useRef<MediaStreamAudioSourceNode | null>(null);

    // --- Dynamic Styles based on State ---
    const getWaveColor = () => {
        switch (state) {
            case 'recording': return '#f97316'; // Orange Fire
            case 'listening': return '#22d3ee'; // Cyan
            case 'processing': return '#0891b2'; // Purple
            case 'result': return score && score > 80 ? '#22c55e' : '#eab308'; // Green or Yellow
            default: return '#3b82f6'; // Default Blue
        }
    };

    const waveColor = getWaveColor();

    // --- Init ---
    useEffect(() => {
        if (visualizerContainerRef.current && !visualizerRef.current) {
            visualizerRef.current = new AudioVisualizer(visualizerContainerRef.current, waveColor);
            visualizerRef.current.setMode('liquid'); // Ensure liquid mode is active
        }
        if (!recorderRef.current) recorderRef.current = new PronunciationRecorder();

        // Setup Speech Recognition
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
        if (SpeechRecognition) {
            const recognition = new SpeechRecognition();
            recognition.lang = 'sv-SE';
            recognition.interimResults = false;
            recognition.maxAlternatives = 1;
            recognition.onresult = (event: any) => {
                const spokenText = event.results[0][0].transcript.toLowerCase();
                const confidence = event.results[0][0].confidence;
                calculateScore(spokenText, confidence);
            };
            recognitionRef.current = recognition;
        }

        return () => { visualizerRef.current?.stop(); };
    }, []);

    // Update visualizer color when state changes
    useEffect(() => {
        if (visualizerRef.current) {
            visualizerRef.current.setColor(waveColor);
            if (state === 'recording' || state === 'listening') {
                visualizerRef.current.start();
            }
        }
    }, [state, waveColor]);

    // --- Logic ---
    const handleListen = () => {
        if (state === 'recording') return;
        setState('listening');
        visualizerRef.current?.start();
        TTSManager.speakSwedish(word);
        // 3.6.1: إيقاف فعلي بحالة وظيفية، فلا تبقى «يستمع» عالقة
        // (الإغلاق القديم قرأ state قبل تغيّرها فلم يوقف أبداً).
        setTimeout(() => {
            setState(prev => {
                if (prev === 'listening') { visualizerRef.current?.stop(); return 'idle'; }
                return prev;
            });
        }, word.length * 100 + 1000);
    };

    const toggleRecording = async () => {
        if (state !== 'recording') {
            // Start
            HapticFeedback.light();
            setState('recording');
            setMicError361(false);
            setScore(null);

            // Start Recorder and get Stream
            const stream = await recorderRef.current?.start();
            if (stream) {
                // Setup Audio Analysis for Visualizer
                if (!audioContextRef.current) {
                    audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
                }
                const ctx = audioContextRef.current;

                // Resume context if suspended (browser policy)
                if (ctx.state === 'suspended') await ctx.resume();

                audioSourceRef.current = ctx.createMediaStreamSource(stream);
                const analyser = ctx.createAnalyser();
                analyser.fftSize = 256;
                audioSourceRef.current.connect(analyser); // Connect source to analyser
                // Do NOT connect to destination to avoid feedback loop (echo)

                if (visualizerRef.current) {
                    visualizerRef.current.connectAnalyser(analyser);
                    visualizerRef.current.start();
                }
            } else {
                // 3.6.1: فشل الميكروفون بحالة عربية واضحة لا صمت
                setState('idle');
                setMicError361(true);
                HapticFeedback.error();
                return;
            }

            try { recognitionRef.current?.start(); } catch { }
        } else {
            // Stop
            HapticFeedback.success();
            setState('processing');

            // Stop Visualizer & Cleanup Audio
            visualizerRef.current?.stop();
            if (audioSourceRef.current) {
                audioSourceRef.current.disconnect();
                audioSourceRef.current = null;
            }
            // Optional: Close context or keep it reusable. Keeping it reusable is better.

            const blob = await recorderRef.current?.stop();
            setLastBlob(blob || null);
            try { recognitionRef.current?.stop(); } catch { }

            // Fallback timeout to result or idle if no recognition
            setTimeout(() => {
                setState(prev => (prev === 'processing' && score === null ? 'idle' : prev));
            }, 1500);
        }
    };

    const calculateScore = (spoken: string, confidence: number) => {
        const target = word.toLowerCase();
        let s = 0;
        if (spoken === target) s = Math.round(confidence * 100) + 10;
        else if (spoken.includes(target) || target.includes(spoken)) s = Math.round(confidence * 80);
        else s = Math.round(confidence * 40);
        s = Math.min(100, Math.max(0, s));

        setScore(s);
        setState('result');
    };

    const playRecording = () => {
        if (lastBlob) {
            HapticFeedback.light();
            PronunciationRecorder.playBlob(lastBlob);
        }
    };

    return (
        <div style={{
            position: 'relative',
            width: '100%',
            height: '260px',
            background: 'var(--card)',
            borderRadius: '20px',
            overflow: 'hidden',
            border: `1px solid ${waveColor}33`,
            boxShadow: `0 20px 60px -10px ${waveColor}22`,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            transition: 'all 0.5s ease'
        }}>
            {/* Background Pulse */}
            <div style={{
                position: 'absolute', inset: 0,
                background: `radial-gradient(circle at center, ${waveColor}11 0%, transparent 60%)`,
                animation: state === 'recording' ? 'pulse 1.5s infinite' : 'none',
                pointerEvents: 'none'
            }} />

            {state === 'result' && score !== null && (
                <div data-testid="pron-score" style={{ position: 'relative', zIndex: 10, marginBottom: '14px', background: score > 80 ? '#22c55e' : '#eab308', color: '#000', fontSize: '0.9rem', fontWeight: 'bold', padding: '4px 12px', borderRadius: '12px' }}>{score}%</div>
            )}

            {/* THE SONIC WAVE CONTAINER */}
            <div
                data-testid="pron-circle"
                role="button"
                aria-label={state === 'recording' ? 'إيقاف التسجيل' : 'بدء التسجيل بصوتك'}
                onClick={toggleRecording}
                style={{
                    width: '96px', height: '96px',
                    borderRadius: '50%',
                    background: 'var(--card-2)',
                    border: `2px solid ${waveColor}44`,
                    position: 'relative',
                    cursor: 'pointer',
                    overflow: 'hidden',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'transform 0.2s',
                    transform: state === 'recording' ? 'scale(1.05)' : 'scale(1)',
                    boxShadow: `0 0 30px ${waveColor}22, inset 0 0 20px ${waveColor}11`
                }}
            >
                {/* Visualizer Canvas injected here */}
                <div ref={visualizerContainerRef} style={{ position: 'absolute', inset: -20, opacity: 0.8 }} />

                {/* Center Icon */}
                <div style={{
                    position: 'relative', zIndex: 5,
                    fontSize: '2.5rem',
                    color: 'var(--ink)',
                    textShadow: '0 2px 10px rgba(0,0,0,0.5)',
                    pointerEvents: 'none'
                }}>
                    {state === 'recording' ? '⏹️' : state === 'listening' ? '🔊' : '🎙️'}
                </div>

                {/* Processing Spinner */}
                {state === 'processing' && (
                    <div style={{
                        position: 'absolute', inset: 0,
                        border: '4px solid transparent',
                        borderTopColor: '#fff',
                        borderRadius: '50%',
                        animation: 'spin 1s linear infinite'
                    }} />
                )}
            </div>

            <div style={{ marginTop: '25px', display: 'flex', gap: '20px', zIndex: 10 }}>
                <button
                    data-testid="pron-listen"
                    onClick={(e) => { e.stopPropagation(); handleListen(); }}
                    style={{
                        background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.1)',
                        color: 'var(--ink)', padding: '12px 24px', borderRadius: '30px',
                        fontSize: '0.9rem', fontWeight: '600', cursor: 'pointer',
                        display: 'flex', alignItems: 'center', gap: '8px'
                    }}
                >
                    <span>Lyssna · استمع</span>
                </button>

                {(
                    <button
                        data-testid="pron-voice"
                        onClick={(e) => { e.stopPropagation(); if (lastBlob) playRecording(); else toggleRecording(); }}
                        style={{
                            background: 'var(--card-2)', border: '1px solid rgba(255,255,255,0.1)',
                            color: 'var(--ink)', padding: '12px 24px', borderRadius: '30px',
                            fontSize: '0.9rem', fontWeight: '600', cursor: 'pointer',
                            display: 'flex', alignItems: 'center', gap: '8px'
                        }}
                    >
                        <span>Din röst · صوتك</span>
                    </button>
                )}
            </div>

            <div data-testid="pron-status" role="status" dir="rtl" style={{ marginTop: '15px', fontSize: '0.9rem', fontWeight: 800, color: 'var(--ink-3)' }}>
                {micError361 ? 'تعذّر فتح الميكروفون؛ اسمح به ثم اضغط صوتك مجدداً' :
                    state === 'idle' ? (lastBlob ? 'سُجّل صوتك؛ اضغط صوتك لسماعه أو الدائرة لتسجيل جديد' : 'اضغط الدائرة أو صوتك وسجّل نطقك') :
                    state === 'recording' ? 'يسجّل الآن… اضغط الدائرة للإيقاف' :
                        state === 'listening' ? 'يستمع الآن…' :
                            state === 'result' ? 'نتيجتك أعلاه؛ سجّل مجدداً لتحسينها' : 'يعالج صوتك…'}
            </div>

            <style>{`
                @keyframes spin { 100% { transform: rotate(360deg); } }
                @keyframes pulse { 0% { opacity: 0.5; transform: scale(1); } 50% { opacity: 0.8; transform: scale(1.02); } 100% { opacity: 0.5; transform: scale(1); } }
            `}</style>
        </div>
    );
};
