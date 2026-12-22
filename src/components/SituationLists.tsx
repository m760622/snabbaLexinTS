import React, { useMemo, useState } from 'react';

/** قوائم مواقف جاهزة من كلمات القاموس نفسه؛ الضغط يبحث عن الكلمة. */
export const SITUATIONS: Array<{ id: string; sv: string; ar: string; icon: string; words: string[] }> = [
    { id: 'doctor', sv: 'Hos läkaren', ar: 'عند الطبيب', icon: '🩺',
      words: ['läkare', 'sjuk', 'smärta', 'feber', 'medicin', 'apotek', 'vårdcentral', 'sjukhus', 'blod', 'hosta', 'allergi', 'recept'] },
    { id: 'school', sv: 'I skolan', ar: 'في المدرسة', icon: '🏫',
      words: ['skola', 'lärare', 'elev', 'klass', 'läxa', 'prov', 'bok', 'penna', 'rast', 'schema', 'betyg', 'förskola'] },
    { id: 'work', sv: 'På jobbet', ar: 'في العمل', icon: '💼',
      words: ['arbete', 'chef', 'kollega', 'lön', 'möte', 'semester', 'sjukskriven', 'anställd', 'arbetsplats', 'fackförbund', 'avtal', 'rast'] },
    { id: 'municipality', sv: 'Hos kommunen', ar: 'في البلدية', icon: '🏛️',
      words: ['kommun', 'ansökan', 'beslut', 'handläggare', 'socialtjänst', 'bostad', 'förskola', 'äldreomsorg', 'tillstånd', 'blankett', 'medborgare', 'service'] },
    { id: 'travel', sv: 'På resa', ar: 'في السفر', icon: '✈️',
      words: ['resa', 'tåg', 'buss', 'flygplats', 'flyg', 'biljett', 'station', 'karta', 'pass', 'väska', 'hotell', 'turist'] },
    { id: 'housing', sv: 'Boende', ar: 'السكن', icon: '🏠',
      words: ['bostad', 'lägenhet', 'hyra', 'kontrakt', 'rum', 'kök', 'badrum', 'nyckel', 'granne', 'hyresvärd', 'flytta', 'el'] },
    { id: 'emergency', sv: 'Nödsituation', ar: 'الطوارئ', icon: '🚨',
      words: ['hjälp', 'polis', 'ambulans', 'olycka', 'fara', 'akut', 'brand', 'larm', 'räddning', 'skada', 'nödsituation', 'försvunnen'] },
    { id: 'bank-post', sv: 'Bank och post', ar: 'عند البنك والبريد', icon: '🏦',
      words: ['bank', 'konto', 'kort', 'pengar', 'lån', 'faktura', 'brev', 'paket', 'post', 'frimärke', 'adress', 'kuvert'] },
    { id: 'dentist-pharmacy', sv: 'Tandläkare och apotek', ar: 'عند طبيب الأسنان والصيدلية', icon: '🦷',
      words: ['tandläkare', 'tand', 'tandvärk', 'tandborste', 'tandkräm', 'apotek', 'medicin', 'recept', 'tablett', 'salva', 'plåster', 'vitamin'] },
    { id: 'barber-tailor', sv: 'Frisör och skräddare', ar: 'عند الحلاق والخياط', icon: '✂️',
      words: ['frisör', 'hår', 'frisyr', 'sax', 'kam', 'skägg', 'spegel', 'skräddare', 'nål', 'tråd', 'tyg', 'storlek'] },
    { id: 'restaurant-cafe', sv: 'Restaurang och café', ar: 'في المطعم والمقهى', icon: '🍽️',
      words: ['restaurang', 'meny', 'bord', 'servitör', 'mat', 'frukost', 'lunch', 'middag', 'kaffe', 'te', 'café', 'nota'] },
    { id: 'market-shop', sv: 'Marknad och butik', ar: 'في السوق والمتجر', icon: '🛒',
      words: ['marknad', 'butik', 'affär', 'kund', 'pris', 'rabatt', 'rea', 'kassa', 'kvitto', 'påse', 'grönsak', 'frukt'] },
    { id: 'mechanic-car', sv: 'Mekaniker och bil', ar: 'عند الميكانيكي والسيارة', icon: '🔧',
      words: ['bil', 'verkstad', 'mekaniker', 'däck', 'motor', 'broms', 'olja', 'bensin', 'hjul', 'batteri', 'reparation', 'besiktning'] },
    { id: 'clothes-colors', sv: 'Kläder och färger', ar: 'الملابس والألوان', icon: '👕',
      words: ['kläder', 'tröja', 'klänning', 'jacka', 'strumpor', 'mössa', 'halsduk', 'färg', 'röd', 'blå', 'grön', 'gul'] },
    { id: 'garden-nature', sv: 'Trädgård och natur', ar: 'في الحديقة والطبيعة', icon: '🌿',
      words: ['trädgård', 'blomma', 'träd', 'gräs', 'natur', 'skog', 'sjö', 'berg', 'sol', 'regn', 'fågel', 'växt'] },
    { id: 'weather-seasons', sv: 'Väder och årstider', ar: 'الطقس والفصول', icon: '⛅',
      words: ['väder', 'regn', 'snö', 'vind', 'moln', 'sol', 'vår', 'sommar', 'höst', 'vinter', 'temperatur', 'åska'] },
    { id: 'airport-train', sv: 'Flygplats och tåg', ar: 'في المطار والقطار', icon: '🚆',
      words: ['flygplats', 'flygplan', 'tåg', 'station', 'perrong', 'biljett', 'pass', 'bagage', 'avgång', 'ankomst', 'spår', 'gate'] },
    { id: 'home-family', sv: 'Hem och familj', ar: 'في البيت والعائلة', icon: '🏡',
      words: ['hem', 'familj', 'mamma', 'pappa', 'barn', 'bror', 'syster', 'son', 'dotter', 'förälder', 'make', 'maka'] },
    { id: 'time-numbers', sv: 'Tid, datum och nummer', ar: 'الوقت والتاريخ والأرقام', icon: '🕐',
      words: ['tid', 'dag', 'vecka', 'månad', 'år', 'timme', 'minut', 'sekund', 'datum', 'klocka', 'idag', 'nummer'] },
    { id: 'body-health', sv: 'Kropp och hälsa', ar: 'الجسم والصحة', icon: '🫀',
      words: ['kropp', 'huvud', 'hjärta', 'hand', 'fot', 'öga', 'öra', 'mun', 'tand', 'blod', 'hälsa', 'sjuk'] },
    { id: 'food-drink', sv: 'Mat och dryck', ar: 'الأكل والشرب', icon: '🥗',
      words: ['mat', 'dryck', 'vatten', 'bröd', 'mjölk', 'kött', 'fisk', 'ägg', 'frukt', 'grönsak', 'kaffe', 'soppa'] },
    { id: 'winter-clothes-body', sv: 'Kläder och kropp på vintern', ar: 'الملابس والجسم في الشتاء', icon: '🧣',
      words: ['vinter', 'snö', 'jacka', 'mössa', 'halsduk', 'vante', 'handske', 'stövel', 'ylle', 'filt', 'frusen', 'is'] },
    { id: 'daily-transport', sv: 'Vardagstransport', ar: 'المواصلات اليومية', icon: '🚌',
      words: ['buss', 'tåg', 'spårvagn', 'tunnelbana', 'cykel', 'bil', 'taxi', 'hållplats', 'biljett', 'färja', 'försening', 'chaufför'] },
    { id: 'garden-play-children', sv: 'I parken och leka med barnen', ar: 'في الحديقة واللعب مع الأطفال', icon: '🛝',
      words: ['lekplats', 'gunga', 'rutschkana', 'sandlåda', 'boll', 'leksak', 'park', 'picknick', 'skugga', 'gräsmatta', 'filt', 'barn'] },
    { id: 'barber-care', sv: 'Hos frisören och vård', ar: 'عند الحلاق والعناية', icon: '💈',
      words: ['frisör', 'rakning', 'skägg', 'nagel', 'hud', 'tvål', 'schampo', 'handduk', 'spegel', 'kam', 'parfym', 'kräm'] },
    { id: 'office-meetings', sv: 'På kontoret och möten', ar: 'في المكتب والاجتماعات', icon: '🗂️',
      words: ['kontor', 'presentation', 'projekt', 'rapport', 'e-post', 'dator', 'kalender', 'deadline', 'dokument', 'skärm', 'tangentbord', 'paus'] },
    { id: 'sport-fitness', sv: 'Sport och träning', ar: 'الرياضة واللياقة', icon: '🏃',
      words: ['sport', 'träning', 'löpning', 'simning', 'fotboll', 'styrka', 'kondition', 'yoga', 'muskel', 'puls', 'andning', 'tävling'] },
    { id: 'vet-animals', sv: 'Hos veterinären och djur', ar: 'عند الطبيب البيطري والحيوانات', icon: '🐾',
      words: ['veterinär', 'djur', 'hund', 'katt', 'häst', 'ko', 'fågel', 'kanin', 'vaccination', 'koppel', 'bur', 'tass'] },
    { id: 'public-park-trips', sv: 'I parken och på utflykt', ar: 'في الحديقة العامة والرحلات', icon: '🌳',
      words: ['park', 'bänk', 'stig', 'promenad', 'utflykt', 'tält', 'grill', 'solnedgång', 'utsikt', 'skog', 'sjö', 'cykel'] },
    { id: 'library-study', sv: 'På biblioteket och studier', ar: 'في المكتبة والدراسة', icon: '📖',
      words: ['bibliotek', 'bokhylla', 'lånekort', 'utlåning', 'tidning', 'tidskrift', 'författare', 'roman', 'novell', 'dikt', 'litteratur', 'ordbok'] },
    { id: 'university-exams', sv: 'På universitetet och tentor', ar: 'في الجامعة والامتحانات', icon: '🎓',
      words: ['universitet', 'student', 'professor', 'föreläsning', 'seminarium', 'tentamen', 'examen', 'kurs', 'forskning', 'uppsats', 'handledare', 'stipendium'] },
    { id: 'bank-tax', sv: 'På banken och skatter', ar: 'عند المصرف والضرائب', icon: '🧾',
      words: ['skatt', 'skatteverket', 'deklaration', 'inkomst', 'moms', 'avdrag', 'bidrag', 'pension', 'försäkring', 'ränta', 'konto', 'lån'] },
    { id: 'court-rights', sv: 'I domstolen och rättigheter', ar: 'في المحكمة والحقوق', icon: '⚖️',
      words: ['domstol', 'advokat', 'domare', 'vittne', 'brott', 'straff', 'lag', 'rättighet', 'avtal', 'klagan', 'fängelse', 'åklagare'] },
];

