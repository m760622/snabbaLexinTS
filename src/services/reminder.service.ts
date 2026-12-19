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
const TIME_KEY = 'snabba_daily_reminder_time';
export const DEFAULT_REMINDER_TIME = '09:00';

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

export const dailyReminderEnabled = (): boolean => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

const bodyFor = (n: number): string => n > 0
    ? `Du har ${n} ord att repetera idag · عندك ${n} كلمة مستحقة للمراجعة اليوم`
    : 'Inga ord att repetera idag · لا كلمات مستحقة اليوم، أحسنت';

const nextAt = (): Date => {
    const { hour, minute } = parseReminderTime(reminderTime());
    const d = new Date();
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
    return d;
};

async function scheduleNative(): Promise<void> {
    await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] }).catch(() => undefined);
    await LocalNotifications.schedule({
        notifications: [{
            id: NOTIF_ID,
            title: 'SnabbaLexin · راجع اليوم',
            body: bodyFor(dueCount()),
            schedule: { at: nextAt(), every: 'day', repeats: true, allowWhileIdle: true },
        }],
    });
}

let webTimer: ReturnType<typeof setTimeout> | null = null;
function armWeb(): void {
    if (webTimer) clearTimeout(webTimer);
    const showIfDue = () => {
        const today = new Date().toDateString();
        const n = dueCount();
        if (n > 0 && localStorage.getItem(SHOWN_KEY) !== today && 'Notification' in window && Notification.permission === 'granted') {
            new Notification('SnabbaLexin · راجع اليوم', { body: bodyFor(n) });
            localStorage.setItem(SHOWN_KEY, today);
        }
    };
    const { hour, minute } = parseReminderTime(reminderTime());
    const now = new Date();
    if (now.getHours() * 60 + now.getMinutes() >= hour * 60 + minute) showIfDue();
    webTimer = setTimeout(() => { showIfDue(); armWeb(); }, Math.max(1000, nextAt().getTime() - Date.now()));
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
        await LocalNotifications.cancel({ notifications: [{ id: NOTIF_ID }] }).catch(() => undefined);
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
