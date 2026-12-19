/**
 * جدول تصريف من الصيغ الموجودة في بيانات Lexin فقط، بلا اختراع صيغ.
 * التسميات بحسب نوع الكلمة وترتيب الصيغ الشائع في Lexin،
 * وما لا يُعرف يُسمّى «صيغة» برقمها بصدق.
 */
export interface FormRow { labelSv: string; labelAr: string; form: string; }

const VERB_LABELS: Array<[string, string]> = [
    ['Infinitiv', 'المصدر'],
    ['Presens', 'المضارع'],
    ['Preteritum', 'الماضي'],
    ['Supinum', 'اسم المفعول'],
    ['Imperativ', 'الأمر'],
];
const NOUN_LABELS: Array<[string, string]> = [
    ['Singular obestämd', 'مفرد نكرة'],
    ['Singular bestämd', 'مفرد معرفة'],
    ['Plural obestämd', 'جمع نكرة'],
    ['Plural bestämd', 'جمع معرفة'],
];
const ADJ_LABELS: Array<[string, string]> = [
    ['Grundform', 'الصيغة الأساسية'],
    ['Neutrum', 'المحايد'],
    ['Plural / bestämd', 'الجمع / المعرفة'],
    ['Komparativ', 'المقارنة'],
    ['Superlativ', 'الأفضلية'],
];

export function conjugationRows(type: string, headword: string, forms: string): FormRow[] {
    const list = (forms || '').split(',').map(f => f.trim()).filter(Boolean);
    if (!list.length) return [];
    const t = (type || '').toLowerCase();
    const labels = t.includes('verb') ? VERB_LABELS
        : t.includes('substantiv') ? NOUN_LABELS
        : t.includes('adjektiv') ? ADJ_LABELS : [];
    return list.map((form, i) => {
        // صيغة مركبة لا تطابق النمط (مثل presidentkandidat) تُسمّى بصدق
        const compound = headword && form.toLowerCase() !== headword.toLowerCase()
            && form.toLowerCase().endsWith(headword.toLowerCase()) && form.length > headword.length + 2;
        if (compound) return { labelSv: 'Sammansättning', labelAr: 'كلمة مركبة', form };
        const lab = labels[i];
        return lab
            ? { labelSv: lab[0], labelAr: lab[1], form }
            : { labelSv: `Form ${i + 1}`, labelAr: `صيغة ${i + 1}`, form };
    });
}
