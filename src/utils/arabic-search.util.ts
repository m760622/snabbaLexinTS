// أدوات عربية مشتركة بين عامل البحث وصفحة الكلمة (3.2.3):
// تطبيع، مفتاح جذر ثلاثي، مفتاح صوتي للحروف المتقاربة،
// وكلمات من نفس الجذر. بلا أي أثر جانبي عند الاستيراد.

export function normalizeArabic(text: string): string {
    if (!text) return "";
    let normalized = text.replace(/[\u064B-\u065F\u0670]/g, "");
    normalized = normalized.replace(/[أإآ]/g, "ا");
    normalized = normalized.replace(/ؤ/g, "و");
    normalized = normalized.replace(/ئ/g, "ي");
    normalized = normalized.replace(/ة/g, "ه");
    normalized = normalized.replace(/ى/g, "ي");
    return normalized;
}

// مفتاح جذر ثلاثي يصل المشتقات ببعضها (استلهام/مستلهم/إلهام/ملهم ← لهم)
// بحذف سوابق الاشتقاق المعروفة وحروف العلة الداخلية، ولا يُقبل إلا
// مفتاح ثلاثي كامل حتى لا تتولد نتائج زائفة من كلمات قصيرة.
export function arabicRootKey(word: string): string {
    let w = normalizeArabic((word || "").trim().toLowerCase());
    if (!/^[\u0621-\u064A]+$/.test(w) || w.length < 3) return "";
    for (const pre of ["است", "مست", "بال", "وال", "لل"]) {
        if (w.startsWith(pre) && w.length - pre.length >= 3) { w = w.slice(pre.length); break; }
    }
    if (w.startsWith("ال") && w.length >= 6) w = w.slice(2);
    else if (w.startsWith("ا") && w.length >= 4 && w.length <= 5) w = w.slice(1);
    if (w.length >= 4 && "يتنام".includes(w[0])) w = w.slice(1);
    for (const suf of ["ون", "ين", "ات", "ها", "هم", "ه", "ي"]) {
        if (w.endsWith(suf) && w.length - suf.length >= 3) { w = w.slice(0, -suf.length); break; }
    }
    if (w.length > 3) w = w[0] + w.slice(1).replace(/[او]/g, "");
    return w.length === 3 ? w : "";
}

export function arabicRootKeysOf(fields: string[]): string {
    const keys = new Set<string>();
    for (const f of fields) {
        for (const seg of (f || "").split("|")) {
            const term = seg.trim();
            if (!term || term.includes(" ")) continue;
            const k = arabicRootKey(term);
            if (k) keys.add(k);
        }
    }
    return [...keys].join(" ");
}

// مفتاح صوتي عربي (3.2.3): يطوي الحروف المتقاربة نطقاً التي يخلط
// بينها الكاتب (س/ص، ت/ط، ذ/ز/ظ، د/ض، ح/ه، ق/ك، ث/س) والهمزة،
// حتى يقترح «هل تقصد؟» الكلمة الصحيحة عند خطأ صوتي لا إملائي فقط.
export function arabicPhoneticKey(word: string): string {
    let w = normalizeArabic((word || "").trim().toLowerCase());
    w = w.replace(/[ءؤئ]/g, "");
    w = w.replace(/ص/g, "س").replace(/ط/g, "ت")
         .replace(/[ذظ]/g, "ز").replace(/ض/g, "د")
         .replace(/ح/g, "ه").replace(/ق/g, "ك")
         .replace(/ث/g, "س");
    w = w.replace(/(.)\1+/g, "$1"); // مبادرة 3.2.4: طيّ المكرر لحرف واحد لا حذفهما معاً
    return w;
}

// كلمات من نفس الجذر العربي لصفحة الكلمة (3.2.3): صفوف تشترك مع
// الكلمة الحالية في مفتاح جذر من ترجمتها القصيرة أو الموسعة،
// بلا تكرار سويدي وبلا الكلمة نفسها، وبحد صغير حتى لا تزدحم الصفحة.
export function sameArabicRootRows(row: any[], data: any[][], limit = 6): any[][] {
    if (!row || !data?.length) return [];
    const keys = new Set(arabicRootKeysOf([row[3] || "", row[4] || ""]).split(" ").filter(Boolean));
    if (!keys.size) return [];
    const out: any[][] = [];
    const seen = new Set<string>([(row[2] || "").trim().toLowerCase()]);
    for (const r of data) {
        if (out.length >= limit) break;
        if (!r || r[0]?.toString() === row[0]?.toString()) continue;
        const swe = (r[2] || "").trim().toLowerCase();
        if (!swe || seen.has(swe)) continue;
        const rk = arabicRootKeysOf([r[3] || "", r[4] || ""]).split(" ");
        if (rk.some(k => keys.has(k))) { seen.add(swe); out.push(r); }
    }
    return out;
}

