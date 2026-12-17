// تسميات ثنائية اللغة موحدة: كل نص ظاهر بالسويدية والعربية معاً.
export const LEVEL_LABELS: Record<string, string> = {
    beginner: 'Nybörjare · مبتدئ',
    intermediate: 'Medel · متوسط',
    advanced: 'Avancerad · متقدم',
};

export function levelLabel(level: string): string {
    return LEVEL_LABELS[level] || level;
}

export const BACK_LABEL = 'Tillbaka · رجوع';
