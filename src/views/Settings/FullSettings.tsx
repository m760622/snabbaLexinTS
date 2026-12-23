import React, { useState, useEffect } from 'react';
import { showToast } from '../../utils/utils';
import '../../../assets/css/settings.css';
import { SHELL_VERSION } from '../../version';
import { dailyReminderEnabled, enableDailyReminder, disableDailyReminder, reminderTime, setReminderTime, eveningReminderEnabled, setEveningReminderEnabled, eveningReminderTime, setEveningReminderTime, reminderDays, setReminderDays, reminderOnlyDueEnabled, setReminderOnlyDue, WORKDAY_REMINDER_DAYS, WEEKEND_REMINDER_DAYS, ALL_REMINDER_DAYS, scheduleSnoozeAt, favReminderEnabled, enableFavReminder, disableFavReminder, favReminderTime, setFavReminderTime, islamicFavReminderEnabled, enableIslamicFavReminder, disableIslamicFavReminder, islamicFavReminderTime, setIslamicFavReminderTime } from '../../services/reminder.service';

/**
 * FullSettings Component
 * Refined for Mobile & Advanced Customization
 */

interface FullSettingsProps {
  accentColor: string;
  onAccentChange: (color: string) => void;
  onOpenChangelog: () => void;
  onOpenDeviceInfo: () => void;
}