/** نص مشاركة قائمة موقف (3.3.2): عنوان وكلماتها بترجماتها من القاموس نفسه. */
/** سطور بطاقة صورة قائمة موقف كاملة (3.3.5). */
/** تصنيف قائمة موقف برقاقته (3.3.9): أول تصنيف غير «الكل» تنتمي إليه. */
export const situationCategoryOf = (id: string): string =>
    SITUATION_CATEGORIES.find(c => c.key !== 'all' && c.ids.includes(id))?.ar || 'يومي';
export const situationCardLines = (sit: { id?: string; sv: string; ar: string; words: string[] }, tr: Map<string, string>): string[] =>
    [`${sit.sv} · ${sit.ar}`, `التصنيف: ${situationCategoryOf(sit.id || '')}`, ...sit.words.map(w => `${w} · ${tr.get(w) || ''}`), 'SnabbaLexin · قاموس سويدي عربي'];

/** رسم قائمة موقف كاملة بطاقة صورة PNG على الجهاز نفسه، بلا بنفسجي. */
export async function buildSituationCardImage(sit: { id?: string; sv: string; ar: string; icon: string; words: string[] }, tr: Map<string, string>): Promise<Blob | null> {
    const canvas = document.createElement('canvas');
    canvas.width = 1080; canvas.height = 1350;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const grad = ctx.createLinearGradient(0, 0, 1080, 1350);
    grad.addColorStop(0, '#0b6b4f'); grad.addColorStop(1, '#0d9488');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, 1080, 1350);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.roundRect(60, 110, 960, 1130, 48); ctx.fill();
    ctx.textAlign = 'center'; ctx.fillStyle = '#0b6b4f'; ctx.font = '800 64px system-ui, sans-serif';
    ctx.fillText(`${sit.icon} ${sit.sv}`, 540, 225, 880);
    ctx.direction = 'rtl'; ctx.fillStyle = '#134e4a'; ctx.font = '700 56px system-ui, sans-serif';
    ctx.fillText(sit.ar, 540, 305, 880);
    ctx.direction = 'rtl'; ctx.textAlign = 'center'; ctx.fillStyle = '#d7f0e8';
    ctx.beginPath(); ctx.roundRect(390, 322, 300, 46, 23); ctx.fill();
    ctx.fillStyle = '#084c3f'; ctx.font = '800 34px system-ui, sans-serif';
    ctx.fillText(`التصنيف: ${situationCategoryOf(sit.id || '')}`, 540, 356, 280);
    ctx.direction = 'ltr';
    sit.words.forEach((w, i) => {
        const y = 425 + i * 64;
        ctx.textAlign = 'left'; ctx.fillStyle = '#0b6b4f'; ctx.font = '800 44px system-ui, sans-serif';
        ctx.fillText(w, 130, y, 420);
        ctx.textAlign = 'right'; ctx.direction = 'rtl'; ctx.fillStyle = '#334155'; ctx.font = '600 42px system-ui, sans-serif';
        ctx.fillText(tr.get(w) || '', 950, y, 420);
        ctx.direction = 'ltr';
    });
    ctx.textAlign = 'center'; ctx.fillStyle = '#ffffff'; ctx.font = '800 42px system-ui, sans-serif';
    ctx.fillText('SnabbaLexin · قاموس سويدي عربي', 540, 1305, 940);
    return new Promise(resolve => canvas.toBlob(b => resolve(b), 'image/png'));
}