// حروف الجذر عنواناً لقسم «من نفس الجذر» (3.2.4): أول مفتاح جذر
// من ترجمة الكلمة، مفصولاً بشرطات ليُقرأ حرفاً حرفاً باللغتين.
export function arabicRootLettersOf(row: any[]): string {
    if (!row) return "";
    const keys = arabicRootKeysOf([row[3] || "", row[4] || ""]).split(" ").filter(Boolean);
    return keys.length ? keys[0].split("").join("-") : "";
}

// تجريد لواحق الجمع والتثنية وضمائر الملكية المتصلة (3.3.9): متضامنون/متضامنين وكتابها/كاتبهما
// تُرجعان إلى متضامن قبل المطابقة، بدرجة تحت المطابقة الكاملة في العامل.
// الأطول أولاً حتى لا يبتلع «ان» نهاية «تان»، ولا تجريد إن بقي أقل من 3 حروف.
export function stripArabicSuffix(word: string): string {
    let w = normalizeArabic((word || "").trim().toLowerCase());
    if (!/^[\u0621-\u064A]+$/.test(w) || w.length < 5) return w;
    for (const suf of ["هما", "كما", "تان", "ون", "ين", "ات", "ان", "ها", "هم", "هن", "كم", "كن", "نا", "ه", "ك", "ي"]) {
        if (w.endsWith(suf) && w.length - suf.length >= 3) {
            let stem = w.slice(0, -suf.length);
            if (stem.startsWith("ال") && stem.length - 2 >= 3) stem = stem.slice(2);
            return stem;
        }
    }
    return w;
}

// صيغ بديلة للتجريد (3.4.0): المثنى المؤنث والجمع المؤنث السالم
// معلمتان/معلمات أصلها معلمة بالتاء المربوطة، فتُجرَّب الصيغة بـ«ه»
// (تطبيع ة) بجانب الجذع وحده، ولا تُقبل أي صيغة إلا كلمة كاملة في
// الترجمة، فلا تُكسر كلمات تنتهي أصلاً بات/تان مثل أوقات وبنات.
// وتوسيع 3.4.1: المثنى المذكر معلمان أصلها معلم بتجريد «ان»، وجمع
// التكسير الشائع بأنماطه: أطفال←طفل ومدارس←مدرسه وطلاب←طالب
// وكتب←كتاب وبيوت←بيت وقلوب←قلب ورجال←رجل، وكل صيغة لا تُقبل
// إلا كلمة كاملة في الترجمة في العامل، فلا تُكسر كلمة تنتهي أصلاً
// بهذه الحروف ولا يُخترع أصل غير موجود في القاموس.
export function brokenPluralVariants(word: string): string[] {
    const w = normalizeArabic((word || "").trim().toLowerCase());
    if (!/^[\u0621-\u064A]+$/.test(w) || w.length < 3) return [];
    const out = new Set<string>();
    // أفعال ← فعل: أطفال/أقلام/أبواب
    if (/^ا..ا.$/.test(w)) out.add(w[1] + w[2] + w[4]);
    // مفاعل ← مفعله: مدارس/مكاتب
    if (/^م.ا..$/.test(w)) out.add(w[0] + w[1] + w.slice(3) + "ه");
    // فعال ← فاعل: طلاب/كتاب(جمع كاتب)
    if (/^..ا.$/.test(w)) out.add(w[0] + "ا" + w[1] + w[3]);
    // فعل ← فعال: كتب/مدن(مدينه لا) فتُجرَّب ولا تُقبل إلا كاملة
    if (/^...$/.test(w)) { out.add(w[0] + w[1] + "ا" + w[2]); out.add(w + "ه"); }
    // فعول ← فعل: بيوت/قلوب/علوم
    if (/^..و.$/.test(w)) out.add(w[0] + w[1] + w[3]);
    // فعال ← فعل: رجال/جبال
    if (/^..ا.$/.test(w)) out.add(w[0] + w[1] + w[3]);
    out.delete(w);
    return [...out].filter(v => v.length >= 3);
}
export function stripArabicSuffixVariants(word: string): string[] {
    const w = normalizeArabic((word || "").trim().toLowerCase());
    const stem = stripArabicSuffix(w);
    const out: string[] = [];
    if (stem !== w) {
        out.push(stem);
        if (/(تان|ات)$/.test(w) && !stem.endsWith("ه")) out.push(stem + "ه");
    }
    for (const v of brokenPluralVariants(w)) if (!out.includes(v)) out.push(v);
    return out.length ? out : [w];
}

// حارس الترتيب العربي (3.6.2): مقارنة عربية صريحة بـlocale ar،
// فامرأة عجوز قبل مومياء قبل والدة، لا ترتيب معكوس ولا لاتيني.
export function compareArabic362(a: string, b: string): number {
    return String(a || '').localeCompare(String(b || ''), 'ar');
}