const FullSettings: React.FC<FullSettingsProps> = ({ accentColor, onAccentChange, onOpenChangelog, onOpenDeviceInfo }) => {
  const [expandedSection, setExpandedSection] = useState<string | null>('general');
  const [language, setLanguage] = useState('both');
  const [darkMode, setDarkMode] = useState(() => document.documentElement.getAttribute('data-theme') === 'dark' || localStorage.getItem('theme') === 'dark');
  const [mobileView, setMobileView] = useState(true);
  const [ttsSpeed, setTtsSpeed] = useState<number>(85);
  const [voiceLang, setVoiceLang] = useState<'sv-SE' | 'ar-SA'>(() => { try { return localStorage.getItem('snabba_voice_lang') === 'ar-SA' ? 'ar-SA' : 'sv-SE'; } catch { return 'sv-SE'; } });
  const chooseVoiceLang = (lang: 'sv-SE' | 'ar-SA') => { setVoiceLang(lang); try { localStorage.setItem('snabba_voice_lang', lang); } catch {} window.dispatchEvent(new Event('snabba-voice-settings')); };
  const [voiceReadFirst, setVoiceReadFirst] = useState(() => { try { return localStorage.getItem('snabba_voice_read_first') !== '0'; } catch { return true; } });
  const toggleVoiceReadFirst = () => { const next = !voiceReadFirst; setVoiceReadFirst(next); try { localStorage.setItem('snabba_voice_read_first', next ? '1' : '0'); } catch {} window.dispatchEvent(new Event('snabba-voice-settings')); };
  const [fontSize, setFontSize] = useState<number>(100); // Percentage
  const [dailyGoal, setDailyGoal] = useState<number>(10);

  // New Settings States
  const [autoPlay, setAutoPlay] = useState(false);
  const [showExamples, setShowExamples] = useState(true);
  const [focusMode, setFocusMode] = useState(false);
  const [eyeCare, setEyeCare] = useState(false);
  const [animations, setAnimations] = useState(true);
  const [voiceType, setVoiceType] = useState('natural');
  const [density, setDensity] = useState<'compact' | 'comfortable'>(() => { try { return localStorage.getItem('snabba_density') === 'comfortable' ? 'comfortable' : 'compact'; } catch { return 'compact'; } });
  const handleDensity = (d: 'compact' | 'comfortable') => { setDensity(d); try { localStorage.setItem('snabba_density', d); } catch { /* ignore */ } window.dispatchEvent(new CustomEvent('snabba-density', { detail: d })); };
  const [dailyReminder, setDailyReminder] = useState(() => dailyReminderEnabled());
  const [reminderAt, setReminderAt] = useState(() => reminderTime());
  const [eveningReminder, setEveningReminder] = useState(() => eveningReminderEnabled());
  const [eveningAt, setEveningAt] = useState(() => eveningReminderTime());
  const [reminderDayList, setReminderDayList] = useState<number[]>(() => reminderDays());
  const [reminderOnlyDue, setReminderOnlyDueState] = useState(() => reminderOnlyDueEnabled());
  const handleReminderOnlyDue = (on: boolean) => { setReminderOnlyDueState(setReminderOnlyDue(on)); };
  // تذكير بكلمة من المفضلة بوقت يختاره المستخدم (3.3.8): مطفأ افتراضياً
  const [favReminder, setFavReminder] = useState(() => favReminderEnabled());
  const [favAt, setFavAt] = useState(() => favReminderTime());
  const handleFavReminder = async (on: boolean) => {
    if (on) {
      const ok = await enableFavReminder();
      setFavReminder(ok);
      showToast(ok ? 'Favoritordspåminnelse på · فُعّل تذكير كلمة المفضلة ⭐' : 'Notiser nekades · رُفض إذن الإشعارات 🔕');
    } else {
      await disableFavReminder();
      setFavReminder(false);
      showToast('Favoritordspåminnelse av · أُطفئ تذكير كلمة المفضلة');
    }
  };
  // تذكير بعبارة إسلامية من المفضلة بوقت يختاره المستخدم (3.3.9): مطفأ افتراضياً
  const [islamicFavReminder, setIslamicFavReminder] = useState(() => islamicFavReminderEnabled());
  const [islamicFavAt, setIslamicFavAt] = useState(() => islamicFavReminderTime());
  const handleIslamicFavReminder = async (on: boolean) => {
    if (on) {
      const ok = await enableIslamicFavReminder();
      setIslamicFavReminder(ok);
      showToast(ok ? 'Islamisk favoritpåminnelse på · فُعّل تذكير عبارة المفضلة 🕌' : 'Notiser nekades · رُفض إذن الإشعارات 🔕');
    } else {
      await disableIslamicFavReminder();
      setIslamicFavReminder(false);
      showToast('Islamisk favoritpåminnelse av · أُطفئ تذكير عبارة المفضلة');
    }
  };
  const handleIslamicFavTime = (value: string) => {
    const saved = setIslamicFavReminderTime(value);
    setIslamicFavAt(saved);
    showToast(`Islamisk favorittid ${saved} · وقت تذكير عبارة المفضلة ${saved} 🕌`);
  };
  const handleFavTime = (value: string) => {
    const saved = setFavReminderTime(value);
    setFavAt(saved);
    showToast(`Favoritordstid ${saved} · وقت تذكير المفضلة ${saved} ⭐`);
  };
  // تأجيل التنبيه بوقت مختار من منتقي وقت بجانب المدد الثلاث (3.3.7)
  const [snoozeAt, setSnoozeAt] = useState('18:30');
  const [snoozeMsg, setSnoozeMsg] = useState('');
  const handleSnoozeAt = () => {
    const at = scheduleSnoozeAt(snoozeAt);
    const hh = String(at.getHours()).padStart(2, '0'), mm = String(at.getMinutes()).padStart(2, '0');
    const dayAr = at.toDateString() === new Date().toDateString() ? 'اليوم' : 'غداً';
    setSnoozeMsg(`Påminnelse ${hh}:${mm} · سيذكّرك ${dayAr} الساعة ${hh}:${mm}`);
    showToast(`Påminnelse ${hh}:${mm} · سيذكّرك ${dayAr} الساعة ${hh}:${mm} ⏰`);
  };
  const applyReminderDayPreset = (days: number[]) => { setReminderDayList(setReminderDays(days)); };
  const toggleReminderDay = (day: number) => {
    const next = reminderDayList.includes(day) ? reminderDayList.filter(d => d !== day) : [...reminderDayList, day];
    if (!next.length) { showToast('Minst en dag · اختر يوماً واحداً على الأقل 📅'); return; }
    setReminderDayList(setReminderDays(next));
  };
  const handleEveningTime = (value: string) => {
    const saved = setEveningReminderTime(value);
    setEveningAt(saved);
    showToast(`Kvällspåminnelse ${saved} · التنبيه المسائي ${saved} 🌙`);
  };
  const handleEveningReminder = (on: boolean) => {
    setEveningReminder(setEveningReminderEnabled(on));
    showToast(on ? 'Kvällspåminnelse på · فُعّل التنبيه المسائي 🌙' : 'Kvällspåminnelse av · أُطفئ التنبيه المسائي');
  };
  const handleReminderTime = (value: string) => {
    const saved = setReminderTime(value);
    setReminderAt(saved);
    showToast(`Påminnelsetid ${saved} · وقت التنبيه ${saved} 🕘`);
  };
  const handleDailyReminder = async (on: boolean) => {
    if (on) {
      const ok = await enableDailyReminder();
      setDailyReminder(ok);
      showToast(ok ? 'Daglig påminnelse på · فُعّل التنبيه اليومي 🔔' : 'Notiser nekades · رُفض إذن الإشعارات 🔕');
    } else {
      await disableDailyReminder();
      setDailyReminder(false);
      showToast('Daglig påminnelse av · أُطفئ التنبيه اليومي');
    }
  };

  useEffect(() => {
    const savedSettingsStr = localStorage.getItem('userSettings');
    const savedSettings = savedSettingsStr ? JSON.parse(savedSettingsStr) : {};

    setLanguage(localStorage.getItem('appLanguage') || 'both');
    setDarkMode(document.documentElement.getAttribute('data-theme') === 'dark');

    setMobileView(localStorage.getItem('mobileView') !== 'false');
    setTtsSpeed(parseInt(localStorage.getItem('ttsSpeed') || '85'));
    setFontSize(parseInt(localStorage.getItem('fontSizePercent') || '100'));
    setDailyGoal(savedSettings.dailyGoal || 10);

    // Load new settings
    setAutoPlay(savedSettings.autoPlay || false);
    setShowExamples(savedSettings.showExamples !== false); // Default true
    setFocusMode(localStorage.getItem('focusMode') === 'true');
    setEyeCare(savedSettings.eyeCare || false);
    setAnimations(savedSettings.animations !== false); // Default true
    setVoiceType(localStorage.getItem('ttsVoicePreference') || 'natural');
  }, []);

  const saveSetting = (key: string, value: any) => {
    const saved = JSON.parse(localStorage.getItem('userSettings') || '{}');
    saved[key] = value;
    localStorage.setItem('userSettings', JSON.stringify(saved));
  };

  const handleToggle = (key: string, value: boolean, setter: (v: boolean) => void, storageKey?: string) => {
    setter(value);
    saveSetting(key, value);
    if (storageKey) localStorage.setItem(storageKey, String(value));

    if (key === 'focusMode') document.body.classList.toggle('focus-mode', value);
    if (key === 'eyeCare') document.body.classList.toggle('eye-care-mode', value);
    if (key === 'animations') document.body.classList.toggle('reduce-motion', !value);
    if (key === 'mobileView') {
      document.body.classList.toggle('iphone-view', value);
      if ((window as any).MobileViewManager) (window as any).MobileViewManager.apply(value);
    }
  };

  const handleVoiceChange = (voice: string) => {
    setVoiceType(voice);
    localStorage.setItem('ttsVoicePreference', voice);
    saveSetting('ttsVoicePreference', voice);
  };

  const handleGoalChange = (goal: number) => {
    setDailyGoal(goal);
    saveSetting('dailyGoal', goal);
    localStorage.setItem('dailyGoal', String(goal));
  };

  const handleDataAction = (action: 'export' | 'clearFav' | 'reset') => {
    if (action === 'export') {
      if ((window as any).ExportManager) (window as any).ExportManager.exportToJSON();
      else showToast('Exportmodulen laddades inte · لم تُحمّل وحدة التصدير', { type: 'error' });
    } else if (action === 'clearFav') {
      if (confirm('Rensa alla favoriter? / مسح كل المفضلة؟')) {
        localStorage.removeItem('favorites');
        localStorage.removeItem('snabbaLexin_favorites');
        window.location.reload();
      }
    } else if (action === 'reset') {
      if (confirm('Återställ allt? / إعادة ضبط المصنع؟')) {
        localStorage.clear();
        window.location.reload();
      }
    }
  };

  const handleDarkMode = (checked: boolean) => {
    setDarkMode(checked);
    const theme = checked ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', theme);
    document.body.classList.toggle('dark-mode', checked);
    localStorage.setItem('theme', theme);
    saveSetting('darkMode', checked);
  };

  const handleFontSize = (value: number) => {
    setFontSize(value);
    localStorage.setItem('fontSizePercent', String(value));
    // Apply scale to root
    const scale = value / 100;
    document.documentElement.style.setProperty('--app-font-scale', String(scale));
    // Also try standard font-size approach
    document.documentElement.style.fontSize = `${16 * scale}px`;
  };

  const Section: React.FC<{ id: string, icon: string, titleSv: string, titleAr: string, children: React.ReactNode }> = ({ id, icon, titleSv, titleAr, children }) => {
    const isExpanded = expandedSection === id;
    return (
      <section className="settings-section" style={{ ...styles.section, borderColor: isExpanded ? `${accentColor}66` : 'var(--glass-border)' }}>
        <button type="button" aria-expanded={isExpanded} aria-label={`${titleSv} · ${titleAr}`}
          onClick={() => setExpandedSection(isExpanded ? null : id)}
          style={{ ...styles.sectionHeader, width: '100%', background: 'transparent', border: 'none', font: 'inherit', color: 'inherit', textAlign: 'left', boxSizing: 'border-box' }}>
          <div style={{ ...styles.sectionIconContainer, background: isExpanded ? `${accentColor}33` : 'var(--surface-secondary)', color: isExpanded ? accentColor : 'var(--text-main)' }}>{icon}</div>
          <div style={{ flex: 1 }}>
            <h3 style={styles.sectionTitle}>
              <span className="sv-text">{titleSv}</span>{' · '}
              <span className="ar-text" dir="rtl" style={styles.arTitle}>{titleAr}</span>
            </h3>
          </div>
          <span aria-hidden="true" style={{ transform: isExpanded ? 'rotate(180deg)' : 'none', transition: '0.3s', opacity: 0.5 }}>▼</span>
        </button>
        {isExpanded && <div style={styles.sectionContent}>{children}</div>}
      </section>
    );
  };

  const ToggleItem: React.FC<{ icon: string, nameSv: string, nameAr: string, checked: boolean, onChange: (c: boolean) => void }> = ({ icon, nameSv, nameAr, checked, onChange }) => (
    <div style={styles.item}>
      <div style={styles.itemLeft}>
        <span style={styles.itemIcon}>{icon}</span>
        <div>
          <div style={{ color: 'var(--text-main)', fontSize: '0.95rem' }}>{nameSv}</div>
          <div className="ar-text" style={{ color: 'var(--text-secondary)', fontSize: '0.8rem' }}>{nameAr}</div>
        </div>
      </div>
      <input type="checkbox" checked={checked} aria-label={`${nameSv} · ${nameAr}`} onChange={(e) => onChange(e.target.checked)} style={styles.checkbox} />
    </div>
  );

  const accent = accentColor || (darkMode ? '#38b6e3' : '#156f9f');
  const accentText = (() => {
    const m = /^#([0-9a-f]{6})$/i.exec(accent);
    if (!m) return '#ffffff';
    const n = parseInt(m[1], 16);
    const lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
    return lum > 0.55 ? '#14201c' : '#ffffff';
  })();

  return (
    <div className="full-settings-view">
      <div style={styles.modalContent} className="settings-modal">
        <div style={styles.headerRow} className="settings-header-row">
          <h2 dir="rtl" style={styles.header}>الإعدادات / Inställningar</h2>
          <span dir="ltr" style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', flexShrink: 0 }}>v{SHELL_VERSION}</span>
        </div>

        {/* زر تبديل الوضع النهاري/الداكن: بارز ودائم الظهور أعلى الإعدادات */}
        <div role="group" className="settings-theme-toggle" aria-label="Ljust eller mörkt läge · الوضع النهاري أو الداكن" style={styles.themeToggle}>
          <button type="button" aria-pressed={!darkMode} onClick={() => handleDarkMode(false)}
            style={{ ...styles.themeBtn, ...(!darkMode ? { background: accent, color: accentText, borderColor: accent, fontWeight: 800 } : {}) }}>
            ☀️ Ljust · نهاري
          </button>
          <button type="button" aria-pressed={darkMode} onClick={() => handleDarkMode(true)}
            style={{ ...styles.themeBtn, ...(darkMode ? { background: accent, color: accentText, borderColor: accent, fontWeight: 800 } : {}) }}>
            🌙 Mörkt · داكن
          </button>
        </div>

        <div className="settings-scroll-area">
          <Section id="general" icon="🌍" titleSv="Allmänt" titleAr="عام">
            <div style={styles.grid}>
              {['sv', 'ar', 'both'].map(l => (
                <button key={l} aria-pressed={language === l}
                  aria-label={l === 'sv' ? 'Svenska · السويدية' : l === 'ar' ? 'Arabiska · العربية' : 'Båda språken · كلتا اللغتين'}
                  onClick={() => { localStorage.setItem('appLanguage', l); window.location.reload(); }}
                  style={{ ...styles.button, borderColor: language === l ? accentColor : 'var(--glass-border)', color: language === l ? (darkMode ? '#38b6e3' : accentColor) : 'var(--text-main)', background: language === l ? `${accentColor}22` : 'transparent' }}>
                  {l === 'sv' ? '🇸🇪 Svenska · السويدية' : l === 'ar' ? '🇸🇦 Arabiska · العربية' : '🌍 Båda · كلاهما'}
                </button>
              ))}
            </div>
          </Section>

          <Section id="appearance" icon="🎨" titleSv="Utseende" titleAr="المظهر">
            <ToggleItem icon="📱" nameSv="Mobilvy" nameAr="عرض الجوال" checked={mobileView} onChange={(c) => handleToggle('mobileView', c, setMobileView, 'mobileView')} />
            <div data-testid="density-setting" role="group" aria-label="Resultattäthet · كثافة النتائج" style={{ display: 'flex', gap: '8px', margin: '12px 0' }}>
              <button type="button" data-testid="density-compact" aria-pressed={density === 'compact'} onClick={() => handleDensity('compact')}
                style={{ flex: 1, minHeight: '44px', borderRadius: '12px', cursor: 'pointer', fontWeight: 800, border: `1px solid ${density === 'compact' ? accentColor : 'var(--glass-border)'}`, background: density === 'compact' ? `${accentColor}22` : 'transparent', color: 'var(--text-main)' }}>
                Kompakt · <span dir="rtl">مضغوطة</span>
              </button>
              <button type="button" data-testid="density-comfortable" aria-pressed={density === 'comfortable'} onClick={() => handleDensity('comfortable')}
                style={{ flex: 1, minHeight: '44px', borderRadius: '12px', cursor: 'pointer', fontWeight: 800, border: `1px solid ${density === 'comfortable' ? accentColor : 'var(--glass-border)'}`, background: density === 'comfortable' ? `${accentColor}22` : 'transparent', color: 'var(--text-main)' }}>
                Bekväm · <span dir="rtl">مريحة</span>
              </button>
            </div>
            <ToggleItem icon="✨" nameSv="Animationer" nameAr="تأثيرات حركية" checked={animations} onChange={(c) => handleToggle('animations', c, setAnimations)} />

            <div style={{ margin: '15px 0' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.9rem' }}>Textstorlek / حجم الخط</span>
                <span style={{ color: accentColor, fontWeight: 'bold' }}>{fontSize}%</span>
              </div>
              <input type="range" min="80" max="130" value={fontSize} aria-label="Textstorlek · حجم الخط" onChange={(e: any) => handleFontSize(parseInt(e.target.value))} style={{ width: '100%', accentColor: accentColor } as any} />
            </div>
            <div style={{ marginTop: '15px' }}>
              <div style={{ color: 'var(--text-secondary)', marginBottom: '10px', fontSize: '0.75rem' }}>Accentfärg · لون التمييز</div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                {([['#3b82f6', 'Blå · أزرق'], ['#10b981', 'Grön · أخضر'], ['#f59e0b', 'Gul · أصفر'], [darkMode ? '#38b6e3' : '#156f9f', 'Himmelsblå · سماوي'], ['#64748b', 'Silver · فضي']] as const).map(([c, name]) => (
                  <button key={c} type="button" aria-pressed={accentColor === c}
                    aria-label={`Accentfärg ${name}`} title={`Accentfärg ${name}`}
                    onClick={() => onAccentChange(c)} style={{ width: '44px', height: '44px', borderRadius: '10px', background: c, border: accentColor === c ? '3px solid var(--text-main)' : '2px solid var(--glass-border)', cursor: 'pointer' }} />
                ))}
              </div>
            </div>
          </Section>

          <Section id="sound" icon="🔔" titleSv="Ljud" titleAr="الصوت">
            <div data-testid="voice-settings" role="group" aria-label="Röstsök · البحث بالصوت" style={{ marginBottom: '15px' }}>
              <div style={{ color: 'var(--text-secondary)', marginBottom: '8px', fontSize: '0.8rem' }}>🎤 Röstsökets språk · لغة البحث بالصوت</div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button type="button" data-testid="voice-lang-sv" aria-pressed={voiceLang === 'sv-SE'} onClick={() => chooseVoiceLang('sv-SE')} style={{ minHeight: '40px', padding: '6px 14px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #1b7fb8', background: voiceLang === 'sv-SE' ? '#1b7fb8' : 'transparent', color: voiceLang === 'sv-SE' ? '#fff' : 'var(--text-main)' }}>Svenska</button>
                <button type="button" data-testid="voice-lang-ar" aria-pressed={voiceLang === 'ar-SA'} onClick={() => chooseVoiceLang('ar-SA')} style={{ minHeight: '40px', padding: '6px 14px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #1b7fb8', background: voiceLang === 'ar-SA' ? '#1b7fb8' : 'transparent', color: voiceLang === 'ar-SA' ? '#fff' : 'var(--text-main)' }}>العربية</button>
                <button type="button" data-testid="voice-read-first" aria-pressed={voiceReadFirst} onClick={toggleVoiceReadFirst} style={{ minHeight: '40px', padding: '6px 14px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #1b7fb8', background: voiceReadFirst ? '#1b7fb8' : 'transparent', color: voiceReadFirst ? '#fff' : 'var(--text-main)' }}>🔊 <span dir="rtl">اقرأ الأولى: {voiceReadFirst ? 'مفعّلة' : 'مطفأة'}</span></button>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
              <span style={{ fontSize: '0.9rem' }}>Hastighet / سرعة النطق</span>
              <span style={{ color: accentColor, fontWeight: 'bold' }}>{ttsSpeed}%</span>
            </div>
            <input type="range" min="50" max="150" value={ttsSpeed} aria-label="Uttalshastighet · سرعة النطق" onChange={(e: any) => { setTtsSpeed(e.target.value); localStorage.setItem('ttsSpeed', e.target.value); }} style={{ width: '100%', accentColor: accentColor } as any} />

            <div style={{ marginTop: '15px', marginBottom: '15px' }}>
              <div style={{ color: 'var(--text-secondary)', marginBottom: '8px', fontSize: '0.8rem' }}>Rösttyp / نوع الصوت</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {['natural', 'female', 'male'].map(v => (
                  <button key={v} onClick={() => handleVoiceChange(v)}
                    style={{
                      flex: 1, padding: '8px', borderRadius: '8px',
                      background: voiceType === v ? `${accentColor}26` : 'var(--surface-secondary)',
                      border: `1px solid ${voiceType === v ? accentColor : 'transparent'}`,
                      color: voiceType === v ? accentColor : 'var(--text-secondary)'
                    }}>
                    {v === 'natural' ? '✨ Naturlig · طبيعي' : v === 'female' ? '👩 Kvinnlig · أنثى' : '👨 Manlig · ذكر'}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ marginTop: '10px' }}>
              <ToggleItem icon="🔊" nameSv="Automatisk uppspelning" nameAr="تشغيل تلقائي للصوت" checked={autoPlay} onChange={(c) => handleToggle('autoPlay', c, setAutoPlay)} />
            </div>
          </Section>

          <Section id="learning" icon="📚" titleSv="Inlärning" titleAr="التعلم">
            <ToggleItem icon="📝" nameSv="Visa exempel" nameAr="إظهار الأمثلة" checked={showExamples} onChange={(c) => handleToggle('showExamples', c, setShowExamples)} />
            <ToggleItem icon="🎯" nameSv="Fokusläge" nameAr="وضع التركيز" checked={focusMode} onChange={(c) => handleToggle('focusMode', c, setFocusMode, 'focusMode')} />
            <ToggleItem icon="👁️" nameSv="Ögonvård" nameAr="حماية العين" checked={eyeCare} onChange={(c) => handleToggle('eyeCare', c, setEyeCare)} />
            <div data-testid="daily-reminder">
              <ToggleItem icon="🔔" nameSv="Daglig påminnelse" nameAr="تنبيه يومي بالمستحق" checked={dailyReminder} onChange={handleDailyReminder} />
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '4px 2px 0' }}>
                Av som standard. Välj morgontid nedan (standard 09:00), kvällstid om du vill (standard 19:00) och vilka veckodagar påminnelsen gäller. I appen: lokal notis vid valda tider och dagar med antal ord att repetera, antalet uppdateras när appen öppnas. På webben visas den när sidan öppnas efter vald tid på vald dag.
                <br />
                <span dir="rtl">مطفأ افتراضياً. اختر وقت الصباح أدناه (الافتراضي 09:00) ووقت المساء إن أردت (الافتراضي 19:00) وأيام الأسبوع التي يعمل فيها التنبيه. في التطبيق: إشعار محلي في الوقتين والأيام المختارة بعدد الكلمات المستحقة ويُحدَّث العدد عند فتح التطبيق. على الويب يظهر عند فتح الصفحة بعد الوقت المختار في يوم مختار.</span>
              </p>
              <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', fontSize: '0.9rem' }}>
                <span>☀️ Morgon · <span dir="rtl">وقت الصباح</span></span>
                <input type="time" data-testid="reminder-time" value={reminderAt}
                  aria-label="Morgonpåminnelse · وقت التنبيه الصباحي"
                  onChange={(e) => handleReminderTime(e.target.value)}
                  style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--glass-border, #1b7fb8)', background: 'var(--surface-secondary)', color: 'var(--text-main)', fontWeight: 700, minHeight: '44px' }} />
              </label>
              <div data-testid="reminder-days" style={{ marginTop: '12px' }}>
                <div style={{ fontSize: '0.9rem', marginBottom: '8px' }}>📅 Veckodagar · <span dir="rtl">أيام التنبيه</span></div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {[{ d: 1, sv: 'Mån', ar: 'الاثنين' }, { d: 2, sv: 'Tis', ar: 'الثلاثاء' }, { d: 3, sv: 'Ons', ar: 'الأربعاء' }, { d: 4, sv: 'Tor', ar: 'الخميس' }, { d: 5, sv: 'Fre', ar: 'الجمعة' }, { d: 6, sv: 'Lör', ar: 'السبت' }, { d: 0, sv: 'Sön', ar: 'الأحد' }].map(({ d, sv, ar }) => (
                    <button key={d} data-testid={`reminder-day-${d}`} aria-pressed={reminderDayList.includes(d)}
                      aria-label={`${sv} · ${ar}`}
                      onClick={() => toggleReminderDay(d)}
                      style={{ padding: '8px 10px', borderRadius: '999px', minHeight: '44px', cursor: 'pointer', fontWeight: 700,
                        border: '1px solid var(--glass-border, #1b7fb8)',
                        background: reminderDayList.includes(d) ? 'rgba(27,127,184,0.18)' : 'var(--surface-secondary)',
                        color: 'var(--text-main)' }}>
                      {sv} · <span dir="rtl">{ar}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                {[{ id: 'workdays', sv: 'Vardagar', ar: 'أيام العمل', days: WORKDAY_REMINDER_DAYS }, { id: 'weekend', sv: 'Helg', ar: 'نهاية الأسبوع', days: WEEKEND_REMINDER_DAYS }, { id: 'all', sv: 'Alla dagar', ar: 'كل الأيام', days: ALL_REMINDER_DAYS }].map(p => (
                  <button key={p.id} data-testid={`reminder-days-${p.id}`}
                    aria-pressed={JSON.stringify(reminderDayList) === JSON.stringify(p.days)}
                    aria-label={`${p.sv} · ${p.ar}`}
                    onClick={() => applyReminderDayPreset(p.days)}
                    style={{ padding: '8px 12px', borderRadius: '999px', minHeight: '44px', cursor: 'pointer', fontWeight: 800,
                      border: '1px solid #1b7fb8',
                      background: JSON.stringify(reminderDayList) === JSON.stringify(p.days) ? 'rgba(27,127,184,0.18)' : 'var(--surface-secondary)',
                      color: 'var(--text-main)' }}>
                    {p.sv} · <span dir="rtl">{p.ar}</span>
                  </button>
                ))}
              </div>
              <div data-testid="reminder-only-due">
                <ToggleItem icon="🤫" nameSv="Bara om ord väntar" nameAr="تنبيه فقط إن وُجد مستحق" checked={reminderOnlyDue} onChange={handleReminderOnlyDue} />
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '4px 2px 0' }}>
                  Av som standard. På: påminnelsen är tyst när inga ord väntar på repetition.
                  <br />
                  <span dir="rtl">مطفأ افتراضياً. عند تفعيله يسكت التنبيه إن لم توجد كلمات مستحقة للمراجعة.</span>
                </p>
              </div>
              <div data-testid="reminder-snooze-at" style={{ marginTop: '12px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.9rem', flexWrap: 'wrap' }}>
                  <span>⏰ Skjut upp till vald tid · <span dir="rtl">أجّل التنبيه إلى وقت أختاره</span></span>
                  <input type="time" data-testid="snooze-time" value={snoozeAt}
                    aria-label="Vald tid för uppskjuten påminnelse · وقت تأجيل التنبيه المختار"
                    onChange={(e) => setSnoozeAt(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--glass-border, #1b7fb8)', background: 'var(--surface-secondary)', color: 'var(--text-main)', fontWeight: 700, minHeight: '44px' }} />
                  <button data-testid="snooze-at-button" onClick={handleSnoozeAt}
                    aria-label="Skjut upp påminnelsen till vald tid · أجّل التنبيه إلى الوقت المختار"
                    style={{ padding: '8px 14px', borderRadius: '999px', minHeight: '44px', cursor: 'pointer', fontWeight: 800, border: '1px solid #1b7fb8', background: 'rgba(27,127,184,0.18)', color: 'var(--text-main)' }}>
                    <span dir="rtl">أجّل إلى هذا الوقت</span>
                  </button>
                </label>
                {snoozeMsg && <p data-testid="snooze-at-msg" role="status" style={{ fontSize: '0.85rem', margin: '6px 2px 0', fontWeight: 700 }}>{snoozeMsg}</p>}
              </div>
              <div data-testid="evening-reminder">
                <ToggleItem icon="🌙" nameSv="Kvällspåminnelse" nameAr="تنبيه مسائي ثانٍ" checked={eveningReminder} onChange={handleEveningReminder} />
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', fontSize: '0.9rem' }}>
                  <span>🌙 Kväll · <span dir="rtl">وقت المساء</span></span>
                  <input type="time" data-testid="reminder-evening-time" value={eveningAt}
                    aria-label="Kvällspåminnelse · وقت التنبيه المسائي"
                    onChange={(e) => handleEveningTime(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--glass-border, #1b7fb8)', background: 'var(--surface-secondary)', color: 'var(--text-main)', fontWeight: 700, minHeight: '44px' }} />
                </label>
              </div>
              <div data-testid="fav-reminder">
                <ToggleItem icon="⭐" nameSv="Favoritord varje dag" nameAr="تذكير بكلمة من المفضلة" checked={favReminder} onChange={handleFavReminder} />
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '4px 2px 0' }}>
                  Av som standard, och notistillstånd begärs först när du slår på den. I appen: en lokal notis varje dag vid vald tid med ett ord ur dina favoriter. På webben visas den när sidan öppnas efter vald tid, inte när sidan är stängd.
                  <br />
                  <span dir="rtl">مطفأ افتراضياً، ولا يُطلب إذن الإشعارات إلا عند تفعيله. في التطبيق: إشعار محلي كل يوم في الوقت الذي تختاره بكلمة من مفضلتك. على الويب يظهر عند فتح الصفحة بعد الوقت المختار، لا وهي مغلقة.</span>
                </p>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', fontSize: '0.9rem' }}>
                  <span>⭐ Favorittid · <span dir="rtl">وقت تذكير المفضلة</span></span>
                  <input type="time" data-testid="fav-reminder-time" value={favAt}
                    aria-label="Tid för favoritordspåminnelse · وقت تذكير كلمة المفضلة"
                    onChange={(e) => handleFavTime(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--glass-border, #1b7fb8)', background: 'var(--surface-secondary)', color: 'var(--text-main)', fontWeight: 700, minHeight: '44px' }} />
                </label>
              </div>
              <div data-testid="islamic-fav-reminder">
                <ToggleItem icon="🕌" nameSv="Islamiskt favorituttryck varje dag" nameAr="تذكير بعبارة إسلامية من المفضلة" checked={islamicFavReminder} onChange={handleIslamicFavReminder} />
                <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '4px 2px 0' }}>
                  Av som standard, och notistillstånd begärs först när du slår på den. I appen: en lokal notis varje dag vid vald tid med ett islamiskt uttryck ur dina favoriter. På webben visas den när sidan öppnas efter vald tid, inte när sidan är stängd.
                  <br />
                  <span dir="rtl">مطفأ افتراضياً، ولا يُطلب إذن الإشعارات إلا عند تفعيله. في التطبيق: إشعار محلي كل يوم في الوقت الذي تختاره بعبارة إسلامية من مفضلتك. على الويب يظهر عند فتح الصفحة بعد الوقت المختار، لا وهي مغلقة.</span>
                </p>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '10px', fontSize: '0.9rem' }}>
                  <span>🕌 Islamisk favorittid · <span dir="rtl">وقت تذكير عبارة المفضلة</span></span>
                  <input type="time" data-testid="islamic-fav-reminder-time" value={islamicFavAt}
                    aria-label="Tid för islamisk favoritpåminnelse · وقت تذكير عبارة المفضلة الإسلامية"
                    onChange={(e) => handleIslamicFavTime(e.target.value)}
                    style={{ padding: '8px 12px', borderRadius: '10px', border: '1px solid var(--glass-border, #1b7fb8)', background: 'var(--surface-secondary)', color: 'var(--text-main)', fontWeight: 700, minHeight: '44px' }} />
                </label>
              </div>
            </div>

            <div style={{ marginTop: '15px' }}>
              <div style={{ color: '#888', marginBottom: '8px', fontSize: '0.8rem' }}>Dagligt mål / الهدف اليومي</div>
              <div style={{ display: 'flex', gap: '8px' }}>
                {[10, 20, 50].map(g => (
                  <button key={g} onClick={() => handleGoalChange(g)}
                    style={{
                      flex: 1, padding: '8px', borderRadius: '8px',
                      background: dailyGoal === g ? `${accentColor}33` : '#333',
                      border: `1px solid ${dailyGoal === g ? accentColor : 'transparent'}`,
                      color: dailyGoal === g ? accentColor : '#bbb'
                    }}>
                    {g}
                  </button>
                ))}
              </div>
            </div>
          </Section>

          <Section id="data" icon="💾" titleSv="Data" titleAr="البيانات">
            <button onClick={() => handleDataAction('export')} style={{ ...styles.button, width: '100%', marginBottom: '8px', textAlign: 'left' }}>📤 Exportera Data / تصدير</button>
            <button onClick={() => handleDataAction('clearFav')} style={{ ...styles.button, width: '100%', marginBottom: '8px', textAlign: 'left', borderColor: '#eab308', color: '#eab308' }}>🗑️ Rensa Favoriter / مسح المفضلة</button>
            <button onClick={() => handleDataAction('reset')} style={{ ...styles.button, width: '100%', textAlign: 'left', borderColor: '#ef4444', color: '#ef4444' }}>⚠️ Återställ Appen / إعادة ضبط</button>
          </Section>

          <Section id="info" icon="ℹ️" titleSv="Information" titleAr="معلومات">
            <button onClick={onOpenChangelog} style={{ ...styles.button, width: '100%', marginBottom: '8px', textAlign: 'left' }}>📋 Changelog / سجل التحديثات</button>
            <button onClick={onOpenDeviceInfo} style={{ ...styles.button, width: '100%', textAlign: 'left' }}>🖥️ Enhetsinfo / معلومات الجهاز</button>
            <div data-testid="search-fields-info" dir="rtl" style={{ textAlign: 'right', fontSize: '0.85rem', color: 'var(--text-main)', lineHeight: 1.7, margin: '10px 2px 2px' }}>
              <strong>حقول البحث الاثنا عشر:</strong> الكلمة السويدية · التعريف السويدي · الصيغ والتصريف · الترجمة العربية ومعناها الموسع · جملة المثال السويدية وترجمتها العربية · الجذر العربي الثلاثي · المرادفات والأضداد · الكلمات المركبة المفككة · العبارات متعددة الكلمات · المصطلحات العامية · العبارات الإسلامية · قوائم المواقف
              <br /><span dir="ltr" style={{ color: 'var(--text-secondary)', fontSize: '0.78rem' }}>Tolv sökfält: svenskt ord · svensk definition · böjningar · arabisk översättning · exempelmening · arabisk rot · synonymer och motsatser · sammansatta ord · fraser · dialektuttryck · islamiska uttryck · situationslistor</span>
            </div>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '12px 2px 2px' }}>
              Ordbas: Lexin (svensk–arabiskt lexikon) från Institutet för språk och folkminnen (Isof), CC BY 4.0.
              <br />
              <span dir="rtl">قاعدة الكلمات: Lexin (القاموس السويدي–العربي) من معهد اللغة والتراث الشعبي Isof، برخصة CC BY 4.0.</span>
            </p>
          </Section>

          <Section id="gamify" icon="🏆" titleSv="Framsteg" titleAr="الإنجازات">
            <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
              <div style={styles.badge} title="5 ord i dag · 5 كلمات اليوم" aria-label="5 ord i dag · 5 كلمات اليوم">🏅</div>
              <div style={styles.badge} title="7 dagar i rad · 7 أيام متتالية" aria-label="7 dagar i rad · 7 أيام متتالية">🔥</div>
              <div style={{ ...styles.badge, opacity: 0.3 }} title="Låst · مقفل" aria-label="Låst · مقفل">🔒</div>
            </div>
          </Section>
        </div>


      </div>
    </div>
  );
};