export const buildSituationShareText = (sit: { sv: string; ar: string; words: string[] }, tr: Map<string, string>): string =>
    [`${sit.sv} · ${sit.ar}`, ...sit.words.map(w => `${w} · ${tr.get(w) || ''}`), 'SnabbaLexin'].join('\n');

export const SITUATION_CATEGORIES: Array<{ key: string; ar: string; ids: string[] }> = [
    { key: 'all', ar: 'الكل', ids: SITUATIONS.map(s => s.id) },
    { key: 'health', ar: 'صحة', ids: ['doctor', 'dentist-pharmacy', 'body-health', 'sport-fitness', 'vet-animals'] },
    { key: 'work', ar: 'عمل ودراسة', ids: ['school', 'work', 'municipality', 'office-meetings', 'bank-post', 'library-study', 'university-exams', 'bank-tax', 'court-rights'] },
    { key: 'daily', ar: 'يومي', ids: ['housing', 'barber-tailor', 'restaurant-cafe', 'market-shop', 'mechanic-car', 'clothes-colors', 'garden-nature', 'weather-seasons', 'home-family', 'time-numbers', 'food-drink', 'winter-clothes-body', 'daily-transport', 'garden-play-children', 'barber-care', 'public-park-trips'] },
    { key: 'travel', ar: 'سفر', ids: ['travel', 'airport-train', 'emergency'] },
];
export const SituationLists: React.FC<{ onSearch: (w: string) => void; onOpenIslamic?: () => void }> = ({ onSearch, onOpenIslamic }) => {
    const [open, setOpen] = useState<string | null>(null);
    const [cat, setCat] = useState('all');
    const visible = SITUATIONS.filter(s => (SITUATION_CATEGORIES.find(c => c.key === cat)?.ids || []).includes(s.id));
    const [shared, setShared] = useState('');
    // مشاركة القائمة كنص بضغطة (3.3.2): مشاركة النظام إن وُجدت وإلا نسخ للحافظة
    const shareList = async (sit: typeof SITUATIONS[number]) => {
        const text = buildSituationShareText(sit, translations);
        try {
            if ((navigator as any).share) { await (navigator as any).share({ title: `${sit.sv} · ${sit.ar}`, text }); }
            else { await navigator.clipboard.writeText(text); }
            setShared(sit.id); setTimeout(() => setShared(''), 2500);
        } catch { /* ألغى المستخدم المشاركة */ }
    };
    // مشاركة القائمة كاملة بصورة بطاقة بجانب النص (3.3.5)
    const shareListImage = async (sit: typeof SITUATIONS[number]) => {
        const blob = await buildSituationCardImage(sit, translations);
        if (!blob) return;
        const file = new File([blob], `snabbalexin-${sit.id}.png`, { type: 'image/png' });
        const text = situationCardLines(sit, translations).join('\n');
        try {
            if ((navigator as any).canShare && (navigator as any).canShare({ files: [file] })) {
                await (navigator as any).share({ title: `${sit.sv} · ${sit.ar}`, text, files: [file] });
            } else {
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a'); a.href = url; a.download = file.name; a.click();
                setTimeout(() => URL.revokeObjectURL(url), 4000);
            }
            setShared(sit.id); setTimeout(() => setShared(''), 2500);
        } catch { /* ألغى المستخدم المشاركة */ }
    };
    const translations = useMemo(() => {
        const data: any[][] = (window as any).dictionaryData || [];
        const map = new Map<string, string>();
        for (const sit of SITUATIONS) {
            for (const w of sit.words) {
                const rows = data.filter(r => String(r[2] || '').trim().toLowerCase() === w);
                const noun = rows.find(r => String(r[1] || '').toLowerCase().includes('substantiv'));
                const row = noun || rows[0];
                // معنى مقصود من صفوف القاموس نفسها حين يسبقه معنى آخر (bank: بنك لا جُرُف)
                const preferred: Record<string, string> = { bank: 'بنك', medicin: 'دواء, علاج', salva: 'مرهم', middag: 'عَشاء', affär: 'دكان', pris: 'سعر', marknad: 'سوق تجاري', däck: 'إطار', broms: 'فرملة', batteri: 'بطارية', berg: 'جبل', sol: 'شَمس', färg: 'لون', vår: 'الربيع', pass: 'جواز سفر', avgång: 'انطلاق', spår: 'مَسار', dag: 'يوم', kräm: 'مرهم - كريم', park: 'مُنْتَزه', kam: 'مشط', student: 'طالب', kurs: 'دورة دراسية' };
                const prefRow = preferred[w] ? rows.find(r => String(r[3] || '').trim() === preferred[w]) : undefined;
                const chosen = prefRow || row;
                if (chosen) map.set(w, ({ vind: 'ريح', tid: 'وقت', hem: 'بيت، منزل' } as Record<string,string>)[w] || String(chosen[3] || '')); // vind: ريح لا علية، tid: وقت مختصر، hem: بيت
            }
        }
        return map;
    }, []);

    const card: React.CSSProperties = {
        background: 'var(--bg-glass)', border: '1px solid var(--glass-border)',
        borderRadius: '18px', padding: '16px 18px', margin: '0 0 14px',
        color: 'var(--text-main)', textAlign: 'left', width: '100%', boxSizing: 'border-box'
    };

    return (
        <div style={card} data-testid="situation-lists">
            <div dir="rtl" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                <div style={{ textAlign: 'right' }}>
                    <div style={{ fontSize: '1.35rem', fontWeight: 900 }}>قوائم مواقف</div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>كلمات جاهزة لكل موقف في يومك</div>
                </div>
                <span data-testid="situations-count" style={{ background: '#d7f0e8', color: '#0d7a6a', borderRadius: '14px', padding: '8px 14px', fontWeight: 900, whiteSpace: 'nowrap' }}>{visible.length} قائمة</span>
            </div>
            <button data-testid="situations-islamic-entry" onClick={onOpenIslamic} aria-label="العبارات الإسلامية · Islamiska uttryck"
                style={{ width: '100%', marginTop: '12px', minHeight: '52px', borderRadius: '16px', border: 'none', background: '#084c3f', color: '#fff', cursor: 'pointer', fontWeight: 900, fontSize: '1rem' }}>
                🕌 العبارات الإسلامية · أذكار ودعوات وتحيات
            </button>
            <div dir="rtl" data-testid="situation-categories" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                {SITUATION_CATEGORIES.map(c => (
                    <button key={c.key} data-testid={`situation-cat-${c.key}`} aria-pressed={cat === c.key} onClick={() => { setCat(c.key); setOpen(null); }}
                        style={{ minHeight: '42px', padding: '6px 16px', borderRadius: '999px', cursor: 'pointer', fontWeight: 800, border: '1px solid #0d7a6a', background: cat === c.key ? '#084c3f' : 'var(--bg-glass)', color: cat === c.key ? '#fff' : 'var(--text-main)' }}>
                        {c.ar} <span dir="ltr" style={{ opacity: 0.85 }}>{c.ids.length}</span>
                    </button>
                ))}
            </div>
            <div dir="rtl" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '12px' }}>
                {visible.map(sit => (
                    <button key={sit.id} className="situation-tile" data-testid={`situation-${sit.id}`}
                        aria-expanded={open === sit.id}
                        aria-label={`${sit.sv} · ${sit.ar}`}
                        onClick={() => setOpen(open === sit.id ? null : sit.id)}
                        style={{ background: open === sit.id ? 'rgba(13,148,136,0.15)' : 'var(--surface-secondary)', border: '1px solid var(--glass-border)', borderRadius: '14px', padding: '12px', minHeight: '64px', cursor: 'pointer', color: 'var(--text-main)', textAlign: 'left', boxSizing: 'border-box' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span className="situation-tile-icon" style={{ fontSize: '1.25rem', lineHeight: 1.2, background: 'var(--bg-glass)', borderRadius: '50%', width: '42px', height: '42px', flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{sit.icon}</span>
                            <span dir="rtl" className="situation-tile-ar" style={{ textAlign: 'right', fontWeight: 800 }}>{sit.ar}</span>
                        </div>
                        <div dir="rtl" style={{ textAlign: 'right', fontWeight: 600, opacity: 0.75, fontSize: '0.82rem', marginTop: '6px' }}>{sit.words.length} كلمة · <span dir="ltr">{sit.sv}</span></div>
                    </button>
                ))}
            </div>
            {SITUATIONS.filter(s => s.id === open).map(sit => (
                <div key={sit.id} data-testid={`situation-words-${sit.id}`} style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '12px' }}>
                    <button data-testid={`situation-share-${sit.id}`}
                        aria-label={`Dela listan som text · شارك القائمة كنص: ${sit.sv} · ${sit.ar}`}
                        onClick={() => shareList(sit)}
                        style={{ flexBasis: '100%', background: 'rgba(13,148,136,0.15)', border: '1px solid #0d9488', color: 'var(--text-main)', borderRadius: '999px', padding: '9px 14px', minHeight: '44px', cursor: 'pointer', fontWeight: 800 }}>
                        {shared === sit.id ? '✓ تمت المشاركة' : '↗ شارك القائمة كنص'}
                    </button>
                    <button data-testid={`situation-share-image-${sit.id}`}
                        aria-label={`Dela listan som bildkort · شارك القائمة بصورة بطاقة: ${sit.sv} · ${sit.ar}`}
                        onClick={() => shareListImage(sit)}
                        style={{ flexBasis: '100%', background: 'var(--bg-glass)', border: '1px solid #0d9488', color: 'var(--text-main)', borderRadius: '999px', padding: '9px 14px', minHeight: '44px', cursor: 'pointer', fontWeight: 800 }}>
                        🖼️ شارك القائمة بصورة بطاقة
                    </button>
                    {sit.words.map(w => (
                        <button key={w} data-testid="situation-word"
                            aria-label={`${w} · ${translations.get(w) || ''}`}
                            onClick={() => onSearch(w)}
                            style={{ background: 'var(--bg-glass)', border: '1px solid #0d9488', color: 'var(--text-main)', borderRadius: '999px', padding: '9px 14px', minHeight: '44px', cursor: 'pointer', fontWeight: 700 }}>
                            {w} <span dir="rtl" style={{ opacity: 0.8, fontWeight: 600 }}>· {translations.get(w) || ''}</span>
                        </button>
                    ))}
                </div>
            ))}
        </div>
    );
};
