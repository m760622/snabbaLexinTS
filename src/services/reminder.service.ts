import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { dueCount, dueInfo } from './srs.service';
import { DIALECT_TERMS } from '../data/dialectData';

/**
 * تنبيه يومي اختياري بعدد الكلمات المستحقة (3.2.7).
 * مطفأ افتراضياً ولا يُفعَّل إلا باختيار المستخدم صراحة في الإعدادات،
 * وإذن الإشعارات يُطلب عند التفعيل فقط.
 * حدود صادقة: في التطبيق الأصلي إشعار محلي يومي بوقت يختاره المستخدم (الافتراضي 09:00) ويُحدَّث العدد
 * كلما فُتح التطبيق؛ على الويب يظهر التنبيه عند فتح الصفحة بعد الوقت المختار
 * أو وهي مفتوحة، ولا وعد بإشعار ويب والصفحة مغلقة.
 */
const KEY = 'snabba_daily_reminder';
const SHOWN_KEY = 'snabba_daily_reminder_shown';
const NOTIF_ID = 32701;
const EVENING_NOTIF_ID = 32702;
const TIME_KEY = 'snabba_daily_reminder_time';
const EVENING_KEY = 'snabba_evening_reminder';
const EVENING_TIME_KEY = 'snabba_evening_reminder_time';
const DAYS_KEY = 'snabba_reminder_days';
const ONLY_DUE_KEY = 'snabba_reminder_only_due';
const FAV_KEY = 'snabba_fav_reminder';
const FAV_TIME_KEY = 'snabba_fav_reminder_time';
const FAV_SHOWN_KEY = 'snabba_fav_reminder_shown';
export const FAV_NOTIF_ID = 33801;
const ISLAMIC_FAV_KEY = 'snabba_islamic_fav_reminder';
const ISLAMIC_FAV_TIME_KEY = 'snabba_islamic_fav_reminder_time';
const ISLAMIC_FAV_SHOWN_KEY = 'snabba_islamic_fav_reminder_shown';
export const ISLAMIC_FAV_NOTIF_ID = 33901;
export const DEFAULT_ISLAMIC_FAV_REMINDER_TIME = '08:30';
export const REMINDER_OPEN_ISLAMIC_EVENT = 'snabba-open-islamic';
export const DEFAULT_FAV_REMINDER_TIME = '08:00';
export const WORKDAY_REMINDER_DAYS = [1, 2, 3, 4, 5]; // Mon-Fri (JS getDay)
export const WEEKEND_REMINDER_DAYS = [0, 6]; // Sun + Sat
export const ALL_REMINDER_DAYS = [0, 1, 2, 3, 4, 5, 6]; // JS getDay: 0=Sunday
const DAY_NOTIF_BASE = 33000;
export const DEFAULT_REMINDER_TIME = '09:00';
export const DEFAULT_EVENING_REMINDER_TIME = '19:00';