const styles: { [key: string]: React.CSSProperties } = {
  viewContainer: { width: '100%', boxSizing: 'border-box', padding: '10px 20px', display: 'flex', flexDirection: 'column' },
  modalContent: { background: 'transparent', width: '100%', padding: '0 4px', height: '100%', flex: 1, minHeight: 0, overflow: 'hidden', borderRadius: '28px', border: 'none', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' },
  headerRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px', paddingInline: '10px', boxSizing: 'border-box', marginBottom: '14px', flexShrink: 0 },
  themeToggle: { display: 'flex', gap: '6px', padding: '6px', marginBottom: '16px', flexShrink: 0, background: 'var(--bg-glass)', border: '1px solid var(--glass-border)', borderRadius: '16px', boxSizing: 'border-box' },
  themeBtn: { flex: 1, minHeight: '52px', padding: '10px 6px', borderRadius: '12px', borderWidth: '2px', borderStyle: 'solid', borderColor: 'transparent', background: 'transparent', color: 'var(--text-main)', fontSize: '1rem', fontWeight: 600, cursor: 'pointer', WebkitTapHighlightColor: 'transparent' },
  header: { fontSize: '1.05rem', fontWeight: 'bold', color: 'var(--text-main)', margin: 0, paddingInlineStart: '2px', whiteSpace: 'nowrap', overflow: 'visible' },
  closeCircle: { width: '32px', height: '32px', borderRadius: '50%', border: 'none', background: 'var(--surface-secondary)', color: 'var(--text-main)', fontSize: '1.2rem', cursor: 'pointer' },
  scrollArea: {
    flex: 1,
    overflowY: 'scroll' as const,
    marginBottom: '20px',
    paddingBottom: 'calc(var(--dock-height, 87px) + 24px)',
    WebkitOverflowScrolling: 'touch' as const,
    touchAction: 'pan-y' as const,
    overscrollBehaviorY: 'contain' as const,
  },
  section: { marginBottom: '12px', background: 'var(--bg-glass)', borderRadius: '18px', border: '1px solid', transition: '0.3s' },
  sectionHeader: { padding: '12px 15px', display: 'flex', alignItems: 'center', cursor: 'pointer', minHeight: '56px' },
  sectionIconContainer: { width: '36px', height: '36px', borderRadius: '12px', display: 'flex', alignItems: 'center', justifyContent: 'center', marginRight: '12px', fontSize: '1.1rem' },
  sectionTitle: { margin: 0, fontSize: '1rem', color: 'var(--text-main)' },
  arTitle: { opacity: 1, color: 'var(--text-main)', fontSize: '0.95rem', marginLeft: '8px' },
  sectionContent: { padding: '0 15px 15px', borderTop: '1px solid var(--glass-border)', paddingTop: '15px' },
  item: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 0' },
  itemLeft: { display: 'flex', alignItems: 'center', gap: '12px' },
  itemIcon: { fontSize: '1.2rem' },
  checkbox: { width: '20px', height: '20px', cursor: 'pointer' },
  grid: { display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' },
  button: { padding: '10px', border: '1px solid', borderRadius: '10px', fontWeight: 'bold' },
  badge: { width: '45px', height: '45px', borderRadius: '50%', background: 'var(--surface-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.5rem', border: '1px solid var(--glass-border)' },
  finalBtn: { width: '100%', padding: '16px', border: 'none', borderRadius: '15px', color: '#fff', fontSize: '1rem', fontWeight: 'bold' }
};

export default FullSettings;