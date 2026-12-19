/** لغة البحث الصوتي من آخر بحث مكتوب: حروف عربية تعني العربية، وحروف لاتينية تعني السويدية. */
export type VoiceLang = 'sv-SE' | 'ar-SA';
export function detectVoiceLang(text: string): VoiceLang | null {
    if (/[\u0600-\u06FF]/.test(text)) return 'ar-SA';
    if (/[A-Za-zÅÄÖåäö]/.test(text)) return 'sv-SE';
    return null;
}
