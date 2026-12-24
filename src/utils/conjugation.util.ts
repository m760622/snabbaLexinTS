/**
 * جدول تصريف من الصيغ الموجودة في بيانات Lexin فقط، بلا اختراع صيغ.
 * التسمية من شكل الصيغة نفسها لا من ترتيبها: صيغ Lexin للفعل تأتي
 * مضارعاً ثم اسم فاعل أحياناً ثم ماضياً واسم مفعول ومصدراً،
 * فالترتيب وحده كان يسمّي betvingar مصدراً خطأ والمصدر betvinga.
 */
export interface FormRow { labelSv: string; labelAr: string; form: string; }

function verbLabel(form: string): [string, string] | null {
    const f = form.toLowerCase();
    if (/(are|erska)$/.test(f)) return ['Substantiv (person)', 'اسم فاعل'];
    if (/(ade|dde|tte|de|te)$/.test(f) && !/(ande|ende)$/.test(f)) return ['Preteritum', 'الماضي'];
    if (/(at|et|tt)$/.test(f)) return ['Supinum', 'اسم المفعول'];
    if (/(ar|er)$/.test(f)) return ['Presens', 'المضارع'];
    if (/a$/.test(f)) return ['Infinitiv / Imperativ', 'المصدر / الأمر'];
    if (/r$/.test(f)) return ['Presens', 'المضارع'];
    return null;
}
function nounLabel(form: string, i: number): [string, string] | null {
    const f = form.toLowerCase();
    if (/(arna|erna|orna)$/.test(f)) return ['Plural bestämd', 'جمع معرفة'];
    if (/(en|et|n|t)$/.test(f) && i > 0) return ['Singular bestämd', 'مفرد معرفة'];
    if (/(ar|er|or)$/.test(f) && i > 0) return ['Plural obestämd', 'جمع نكرة'];
    if (i === 0) return ['Singular obestämd', 'مفرد نكرة'];
    return null;
}
const ADJ_LABELS: Array<[string, string]> = [
    ['Grundform', 'الصيغة الأساسية'], ['Neutrum', 'المحايد'],
    ['Plural / bestämd', 'الجمع / المعرفة'], ['Komparativ', 'المقارنة'], ['Superlativ', 'الأفضلية'],
];

export function conjugationRows(type: string, headword: string, forms: string): FormRow[] {
    const list = (forms || '').split(',').map(f => f.trim()).filter(Boolean);
    if (!list.length) return [];
    const t = (type || '').toLowerCase();
    const stem = (headword || '').toLowerCase().split(/\s+/).pop() || '';
    const related = list.filter(f => { const x=f.toLowerCase().replace(/\.$/,''); return !stem || x.startsWith(stem.slice(0, Math.min(6, stem.length))) || x.endsWith(stem) || stem.startsWith(x.slice(0, Math.min(6, x.length))); });
    if (!related.length) return [];
    return related.map((form, i) => {
        const compound = headword && form.toLowerCase() !== headword.toLowerCase()
            && form.toLowerCase().endsWith(headword.toLowerCase()) && form.length > headword.length + 2;
        if (compound) return { labelSv: 'Sammansättning', labelAr: 'كلمة مركبة', form };
        const lab = t.includes('verb') ? verbLabel(form)
            : t.includes('substantiv') ? nounLabel(form, i)
            : t.includes('adjektiv') ? ADJ_LABELS[i] : null;
        return lab
            ? { labelSv: lab[0], labelAr: lab[1], form }
            : { labelSv: `Form ${i + 1}`, labelAr: `صيغة ${i + 1}`, form };
    });
}