/** وقت التنبيه المختار HH:MM، الافتراضي 09:00، وقيمة فاسدة ترجع للافتراضي. */
export function parseReminderTime(v: string | null): { hour: number; minute: number } {
    const m = /^(\d{1,2}):(\d{2})$/.exec((v || '').trim());
    if (!m) return { hour: 9, minute: 0 };
    const hour = Number(m[1]), minute = Number(m[2]);
    if (hour > 23 || minute > 59) return { hour: 9, minute: 0 };
    return { hour, minute };
}
export const formatReminderTime = (hour: number, minute: number): string =>
    `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
export function reminderTime(): string {
    try {
        const { hour, minute } = parseReminderTime(localStorage.getItem(TIME_KEY));
        return formatReminderTime(hour, minute);
    } catch { return DEFAULT_REMINDER_TIME; }
}

/** التنبيه المسائي اختياري ومطفأ افتراضياً، ولا يعمل إلا مع التنبيه اليومي المفعّل. */
export const eveningReminderEnabled = (): boolean => {
    try { return localStorage.getItem(EVENING_KEY) === '1'; } catch { return false; }
};
export function eveningReminderTime(): string {
    try {
        const raw = localStorage.getItem(EVENING_TIME_KEY);
        if (!raw) return DEFAULT_EVENING_REMINDER_TIME;
        const { hour, minute } = parseReminderTime(raw);
        return formatReminderTime(hour, minute);
    } catch { return DEFAULT_EVENING_REMINDER_TIME; }
}

/** أيام التنبيه المختارة (3.3.0): الافتراضي كل الأيام، وقيمة فاسدة أو فارغة ترجع لكل الأيام. */
export function parseReminderDays(v: string | null): number[] {
    if (!v) return [...ALL_REMINDER_DAYS];
    try {
        const raw = JSON.parse(v);
        if (!Array.isArray(raw)) return [...ALL_REMINDER_DAYS];
        const days = [...new Set(raw.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
        return days.length ? days : [...ALL_REMINDER_DAYS];
    } catch { return [...ALL_REMINDER_DAYS]; }
}
export function reminderDays(): number[] {
    try { return parseReminderDays(localStorage.getItem(DAYS_KEY)); } catch { return [...ALL_REMINDER_DAYS]; }
}
/** حفظ الأيام المختارة وإعادة الجدولة فوراً إن كان التنبيه مفعّلاً؛ لا يطلب إذناً بنفسه، ولا يوم فارغ. */
export function setReminderDays(days: number[]): number[] {
    const clean = [...new Set(days.map(Number).filter(d => Number.isInteger(d) && d >= 0 && d <= 6))].sort((a, b) => a - b);
    const saved = clean.length ? clean : [...ALL_REMINDER_DAYS];
    try { localStorage.setItem(DAYS_KEY, JSON.stringify(saved)); } catch { /* ignore */ }
    if (dailyReminderEnabled()) refreshDailyReminder();
    return saved;
}
/** أقرب موعد قادم لوقت التنبيه في يوم مختار. */
export function nextReminderAt(time: string, days: number[], from: Date = new Date()): Date {
    const { hour, minute } = parseReminderTime(time);
    const allowed = days.length ? days : ALL_REMINDER_DAYS;
    for (let add = 0; add <= 7; add++) {
        const d = new Date(from); d.setDate(d.getDate() + add); d.setHours(hour, minute, 0, 0);
        if (d.getTime() > from.getTime() && allowed.includes(d.getDay())) return d;
    }
    const d = new Date(from); d.setDate(d.getDate() + 1); d.setHours(hour, minute, 0, 0); return d;
}
const allNotifIds = (): number[] => [NOTIF_ID, EVENING_NOTIF_ID, FAV_NOTIF_ID, ISLAMIC_FAV_NOTIF_ID,
    ...ALL_REMINDER_DAYS.map(d => DAY_NOTIF_BASE + d),
    ...ALL_REMINDER_DAYS.map(d => DAY_NOTIF_BASE + 10 + d)];

/** خيار «تنبيه فقط إن وُجد مستحق» (3.3.1): مطفأ افتراضياً، وحين يُفعَّل يسكت التنبيه عند صفر كلمات. */
export const reminderOnlyDueEnabled = (): boolean => {
    try { return localStorage.getItem(ONLY_DUE_KEY) === '1'; } catch { return false; }
};
export function setReminderOnlyDue(on: boolean): boolean {
    try { if (on) localStorage.setItem(ONLY_DUE_KEY, '1'); else localStorage.removeItem(ONLY_DUE_KEY); } catch { /* ignore */ }
    if (dailyReminderEnabled()) refreshDailyReminder();
    return on;
}
/** هل يُعرض التنبيه بهذا العدد؟ الخيار مطفأ: دائماً؛ مفعّل: فقط إن وُجد مستحق. */
export const shouldRemind = (due: number, onlyDue: boolean): boolean => !onlyDue || due > 0;

export const dailyReminderEnabled = (): boolean => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

/** نص التنبيه (3.3.2): العدد وأقدم كلمة مستحقة باسمها إن وُجدت. */
export const reminderBody = (n: number, oldest?: { swedish: string; arabic: string } | null): string => n > 0
    ? `Du har ${n} ord att repetera idag · عندك ${n} كلمة مستحقة للمراجعة اليوم` +
      (oldest ? ` · Äldsta: ${oldest.swedish} · أقدم كلمة: ${oldest.swedish}${oldest.arabic ? ` (${oldest.arabic})` : ''}` : '')
    : 'Inga ord att repetera idag · لا كلمات مستحقة اليوم، أحسنت';
const bodyFor = (n: number): string => reminderBody(n, dueInfo().oldest);

/** ضغط التنبيه يفتح أقدم كلمة مباشرة (3.3.3): الكلمة تسافر في extra الإشعار الأصلي وdata إشعار الويب. */
export const REMINDER_OPEN_EVENT = 'snabba-open-word';
/** زر دراسة في التنبيه (3.3.4): إجراء أصلي يفتح مراجعة أقدم كلمة مستحقة. */
export const REMINDER_STUDY_EVENT = 'snabba-study-oldest';
export const REMINDER_ACTION_TYPE_ID = 'snabba-reminder-study';
export const REMINDER_STUDY_ACTION_ID = 'study-oldest';
/** تأجيل التنبيه ساعة واحدة من زر في إشعاره (3.3.5): إجراء أصلي، وعلى الويب مؤقّت داخل الصفحة. */
export const REMINDER_SNOOZE_ACTION_ID = 'snooze-1h';
export const REMINDER_SNOOZE_15M_ACTION_ID = 'snooze-15m';
export const REMINDER_SNOOZE_TOMORROW_ACTION_ID = 'snooze-tomorrow';
export type SnoozeOption = '15m' | '1h' | 'tomorrow';
export const REMINDER_SNOOZE_EVENT = 'snabba-snooze-reminder';
export const SNOOZE_NOTIF_ID = 32703;
const SNOOZE_KEY = 'snabba_reminder_snooze_until';
export const reminderActionTypes = () => [{ id: REMINDER_ACTION_TYPE_ID, actions: [
    { id: REMINDER_STUDY_ACTION_ID, title: 'Studera · ادرس' },
    { id: REMINDER_SNOOZE_15M_ACTION_ID, title: 'Påminn om 15 minuter · ذكّرني بعد 15 دقيقة' },
    { id: REMINDER_SNOOZE_ACTION_ID, title: 'Påminn om 1 timme · ذكّرني بعد ساعة' },
    { id: REMINDER_SNOOZE_TOMORROW_ACTION_ID, title: 'Påminn imorgon · ذكّرني غداً' },
] }];
/** موعد التأجيل بمدة مختارة (3.3.6): 15 دقيقة أو ساعة أو للغد (يوم كامل). */
export const snoozeUntil = (from: Date = new Date(), option: SnoozeOption = '1h'): Date =>
    new Date(from.getTime() + (option === '15m' ? 15 : option === 'tomorrow' ? 24 * 60 : 60) * 60 * 1000);
/** موعد تأجيل بوقت يختاره المستخدم (3.3.7): اليوم إن لم يمرّ وإلا غداً في الوقت نفسه. */
export function snoozeAtTime(time: string, from: Date = new Date()): Date {
    const { hour, minute } = parseReminderTime(time);
    const at = new Date(from); at.setHours(hour, minute, 0, 0);
    if (at.getTime() <= from.getTime()) at.setDate(at.getDate() + 1);
    return at;
}
let snoozeTimer: ReturnType<typeof setTimeout> | null = null;
/** جدولة تنبيه مؤجل ساعة: أصلياً إشعار لمرة واحدة، وعلى الويب مؤقّت ما دامت الصفحة مفتوحة. */
export function scheduleSnoozeReminder(from: Date = new Date(), option: SnoozeOption = '1h'): Date {
    const at = snoozeUntil(from, option);
    try { localStorage.setItem(SNOOZE_KEY, at.toISOString()); } catch { /* ignore */ }
    if (Capacitor.isNativePlatform()) {
        LocalNotifications.schedule({ notifications: [{
            id: SNOOZE_NOTIF_ID,
            title: 'SnabbaLexin · راجع اليوم',
            body: bodyFor(dueCount()),
            extra: reminderOpenExtra(dueInfo().oldest),
            actionTypeId: REMINDER_ACTION_TYPE_ID,
            schedule: { at, allowWhileIdle: true },
        }] }).catch(() => undefined);
    } else if (typeof window !== 'undefined') {
        if (snoozeTimer) clearTimeout(snoozeTimer);
        snoozeTimer = setTimeout(() => {
            if ('Notification' in window && Notification.permission === 'granted') {
                const oldest = dueInfo().oldest;
                const notif = new Notification('SnabbaLexin · راجع اليوم', { body: bodyFor(dueCount()), data: reminderOpenExtra(oldest) } as NotificationOptions);
                notif.onclick = () => { window.focus(); const w = parseReminderOpenWord((notif as any).data); if (w) window.dispatchEvent(new CustomEvent(REMINDER_OPEN_EVENT, { detail: { word: w } })); notif.close(); };
            }
        }, Math.max(1000, at.getTime() - Date.now()));
    }
    return at;
}
/** جدولة تأجيل التنبيه لوقت مختار من منتقي الوقت (3.3.7). */
export function scheduleSnoozeAt(time: string, from: Date = new Date()): Date {
    const at = snoozeAtTime(time, from);
    try { localStorage.setItem(SNOOZE_KEY, at.toISOString()); } catch { /* ignore */ }
    if (Capacitor.isNativePlatform()) {
        LocalNotifications.schedule({ notifications: [{
            id: SNOOZE_NOTIF_ID, title: 'SnabbaLexin · راجع اليوم', body: bodyFor(dueCount()),
            extra: reminderOpenExtra(dueInfo().oldest), actionTypeId: REMINDER_ACTION_TYPE_ID,
            schedule: { at, allowWhileIdle: true },
        }] }).catch(() => undefined);
    } else if (typeof window !== 'undefined') {
        if (snoozeTimer) clearTimeout(snoozeTimer);
        snoozeTimer = setTimeout(() => {
            if ('Notification' in window && Notification.permission === 'granted') {
                const oldest = dueInfo().oldest;
                const notif = new Notification('SnabbaLexin · راجع اليوم', { body: bodyFor(dueCount()), data: reminderOpenExtra(oldest) } as NotificationOptions);
                notif.onclick = () => { window.focus(); const w = parseReminderOpenWord((notif as any).data); if (w) window.dispatchEvent(new CustomEvent(REMINDER_OPEN_EVENT, { detail: { word: w } })); notif.close(); };
            }
        }, Math.max(1000, at.getTime() - Date.now()));
    }
    return at;
}
export const reminderOpenExtra = (oldest?: { swedish: string; key?: string } | null): Record<string, string> =>
    oldest ? { openWord: oldest.swedish, openWordKey: oldest.key || '' } : {};
export function parseReminderOpenWord(extra: any): string {
    if (!extra || typeof extra !== 'object') return '';
    return String(extra.openWord || '').trim();
}
/** مستمع ضغط الإشعار الأصلي؛ يعيد دالة إلغاء. على الويب لا شيء (onclick في armWeb). */
export function initReminderOpenListener(onOpen: (word: string) => void, onStudy?: () => void, onIslamic?: (term?: string) => void): () => void {
    if (!Capacitor.isNativePlatform()) return () => undefined;
    let handle: { remove: () => Promise<void> } | null = null;
    LocalNotifications.registerActionTypes({ types: reminderActionTypes() }).catch(() => undefined);
    LocalNotifications.addListener('localNotificationActionPerformed', (e: any) => {
        if (e?.actionId === REMINDER_STUDY_ACTION_ID) { onStudy && onStudy(); return; }
        if (e?.actionId === REMINDER_SNOOZE_15M_ACTION_ID) { scheduleSnoozeReminder(new Date(), '15m'); return; }
        if (e?.actionId === REMINDER_SNOOZE_TOMORROW_ACTION_ID) { scheduleSnoozeReminder(new Date(), 'tomorrow'); return; }
        if (e?.actionId === REMINDER_SNOOZE_ACTION_ID) { scheduleSnoozeReminder(); return; }
        if (e?.notification?.extra?.openIslamic) { onIslamic && onIslamic(String(e.notification.extra.islamicTerm || '')); return; }
        const word = parseReminderOpenWord(e?.notification?.extra);
        if (word) onOpen(word);
    }).then(h => { handle = h as any; }).catch(() => undefined);
    return () => { handle?.remove().catch(() => undefined); };
}

export const nextAt = (time: string = reminderTime()): Date => {
    const { hour, minute } = parseReminderTime(time);
    const d = new Date();
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    return d;
};

/** مواعيد التنبيه المفعّلة: الصباحي دائماً مع المفتاح الرئيسي، والمسائي باختيار المستخدم. */
export const reminderSlots = (): Array<{ id: number; slot: string; time: string }> => {
    const slots = [{ id: NOTIF_ID, slot: 'morning', time: reminderTime() }];
    if (eveningReminderEnabled()) slots.push({ id: EVENING_NOTIF_ID, slot: 'evening', time: eveningReminderTime() });
    return slots;
};

/** تذكير بكلمة من المفضلة بوقت يختاره المستخدم (3.3.8): مطفأ افتراضياً ولا إذن إلا بتفعيله. */
export const favReminderEnabled = (): boolean => {
    try { return localStorage.getItem(FAV_KEY) === '1'; } catch { return false; }
};
export function favReminderTime(): string {
    try {
        const raw = localStorage.getItem(FAV_TIME_KEY);
        if (!raw) return DEFAULT_FAV_REMINDER_TIME;
        const { hour, minute } = parseReminderTime(raw);
        return formatReminderTime(hour, minute);
    } catch { return DEFAULT_FAV_REMINDER_TIME; }
}
export function setFavReminderTime(time: string): string {
    const { hour, minute } = parseReminderTime(time);
    const saved = formatReminderTime(hour, minute);
    try { localStorage.setItem(FAV_TIME_KEY, saved); } catch { /* ignore */ }
    if (favReminderEnabled()) refreshDailyReminder();
    return saved;
}
/** كلمة المفضلة لليوم بتناوب حتمي بالتاريخ من المفضلة نفسها. */
export function favWordForDay(today: number = Math.floor(Date.now() / 86400000)): { swedish: string; arabic: string } | null {
    try {
        const ids: string[] = JSON.parse(localStorage.getItem('favorites') || '[]');
        if (!ids.length) return null;
        const id = String(ids[Math.abs(today) % ids.length]);
        const data: any[][] = (typeof window !== 'undefined' && (window as any).dictionaryData) || [];
        const row = data.find(r => String(r[0]) === id);
        return row ? { swedish: String(row[2]).trim(), arabic: String(row[3]).trim() } : { swedish: id, arabic: '' };
    } catch { return null; }
}
export const favReminderBody = (w: { swedish: string; arabic: string } | null): string => w
    ? `Dagens favoritord: ${w.swedish}${w.arabic ? ` · كلمة مفضلتك اليوم: ${w.swedish} (${w.arabic})` : ''}`
    : 'Lägg till favoriter för att få ett favoritord · أضف كلمات لمفضلتك ليصلك تذكير بها';
export async function enableFavReminder(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== 'granted') return false;
        localStorage.setItem(FAV_KEY, '1');
        await scheduleNative();
        return true;
    }
    if (!('Notification' in window)) return false;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return false;
    localStorage.setItem(FAV_KEY, '1');
    armWeb();
    return true;
}
export async function disableFavReminder(): Promise<void> {
    try { localStorage.removeItem(FAV_KEY); } catch { /* ignore */ }
    if (Capacitor.isNativePlatform()) {
        await LocalNotifications.cancel({ notifications: [{ id: FAV_NOTIF_ID }] }).catch(() => undefined);
    }
    if (dailyReminderEnabled()) refreshDailyReminder();
}

/** تذكير بعبارة إسلامية من المفضلة بوقت يختاره المستخدم (3.3.9): مطفأ افتراضياً ولا إذن إلا بتفعيله. */
export const islamicFavReminderEnabled = (): boolean => {
    try { return localStorage.getItem(ISLAMIC_FAV_KEY) === '1'; } catch { return false; }
};
export function islamicFavReminderTime(): string {
    try {
        const raw = localStorage.getItem(ISLAMIC_FAV_TIME_KEY);
        if (!raw) return DEFAULT_ISLAMIC_FAV_REMINDER_TIME;
        const { hour, minute } = parseReminderTime(raw);
        return formatReminderTime(hour, minute);
    } catch { return DEFAULT_ISLAMIC_FAV_REMINDER_TIME; }
}
export function setIslamicFavReminderTime(time: string): string {
    const { hour, minute } = parseReminderTime(time);
    const saved = formatReminderTime(hour, minute);
    try { localStorage.setItem(ISLAMIC_FAV_TIME_KEY, saved); } catch { /* ignore */ }
    if (islamicFavReminderEnabled()) refreshDailyReminder();
    return saved;
}
/** عبارة المفضلة لليوم بتناوب حتمي بالتاريخ من مفضلة العبارات نفسها. */
export function islamicFavPhraseForDay(today: number = Math.floor(Date.now() / 86400000)): { term: string; meaningAr: string; swedishApprox: string } | null {
    try {
        const favs: string[] = JSON.parse(localStorage.getItem('snabba_islamic_favorites') || '[]');
        const phrases = DIALECT_TERMS.filter(t => t.kind === 'islamic' && favs.includes(t.term));
        if (!phrases.length) return null;
        const p = phrases[Math.abs(today) % phrases.length];
        return { term: p.term, meaningAr: p.meaningAr, swedishApprox: p.swedishApprox };
    } catch { return null; }
}
export const islamicFavReminderBody = (p: { term: string; meaningAr: string } | null): string => p
    ? `Dagens islamiska uttryck: ${p.term} · عبارة مفضلتك اليوم: ${p.term} (${p.meaningAr})`
    : 'Lägg till islamiska uttryck i favoriter · أضف عبارات إسلامية لمفضلتك ليصلك تذكير بها';
export async function enableIslamicFavReminder(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== 'granted') return false;
        localStorage.setItem(ISLAMIC_FAV_KEY, '1');
        await scheduleNative();
        return true;
    }
    if (!('Notification' in window)) return false;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return false;
    localStorage.setItem(ISLAMIC_FAV_KEY, '1');
    armWeb();
    return true;
}
export async function disableIslamicFavReminder(): Promise<void> {
    try { localStorage.removeItem(ISLAMIC_FAV_KEY); } catch { /* ignore */ }
    if (Capacitor.isNativePlatform()) {
        await LocalNotifications.cancel({ notifications: [{ id: ISLAMIC_FAV_NOTIF_ID }] }).catch(() => undefined);
    }
    if (dailyReminderEnabled() || favReminderEnabled()) refreshDailyReminder();
}

async function scheduleNative(): Promise<void> {
    await LocalNotifications.cancel({ notifications: allNotifIds().map(id => ({ id })) }).catch(() => undefined);
    const days = reminderDays();
    const favWord = favReminderEnabled() ? favWordForDay() : null;
    const favNotif = favReminderEnabled() ? [{
        id: FAV_NOTIF_ID, title: 'SnabbaLexin · كلمة من مفضلتي', body: favReminderBody(favWord),
        extra: reminderOpenExtra(favWord), actionTypeId: REMINDER_ACTION_TYPE_ID,
        schedule: { on: { hour: parseReminderTime(favReminderTime()).hour, minute: parseReminderTime(favReminderTime()).minute }, repeats: true, allowWhileIdle: true },
    }] : [];
    const islamicPhrase = islamicFavReminderEnabled() ? islamicFavPhraseForDay() : null;
    const islamicNotif = islamicFavReminderEnabled() ? [{
        id: ISLAMIC_FAV_NOTIF_ID, title: 'SnabbaLexin · عبارة من مفضلتي', body: islamicFavReminderBody(islamicPhrase),
        extra: { openIslamic: '1', islamicTerm: islamicPhrase ? islamicPhrase.term : '' }, actionTypeId: REMINDER_ACTION_TYPE_ID,
        schedule: { on: { hour: parseReminderTime(islamicFavReminderTime()).hour, minute: parseReminderTime(islamicFavReminderTime()).minute }, repeats: true, allowWhileIdle: true },
    }] : [];
    // «فقط إن وُجد مستحق»: صفر كلمات عند آخر فتح للتطبيق يعني لا إشعار مستحق مجدولاً
    if (!dailyReminderEnabled() || !shouldRemind(dueCount(), reminderOnlyDueEnabled())) {
        const extra = [...favNotif, ...islamicNotif];
        if (extra.length) await LocalNotifications.schedule({ notifications: extra as any });
        return;
    }
    await LocalNotifications.schedule({
        notifications: [...favNotif, ...islamicNotif, ...reminderSlots().flatMap((s, slotIdx) => days.map(day => {
            const { hour, minute } = parseReminderTime(s.time);
            return {
                id: DAY_NOTIF_BASE + slotIdx * 10 + day,
                title: 'SnabbaLexin · راجع اليوم',
                body: bodyFor(dueCount()),
                extra: reminderOpenExtra(dueInfo().oldest),
                actionTypeId: REMINDER_ACTION_TYPE_ID,
                // Capacitor Weekday: Sunday=1 .. Saturday=7, JS getDay: Sunday=0
                schedule: { on: { weekday: (day + 1) as any, hour, minute }, repeats: true, allowWhileIdle: true },
            };
        }))],
    } as any);
}

let webTimer: ReturnType<typeof setTimeout> | null = null;
function armWeb(): void {
    if (webTimer) clearTimeout(webTimer);
    const showIfDue = (slot: string) => {
        const today = new Date().toDateString();
        const n = dueCount();
        const shownKey = `${SHOWN_KEY}:${slot}`;
        if (shouldRemind(n, reminderOnlyDueEnabled()) && localStorage.getItem(shownKey) !== today && 'Notification' in window && Notification.permission === 'granted') {
            const oldest = dueInfo().oldest;
            const notif = new Notification('SnabbaLexin · راجع اليوم', { body: bodyFor(n), data: { ...reminderOpenExtra(oldest), studyOldest: oldest ? oldest.swedish : '' } } as NotificationOptions);
            notif.onclick = () => {
                window.focus();
                const word = parseReminderOpenWord((notif as any).data);
                if (word) window.dispatchEvent(new CustomEvent(REMINDER_OPEN_EVENT, { detail: { word } }));
                notif.close();
            };
            localStorage.setItem(shownKey, today);
        }
    };
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    // تذكير المفضلة على الويب عند فتح الصفحة بعد وقته (3.3.8)، مرة في اليوم
    if (favReminderEnabled()) {
        const { hour, minute } = parseReminderTime(favReminderTime());
        const today = now.toDateString();
        if (nowMin >= hour * 60 + minute && localStorage.getItem(FAV_SHOWN_KEY) !== today && 'Notification' in window && Notification.permission === 'granted') {
            const w = favWordForDay();
            const notif = new Notification('SnabbaLexin · كلمة من مفضلتي', { body: favReminderBody(w), data: reminderOpenExtra(w) } as NotificationOptions);
            notif.onclick = () => { window.focus(); const word = parseReminderOpenWord((notif as any).data); if (word) window.dispatchEvent(new CustomEvent(REMINDER_OPEN_EVENT, { detail: { word } })); notif.close(); };
            localStorage.setItem(FAV_SHOWN_KEY, today);
        }
    }
    // تذكير عبارة المفضلة على الويب عند فتح الصفحة بعد وقته (3.3.9)، مرة في اليوم
    if (islamicFavReminderEnabled()) {
        const { hour, minute } = parseReminderTime(islamicFavReminderTime());
        const today = now.toDateString();
        if (nowMin >= hour * 60 + minute && localStorage.getItem(ISLAMIC_FAV_SHOWN_KEY) !== today && 'Notification' in window && Notification.permission === 'granted') {
            const phrase = islamicFavPhraseForDay();
            const notif = new Notification('SnabbaLexin · عبارة من مفضلتي', { body: islamicFavReminderBody(phrase), data: { openIslamic: '1', islamicTerm: phrase ? phrase.term : '' } } as NotificationOptions);
            notif.onclick = () => { window.focus(); window.dispatchEvent(new CustomEvent(REMINDER_OPEN_ISLAMIC_EVENT, { detail: { term: phrase ? phrase.term : '' } })); notif.close(); };
            localStorage.setItem(ISLAMIC_FAV_SHOWN_KEY, today);
        }
    }
    if (dailyReminderEnabled() && reminderDays().includes(now.getDay())) {
        for (const s of reminderSlots()) {
            const { hour, minute } = parseReminderTime(s.time);
            if (nowMin >= hour * 60 + minute) showIfDue(s.slot);
        }
    }
    const nextCandidates = [...(dailyReminderEnabled() ? reminderSlots().map(s => nextReminderAt(s.time, reminderDays(), now).getTime()) : []),
        ...(favReminderEnabled() ? [nextReminderAt(favReminderTime(), ALL_REMINDER_DAYS, now).getTime()] : []),
        ...(islamicFavReminderEnabled() ? [nextReminderAt(islamicFavReminderTime(), ALL_REMINDER_DAYS, now).getTime()] : [])];
    const nextMs = nextCandidates.length ? Math.min(...nextCandidates) : now.getTime() + 3600000;
    webTimer = setTimeout(() => { armWeb(); }, Math.max(1000, nextMs - Date.now()));
}

/** يُستدعى عند فتح التطبيق: يحدّث عدد التنبيه إن كان مفعّلاً، ويسكت إن كان مطفأ. */
export function refreshDailyReminder(): void {
    if (!dailyReminderEnabled() && !favReminderEnabled() && !islamicFavReminderEnabled()) return;
    if (Capacitor.isNativePlatform()) { scheduleNative().catch(() => undefined); }
    else armWeb();
}

export async function enableDailyReminder(): Promise<boolean> {
    if (Capacitor.isNativePlatform()) {
        const perm = await LocalNotifications.requestPermissions();
        if (perm.display !== 'granted') return false;
        localStorage.setItem(KEY, '1');
        await scheduleNative();
        return true;
    }
    if (!('Notification' in window)) return false;
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return false;
    localStorage.setItem(KEY, '1');
    armWeb();
    return true;
}

export async function disableDailyReminder(): Promise<void> {
    localStorage.removeItem(KEY);
    if (webTimer) { clearTimeout(webTimer); webTimer = null; }
    if (Capacitor.isNativePlatform()) {
        await LocalNotifications.cancel({ notifications: [...allNotifIds(), SNOOZE_NOTIF_ID].map(id => ({ id })) }).catch(() => undefined);
    }
    if (snoozeTimer) { clearTimeout(snoozeTimer); snoozeTimer = null; }
    try { localStorage.removeItem(SNOOZE_KEY); } catch { /* ignore */ }
    if (favReminderEnabled() || islamicFavReminderEnabled()) refreshDailyReminder();
}

/** حفظ وقت التنبيه وإعادة جدولته فوراً إن كان مفعّلاً؛ لا يطلب إذناً بنفسه. */
export function setReminderTime(time: string): string {
    const { hour, minute } = parseReminderTime(time);
    const saved = formatReminderTime(hour, minute);
    try { localStorage.setItem(TIME_KEY, saved); } catch { /* ignore */ }
    if (dailyReminderEnabled()) refreshDailyReminder();
    return saved;
}

/** تفعيل/إطفاء التنبيه المسائي وحفظ وقته؛ لا يطلب إذناً بنفسه، الإذن عند تفعيل الرئيسي فقط. */
export function setEveningReminderEnabled(on: boolean): boolean {
    try { if (on) localStorage.setItem(EVENING_KEY, '1'); else localStorage.removeItem(EVENING_KEY); } catch { /* ignore */ }
    if (dailyReminderEnabled()) refreshDailyReminder();
    return on;
}
export function setEveningReminderTime(time: string): string {
    const { hour, minute } = parseReminderTime(time);
    const saved = formatReminderTime(hour, minute);
    try { localStorage.setItem(EVENING_TIME_KEY, saved); } catch { /* ignore */ }
    if (dailyReminderEnabled()) refreshDailyReminder();
    return saved;
}
