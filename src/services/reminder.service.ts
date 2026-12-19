import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { dueCount } from './srs.service';

/**
 * تنبيه يومي اختياري بعدد الكلمات المستحقة (3.2.7).
 * مطفأ افتراضياً ولا يُفعَّل إلا باختيار المستخدم صراحة في الإعدادات،
 * وإذن الإشعارات يُطلب عند التفعيل فقط.
 * حدود صادقة: في التطبيق الأصلي إشعار محلي يومي 09:00 ويُحدَّث العدد
 * كلما فُتح التطبيق؛ على الويب يظهر التنبيه عند فتح الصفحة بعد 09:00
 * أو وهي مفتوحة، ولا وعد بإشعار ويب والصفحة مغلقة.
 */
const KEY = 'snabba_daily_reminder';
const SHOWN_KEY = 'snabba_daily_reminder_shown';
const NOTIF_ID = 32701;
const HOUR = 9;

export const dailyReminderEnabled = (): boolean => {
    try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
};

const bodyFor = (n: number): string => n > 0
    ? `Du har ${n} ord att repetera idag · عندك ${n} كلمة مستحقة للمراجعة اليوم`
    : 'Inga ord att repetera idag · لا كلمات مستحقة اليوم، أحسنت';

const nextNine = (): Date => {
    const d = new Date();
    d.setHours(HOUR, 0, 0, 0);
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
            schedule: { at: nextNine(), every: 'day', repeats: true, allowWhileIdle: true },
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
    if (new Date().getHours() >= HOUR) showIfDue();
    webTimer = setTimeout(() => { showIfDue(); armWeb(); }, Math.max(1000, nextNine().getTime() - Date.now()));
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
