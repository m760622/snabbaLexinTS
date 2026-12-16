/**
 * مراجعة متباعدة محلية: جدولة بسيطة على الجهاز، دون حساب ودون اتصال.
 * المصدر: المفضلة والأخطاء. الدرجات: igen (١٠ دقائق)، bra (يوم × الصندوق)، lätt (٣ أيام × الصندوق).
 */
export interface SrsCard { key: string; swedish: string; arabic: string; box: number; due: number; }
export type Grade = 'again' | 'good' | 'easy';

const KEY = 'snabba_srs_v1';
const DAY = 86400000;

export function nextSchedule(box: number, grade: Grade, now: number): { box: number; due: number } {
    if (grade === 'again') return { box: 1, due: now + 10 * 60000 };
    if (grade === 'good') { const b = Math.min(box + 1, 5); return { box: b, due: now + b * DAY }; }
    const b = Math.min(box + 2, 5); return { box: b, due: now + b * 3 * DAY };
}

function load(): Record<string, SrsCard> {
    try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { return {}; }
}
function save(all: Record<string, SrsCard>) { localStorage.setItem(KEY, JSON.stringify(all)); }

/** بناء طابور الدراسة: المستحق أولاً ثم الجديد، من المفضلة والأخطاء. */
export function buildQueue(now: number = Date.now()): SrsCard[] {
    const all = load();
    const data: any[][] = (window as any).dictionaryData || [];
    const byId = new Map(data.map(r => [String(r[0]), r]));
    let favIds: string[] = [];
    try { favIds = JSON.parse(localStorage.getItem('favorites') || '[]'); } catch { /* ignore */ }
    for (const id of favIds) {
        const row = byId.get(String(id));
        if (row && !all[`fav:${id}`]) all[`fav:${id}`] = { key: `fav:${id}`, swedish: String(row[2]), arabic: String(row[3]), box: 1, due: now };
    }
    let mistakes: any[] = [];
    try { mistakes = JSON.parse(localStorage.getItem('snabbalexin_mistakes') || '[]'); } catch { /* ignore */ }
    for (const m of mistakes) {
        const k = `mis:${String(m.word).toLowerCase()}`;
        if (!all[k]) all[k] = { key: k, swedish: String(m.word), arabic: String(m.translation || ''), box: 1, due: now };
    }
    save(all);
    return Object.values(all).filter(c => c.due <= now).sort((a, b) => a.due - b.due);
}

export function gradeCard(key: string, grade: Grade, now: number = Date.now()): void {
    const all = load();
    const card = all[key];
    if (!card) return;
    const next = nextSchedule(card.box, grade, now);
    card.box = next.box; card.due = next.due;
    save(all);
}

export function dueCount(now: number = Date.now()): number {
    return buildQueue(now).length;
}
