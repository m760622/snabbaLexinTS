import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { dueCount } from './srs.service';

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

export const dailyReminderEnabled = (): boolean => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

const bodyFor = (n: number): string => n > 0
    ? `Du har ${n} ord att repetera idag · عندك ${n} كلمة مستحقة للمراجعة اليوم`
    : 'Inga ord att repetera idag · لا كلمات مستحقة اليوم، أحسنت';

const nextAt = (time: string = reminderTime()): Date => {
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

async function scheduleNative(): Promise<void> {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }, { id: EVENING_NOTIF_ID }] }).catch(() => undefined);
    await LocalNotifications.schedule({
        notifications: reminderSlots().map(s => ({
            id: s.id,
            title: 'SnabbaLexin · راجع اليوم',
            body: bodyFor(dueCount()),
            schedule: { at: nextAt(s.time), every: 'day' as const, repeats: true, allowWhileIdle: true },
        })),
    });
}

let webTimer: ReturnType<typeof setTimeout> | null = null;
function armWeb(): void {
    if (webTimer) clearTimeout(webTimer);
    const showIfDue = (slot: string) => {
        const today = new Date().toDateString();
        const n = dueCount();
        const shownKey = `${SHOWN_KEY}:${slot}`;
        if (n > 0 && localStorage.getItem(shownKey) !== today && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('SnabbaLexin · راجع اليوم', { body: bodyFor(n) });
            localStorage.setItem(shownKey, today);
        }
    };
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    for (const s of reminderSlots()) {
        const { hour, minute } = parseReminderTime(s.time);
        if (nowMin >= hour * 60 + minute) showIfDue(s.slot);
    }
    const nextMs = Math.min(...reminderSlots().map(s => nextAt(s.time).getTime()));
    webTimer = setTimeout(() => { armWeb(); }, Math.max(1000, nextMs - Date.now()));
}

/** يُستدعى عند فتح التطبيق: يحدّث عدد التنبيه إن كان مفعّلاً، ويسكت إن كان مطفأ. */
export function refreshDailyReminder(): void {
    if (!dailyReminderEnabled()) return;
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
        await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }, { id: EVENING_NOTIF_ID }] }).catch(() => undefined);
    }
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
