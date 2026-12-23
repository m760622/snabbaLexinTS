export interface ChangeItem {
    type: 'feature' | 'improvement' | 'fix' | 'security' | 'performance' | 'bugfix' | 'test';
    sv: string;
    ar: string;
    detailSv?: string;
    detailAr?: string;
}

export interface VersionEntry {
    version: string;
    date: string;
    titleSv: string;
    titleAr: string;
    changes: ChangeItem[];
}

export const CHANGELOG_DATA: VersionEntry[] = [
    {
        version: 'v3.5.0',
        date: '23 Dec 2026',
        titleSv: 'Exaktmärke endast vid behov',
        titleAr: 'صف نتيجة أكثف وأنظف',
        changes: [
            { type: 'test', sv: 'Inget exaktmärke vid närmast:', ar: 'لا شارة عند الأقرب:', detailSv: 'Kvalitetsgrinden vaktar att exaktmärket saknas vid närmast-sortering så det aldrig visas utan anledning', detailAr: 'حُذفت شارة المطابقة ولسان مفضلتي وحروف الجذر من الصف وبقي التثبيت أولاً والنجمة الذهبية، ورقائق لغة الصوت انتقلت للإعدادات وسطر شرح النوع باقٍ' },
            { type: 'improvement', sv: 'Tätare resultatrad:', ar: 'صف نتيجة أكثف:', detailSv: 'Texten börjar från lässidan utan tomrum, typpricken sitter bredvid ordet och knapparna är mindre så fler träffar syns', detailAr: 'العربية من اليمين والسويدية من الشمال سطراً واحداً بتصغير خط تلقائي قبل القص، ونقطة النوع بجانب الكلمة بلا اسم وضغطة مطولة تشرحه، وأداة en/ett بجانب الاسم، والسماعة والمفضلة عموداً واحداً، ومكرر حالة الأحرف مدمج بشارة معانٍ' },
            { type: 'improvement', sv: 'En versionskälla:', ar: 'مصدر نسخة واحد:', detailSv: 'Grindens versionskontroll läser numret från en enda källa och kan inte släpa efter vid versionshöjning', detailAr: 'فحص نسخة البوابة يقرأ الرقم من مصدر واحد فلا يتخلف عند رفع النسخة' }
        ]
    },
    {
        version: 'v3.4.9',
        date: '23 Dec 2026',
        titleSv: 'Exaktmärke och vakt för långa översättningar',
        titleAr: 'شارة المطابقة الحرفية وحارس الترجمة الطويلة',
        changes: [
            { type: 'improvement', sv: 'Exaktmärke:', ar: 'شارة مطابقة حرفية:', detailSv: 'Den exakt pinnade träffen märks när sorteringen inte är närmast, så det syns varför den står först', detailAr: 'النتيجة المثبتة أولاً تحمل شارة «مطابقة حرفية» عند الترتيب غير الأقرب ليفهم سبب تصدرها' },
            { type: 'test', sv: 'Vakt för lång arabiska:', ar: 'حارس الترجمة العربية الطويلة:', detailSv: 'Kvalitetsgrinden mäter radbrytning och radhöjd för långa översättningar utan klippning eller överlapp i båda lägena', detailAr: 'بوابة الجودة تقيس التفاف الترجمة الطويلة وارتفاع الصف بلا قص ولا تداخل بالوضعين' }
        ]
    },
    {
        version: 'v3.4.8',
        date: '23 Dec 2026',
        titleSv: 'Hela svenska ordet och exakt träff först',
        titleAr: 'الكلمة السويدية كاملة والمطابقة الحرفية أولاً',
        changes: [
            { type: 'fix', sv: 'Resultat på två rader:', ar: 'صف النتيجة بسطرين:', detailSv: 'Det svenska ordet visas helt utan klippning, typmärket överlappar inte översättningen och favoritmärket klipps inte', detailAr: 'الكلمة السويدية كاملة بلا قص، وشارة النوع لا تتداخل مع الترجمة، وشارة مفضلتي غير مقصوصة' },
            { type: 'fix', sv: 'Exakt träff först:', ar: 'المطابقة الحرفية أولاً:', detailSv: 'Stark står först vid sökningen Stark oavsett sortering, och dagens ord är ett enda på startsidan', detailAr: 'Stark تتصدر بحث Stark مهما كان الترتيب، وكلمة اليوم واحدة في الرئيسية بلا تكرار متناقض' },
            { type: 'improvement', sv: 'Kompaktare kort:', ar: 'بطاقات أضغط:', detailSv: 'Islamkortet i träffarna och delaknapparna på startsidan tar mindre plats, typfärgerna i förklaringen matchar märkena och noll fel är neutralt', detailAr: 'بطاقة العبارة الإسلامية وأزرار مشاركة الرئيسية أصغر، وألوان شرح النوع تطابق الشارات، وصفر أخطاء بلون محايد' }
        ]
    },
    {
        version: 'v3.4.7',
        date: '23 Dec 2026',
        titleSv: 'Accentfärgen följer temat',
        titleAr: 'لون التمييز يتبع السمة',
        changes: [
            { type: 'improvement', sv: 'Accent följer temat:', ar: 'لون التمييز يتبع السمة:', detailSv: 'Standardaccenten är himmelsblå #156f9f i ljust läge och ljus himmelsblå #38b6e3 i mörkt läge, båda med kontrast över 4.5', detailAr: 'اللون الافتراضي سماوي نهاراً وسماوي ساطع ليلاً، وكلاهما بتباين فوق 4.5، واختيار لون آخر يبقى كما اخترته' },
            { type: 'test', sv: 'Vakt för butiksskärmbilder:', ar: 'حارس لقطات المتجر:', detailSv: 'Kvalitetsgrinden mäter storlek, kantklippning och kontrast på butikens tjugo skärmbilder före varje framtida inskick', detailAr: 'بوابة الجودة تقيس مقاس لقطات المتجر العشرين وقصّ حوافها وتباينها قبل أي إرسال قادم' }
        ]
    },
    {
        version: 'v3.4.6',
        date: '23 Dec 2026',
        titleSv: 'Skyvitt ljust tema',
        titleAr: 'سمة نهارية سماوية بيضاء',
        changes: [
            { type: 'improvement', sv: 'Skyvitt tema:', ar: 'سمة سماوية بيضاء:', detailSv: 'Ljust läge i #eef6fb, #1b7fb8, #0d4d73 och #f2b705, mörkt läge i #081c2c, #0e2c42, #38b6e3 och #f2b705, på alla skärmar', detailAr: 'الوضع النهاري بخلفية سماوية فاتحة وسماوي وغامق وذهبي، والليلي سماوي ليلي بخلفية عميقة وبطاقة سماوية وذهبي، في كل الشاشات' },
            { type: 'fix', sv: 'Skämtet helt och sökfälten på en rad:', ar: 'النكتة كاملة وحقول البحث بسطر واحد:', detailSv: 'Skämtkortet visar slutklämmen på svenska och arabiska, och sökfältsknappen bryter inte texten', detailAr: 'بطاقة النكتة تعرض خاتمتها بالسويدية والعربية، وزر حقول البحث لا يكسر اسمه' },
            { type: 'fix', sv: 'Detaljer utan dubbletter:', ar: 'تفاصيل بلا تكرار:', detailSv: 'en visas en gång med ordtypen, exemplet en gång, och grammatiken nämner ordets egna former', detailAr: 'en تظهر مرة واحدة مع نوع الكلمة، والمثال مرة واحدة، وتحليل القواعد يذكر صيغ الكلمة نفسها' }
        ]
    },
    {
        version: 'v3.4.5',
        date: '23 Dec 2026',
        titleSv: 'Ordtyp på en rad, vikta bokstäver och rotbokstäver',
        titleAr: 'نوع الكلمة بسطر واحد وطيّ الحروف وحروف الجذر',
        changes: [
            { type: 'improvement', sv: 'Ordtypsmärke på en rad:', ar: 'شارة نوع الكلمة سطراً واحداً:', detailSv: 'Resultatkortet visar ordtypen som ett märke på en enda rad utan brytning, mätt i kvalitetsgrinden', detailAr: 'بطاقة النتيجة تعرض نوع الكلمة شارة بسطر واحد بلا التفاف، بحارس قياس في بوابة الجودة كحارس التركيبات' },
            { type: 'feature', sv: 'Vikta svenska bokstäver hittar direkt:', ar: 'طيّ الحروف السويدية يجد مباشرة:', detailSv: 'forstar hittar Förstår och oversattning hittar Översättning direkt vid vikta å, ä och ö, utan extra Menade du-steg', detailAr: 'forstar تجد Förstår وoversattning تجد Översättning مباشرة عند طيّ å وä وö، بلا خطوة Menade du إضافية' },
            { type: 'feature', sv: 'Rotbokstäver vid översättningen:', ar: 'حروف الجذر بجانب الترجمة:', detailSv: 'Vid arabisk sökning står rotbokstäverna som ل-ه-م bredvid översättningen i resultatkortet', detailAr: 'في البحث العربي تظهر حروف الجذر مثل ل-ه-م بجانب الترجمة في بطاقة النتيجة' }
        ]
    },
    {
        version: 'v3.4.4',
        date: '23 Dec 2026',
        titleSv: 'Längre sammansättningar och numrerat situationskort',
        titleAr: 'مركّبات أطول وبطاقة مواقف مرقّمة',
        changes: [
            { type: 'feature', sv: 'Sammansättningar upp till fem delar:', ar: 'تفكيك مركّبات حتى خمسة أجزاء:', detailSv: 'Långa sammansatta ord som arbetsrumsdörrhandtag delas i sina verkliga delar arbete, rum, dörr och handtag, utan påhittad betydelse för helheten', detailAr: 'الكلمات المركبة الطويلة مثل arbetsrumsdörrhandtag تتفكك لأجزائها الموجودة فعلاً arbete وrum وdörr وhandtag، بلا اختراع معنى للكل' },
            { type: 'improvement', sv: 'Numrerat situationskort:', ar: 'بطاقة قائمة مواقف مرقّمة:', detailSv: 'Situationslistans bildkort numrerar orden i listans nya ordning så delningen behåller ordningen', detailAr: 'بطاقة صورة قائمة المواقف ترقّم الكلمات بترتيب القائمة الجديد فيبقى الترتيب واضحاً عند المشاركة' }
        ]
    },
    {
        version: 'v3.4.3',
        date: '23 Dec 2026',
        titleSv: 'Situationsord först och fri sökruta',
        titleAr: 'كلمات المواقف أولاً وحقل بحث بلا تداخل',
        changes: [
            { type: 'fix', sv: 'Situationslistans ord först:', ar: 'كلمات قائمة المواقف أولاً:', detailSv: 'Vid sökningen عند الطبيب står läkare och listans övriga ord före delträffar som Hos', detailAr: 'في بحث عند الطبيب يتصدر läkare وكلمات قائمة المواقف بترتيبها فوق مطابقة جزئية مثل Hos' },
            { type: 'fix', sv: 'Resultatkort på en rad:', ar: 'بطاقة النتيجة سطر واحد:', detailSv: 'Svenskt ord och arabisk översättning bredvid varandra med typprick, högtalare och stjärna, så fler träffar syns', detailAr: 'الكلمة السويدية وترجمتها العربية بجانبها ونقطة نوع الكلمة وزرا سماعة ونجمة في سطر واحد، فتظهر نتائج أكثر بلا فراغ والترتيب والمشاركة صف واحد متساوٍ' },
            { type: 'fix', sv: 'Träffantalet skymmer inte söktexten:', ar: 'عدّاد النتائج لا يحجب نص البحث:', detailSv: 'Sökrutan reserverar plats för träffantalet så kort text som Led syns helt', detailAr: 'حقل البحث يحجز موضعاً لعدّاد النتائج فلا يتداخل مع نص قصير مثل Led' }
        ]
    },
    {
        version: 'v3.4.2',
        date: '22 Dec 2026',
        titleSv: 'Tolv sökfält och lugnare startsida',
        titleAr: 'اثنا عشر حقل بحث ورئيسية أهدأ',
        changes: [
            { type: 'feature', sv: 'Tolv sökfält:', ar: 'اثنا عشر حقل بحث:', detailSv: 'Svensk definition, böjningar för sig, synonymer och motsatser, sammansatta ord och situationslistor tillkom; varje fält hittar sina träffar ensamt och stängs av för sig, räknaren visar 12/12', detailAr: 'أُضيف التعريف السويدي والصيغ والتصريف مستقلاً والمرادفات والأضداد والكلمات المركبة المفككة وقوائم المواقف؛ كل حقل يجد نتائجه وحده وإطفاؤه يخفيها، والعدّاد 12/12 والمفاتيح صغيرة والصفوف مضغوطة وزر الكل وحده' },
            { type: 'improvement', sv: 'Snabbvalen räknar på tolv:', ar: 'التركيبات تعدّ على اثني عشر:', detailSv: 'Bara ordbok 10/12, bara uttryck 3/12 och dialekt och islamiskt 2/12, alla på en rad', detailAr: 'قاموس فقط 10/12 وعبارات فقط 3/12 وعامية وإسلامية فقط 2/12، بسطر واحد متساوية، والنص الإرشادي كامل ابحث بالعربية أو السويدية' },
            { type: 'fix', sv: 'Skämtkortet på två rader:', ar: 'بطاقة النكتة بسطرين:', detailSv: 'Svenska och arabiska på var sin rad utan klipp eller blandad riktning, med SKÄMT-märke', detailAr: 'السويدية والعربية كل واحدة بسطرها كاملة بلا قص ولا اختلاط اتجاه، مع شارة SKÄMT' },
            { type: 'fix', sv: 'Dagens ord på arabiska:', ar: 'كلمة اليوم نوعها عربي:', detailSv: 'Ordtypen visas som arabisk etikett bredvid översättningen, och delaknapparna står i lika par', detailAr: 'نوع كلمة اليوم رقاقة عربية بجانب الترجمة مثل صفة بدل Adjektiv وحيداً يساراً، وأزرار المشاركة صفوف متساوية بلا فراغ مهدور' },
            { type: 'fix', sv: 'Ordboken först i träffarna:', ar: 'القاموس أولاً في النتائج:', detailSv: 'Vid sökningen Led står ordboksorden först, dialekt- och islamkort kompakta på två rader efter dem, och sortering och delning i en rad', detailAr: 'في بحث Led كلمات القاموس أولاً وبطاقتا العامية والإسلامية مضغوطتان بسطرين بعدها، وزرا الترتيب والمشاركة صف واحد بلا فراغ وشرح ألوان نوع الكلمة مضغوط' }
        ]
    },
    {
        version: 'v3.4.1',
        date: '21 Dec 2026',
        titleSv: 'Bank, skatt, domstol och rättigheter',
        titleAr: 'المصرف والضرائب والمحكمة والحقوق',
        changes: [
            { type: 'feature', sv: 'Bank, skatter, domstol och rättigheter:', ar: 'المصرف والضرائب والمحكمة والحقوق:', detailSv: 'Två nya situationslistor, nu trettiotre, kategoriserade under arbete och studier', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم ثلاثاً وثلاثين، مصنّفتين في عمل ودراسة وعدّادات الرقائق تعكس النتيجة' },
            { type: 'improvement', sv: 'Dubbletter granskade:', ar: 'حسم مكرر فحص الكلمات:', detailSv: '609 rader med samma svenska och arabiska granskades; bara 3 exakt likadana togs bort, resten är olika betydelser och behölls', detailAr: 'فُحصت 609 صفوف بنفس السويدية والعربية؛ حُذفت 3 مطابقة حرفياً فقط وبقيت البقية لأنها معانٍ مختلفة، وhapp وvitögat بقيت ترجمتهما في تعبيرهما لأن المصدر لا يثبت ترجمة قصيرة لهما وحدهما' },
            { type: 'improvement', sv: 'Favoritantal vid sortering:', ar: 'شارة عدّاد المفضلة عند الترتيب:', detailSv: 'Sortera favoriter först så visar sorteringsknappen hur många favoriter som finns i resultaten', detailAr: 'عند ترتيب المفضلة أولاً يعرض زر الترتيب شارة بعدد المفضلة في النتائج الحالية' },
            { type: 'fix', sv: 'Maskulin dual och brutna plural hittas:', ar: 'المثنى المذكر وجمع التكسير يجدان الأصل:', detailSv: 'Mualiman, atfal, madaris, tullab och kutub hittar stammen, utan att ord som awqat bryts', detailAr: 'معلمان وأطفال ومدارس وطلاب وكتب تجد أصلها، بدرجة تحت المطابقة الكاملة ودون كسر كلمات تنتهي أصلاً بهذه الحروف' },
            { type: 'feature', sv: 'Sorterade resultat som bildkort:', ar: 'بطاقة صورة لنتائج مرتبة:', detailSv: 'Dela de sju första sorterade sökresultaten som ett bildkort med ett tryck', detailAr: 'شارك أول سبع نتائج مرتبة بترتيبها الحالي بصورة بطاقة واحدة بضغطة' },
            { type: 'improvement', sv: 'Versionen i sidhuvudet:', ar: 'رقم النسخة في الترويسة:', detailSv: 'Appens versionsnummer visas alltid bredvid namnet Snabba Lexin', detailAr: 'رقم نسخة التطبيق يظهر دائماً بجانب اسم Snabba Lexin في الترويسة بلا قص' },
            { type: 'feature', sv: 'Sammansatta ord delas upp:', ar: 'تفكيك الكلمات المركبة:', detailSv: 'Ett sammansatt ord som saknas helt, som Bolagsengagemang, delas i delar som finns i ordboken med varje dels översättning', detailAr: 'الكلمة المركبة الغائبة كاملة مثل Bolagsengagemang تُفكك لأجزاء موجودة في القاموس بترجمة كل جزء وبشارة كلمة مركبة، جزأين أو ثلاثة، دون اختراع معنى للكل' },
            { type: 'improvement', sv: 'Kontrast i sortering och historik:', ar: 'تباين زر الترتيب ولوحته وبطاقة الحافظة:', detailSv: 'Kontrasten mäts i kvalitetsgrinden i ljust och mörkt läge och är över gränsen', detailAr: 'التباين يُقاس في بوابة الجودة بالوضعين لزر الترتيب ولوحته وبطاقة حافظة البحث وكلها فوق الحد' }
        ]
    },
    {
        version: 'v3.4.0',
        date: '21 Dec 2026',
        titleSv: 'Bibliotek och universitet, sortering och sökhistorik',
        titleAr: 'المكتبة والجامعة وترتيب النتائج وحافظة البحث',
        changes: [
            { type: 'feature', sv: 'Bibliotek, studier, universitet och tentor:', ar: 'المكتبة والدراسة والجامعة والامتحانات:', detailSv: 'Två nya situationslistor, nu trettioen, kategoriserade under arbete och studier', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم إحدى وثلاثين، مصنّفتين في عمل ودراسة وعدّادات الرقائق تعكس النتيجة' },
            { type: 'fix', sv: 'Feminin dual och plural hittas:', ar: 'المثنى والجمع المؤنث يجدان الأصل:', detailSv: 'Mualimatan och mualimat hittar mualima, utan att ord som awqat bryts', detailAr: 'معلمتان ومعلمات تجدان معلمة، بدرجة تحت المطابقة الكاملة ودون كسر كلمات تنتهي أصلاً بات أو تان' },
            { type: 'feature', sv: 'Kategoriserat veckofavoritkort:', ar: 'بطاقة مفضلة الأسبوع مصنّفة:', detailSv: 'Veckans favoriter som bildkort bär nu sin kategori med ordtyper', detailAr: 'بطاقة صورة مفضلة الأسبوع تحمل تصنيفها بأنواع كلماتها في الصورة ونص المشاركة' },
            { type: 'improvement', sv: 'Snabbval dialekt och islamiskt:', ar: 'تركيبة عامية وإسلامية فقط:', detailSv: 'Ett tredje snabbval för sökfälten bredvid bara ordbok och bara uttryck, valet sparas', detailAr: 'تركيبة حقول ثالثة بجانب قاموس فقط وعبارات فقط، تعدّل المفاتيح والعدّاد وتقيّد البحث فعلاً وتُحفظ' },
            { type: 'improvement', sv: 'Påminnelsen öppnar sitt uttryck:', ar: 'تذكير العبارة يفتح بطاقتها:', detailSv: 'Tryck på påminnelsen om ett islamiskt favorituttryck så öppnas just det uttryckets kort', detailAr: 'ضغط تذكير عبارة المفضلة يفتح بطاقة العبارة نفسها مميزة في شاشة العبارات لا الشاشة العامة' },
            { type: 'feature', sv: 'Sortera sökresultat:', ar: 'ترتيب نتائج البحث:', detailSv: 'Sortera efter närmast, svenska, arabiska, ordtyp, favoriter först eller kortast; valet sparas och dubbletter slås ihop med antal betydelser', detailAr: 'رتّب بالأقرب أو السويدية أو العربية أو نوع الكلمة أو المفضلة أولاً أو الأقصر أولاً، يُحفظ اختيارك ويُطبق فوراً، والمكرر مدمج في صف واحد بشارة عدد معانيه وشارة المفضلة كاملة بلا قص' },
            { type: 'improvement', sv: 'Kompakt sökhistorik:', ar: 'حافظة بحث مضغوطة:', detailSv: 'Senaste sökningar i korta rader med översättning och radera bredvid ordet, utan klocka och utan dubbletter', detailAr: 'آخر عمليات البحث صفوف قصيرة بترجمة كل كلمة وحذف قريب منها، بلا أيقونة ساعة مكررة وبلا تكرار باختلاف حالة الأحرف' },
            { type: 'improvement', sv: 'Kontrast i snabbval och favoritkort:', ar: 'تباين أزرار التركيبات وبطاقة المفضلة الإسلامية:', detailSv: 'Kontrasten mäts i kvalitetsgrinden i ljust och mörkt läge och är över gränsen', detailAr: 'التباين يُقاس في بوابة الجودة بالوضعين لأزرار تركيبات الحقول وبطاقة المفضلة الإسلامية في مفضلتي وكلها فوق الحد' }
        ]
    },
    {
        version: 'v3.3.9',
        date: '21 Dec 2026',
        titleSv: 'Veterinär och park, islamiska favoriter, plural på arabiska',
        titleAr: 'البيطري والحديقة ومفضلة العبارات وبحث الجمع والملكية',
        changes: [
            { type: 'feature', sv: 'Veterinär, djur, park och utflykt:', ar: 'الطبيب البيطري والحيوانات والحديقة العامة والرحلات:', detailSv: 'Två nya situationslistor, nu tjugonio, kategoriserade under hälsa och vardag', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم تسعاً وعشرين، مصنّفتين في صحة ويومي وعدّادات الرقائق تعكس النتيجة' },
            { type: 'feature', sv: 'Islamiska favoriter i Mina favoriter:', ar: 'مفضلة العبارات الإسلامية في مفضلتي:', detailSv: 'Stjärnmärkta islamiska uttryck visas i favoritfliken med sitt märke och tas bort på plats', detailAr: 'العبارات الإسلامية المنجّمة تظهر في تبويب مفضلتي مع كلمات القاموس بشارتها، وحذفها من هناك يحدّث في مكانها بلا إعادة تحميل' },
            { type: 'improvement', sv: 'Snabbval för sökfält:', ar: 'تركيبات حقول بحث جاهزة:', detailSv: 'Bara ordbok eller bara uttryck med ett tryck i sökfältspanelen, valet sparas', detailAr: 'قاموس فقط أو عبارات فقط بضغطة في لوحة حقول البحث، تعدّل المفاتيح والعدّاد وتقيّد البحث فعلاً وتُحفظ' },
            { type: 'feature', sv: 'Kategoriserat situationskort:', ar: 'بطاقة قائمة موقف مصنّفة:', detailSv: 'Situationslistans bildkort bär nu sin kategorietikett', detailAr: 'بطاقة صورة قائمة المواقف كاملة تحمل رقاقة تصنيفها في الصورة ونص المشاركة' },
            { type: 'feature', sv: 'Islamiskt favorituttryck varje dag:', ar: 'تذكير بعبارة إسلامية من المفضلة:', detailSv: 'En valfri daglig påminnelse vid vald tid med ett islamiskt uttryck ur dina favoriter, av som standard', detailAr: 'تذكير يومي اختياري في وقت تختاره بعبارة إسلامية من مفضلتك بجانب تذكير الكلمة، مطفأ افتراضياً ولا إذن إلا بتفعيله' },
            { type: 'fix', sv: 'Arabisk plural och ägande hittas:', ar: 'بحث الجمع وضمائر الملكية يجد الأصل:', detailSv: 'Mutadaminun och mutadaminin hittar mutadamin, och kitabha, kitabhum, katibuhu och katibuhuma hittar kitab och katib', detailAr: 'متضامنون ومتضامنين يجدان متضامن، وكتابها وكتابهم يجدان كتاب، وكاتبه وكاتبهم وكاتبها وكاتبهما يجدان كاتب، بدرجة تحت المطابقة الكاملة' },
            { type: 'improvement', sv: 'Kontrast i kategorichips:', ar: 'تباين رقائق التصنيف:', detailSv: 'Kontrasten mäts i kvalitetsgrinden i ljust och mörkt läge för kategorichipsen i situationer och islamiska uttryck', detailAr: 'التباين يُقاس في بوابة الجودة بالوضعين لرقائق تصنيف مواقف والعبارات الإسلامية وكلها فوق الحد' }
        ]
    },
    {
        version: 'v3.3.8',
        date: '21 Dec 2026',
        titleSv: 'Kontor och sport, favoritkort, dialekt på svenska',
        titleAr: 'المكتب والرياضة وبطاقة المفضلة والعامية بالسويدية',
        changes: [
            { type: 'feature', sv: 'Kontor, möten, sport och träning:', ar: 'المكتب والاجتماعات والرياضة واللياقة:', detailSv: 'Två nya situationslistor, nu tjugosju, med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم سبعاً وعشرين، بكلمات من القاموس نفسه' },
            { type: 'feature', sv: 'Veckans favoriter och islamiskt uttryck som bildkort:', ar: 'مفضلة الأسبوع وعبارة إسلامية بصورة بطاقة:', detailSv: 'Upp till sju favoritord eller ett valt islamiskt uttryck delas som ett bildkort', detailAr: 'حتى سبع كلمات من مفضلتك بتناوب أسبوعي أو عبارة إسلامية مختارة تُشارك بصورة بطاقة واحدة' },
            { type: 'improvement', sv: 'Dialekt hittas även på svenska:', ar: 'العامية تُوجد بالسويدية أيضاً:', detailSv: 'Sök den ungefärliga svenska motsvarigheten så visas dialekt- eller islamkortet, och islamiska uttryck läses på arabiska vid tryck', detailAr: 'ابحث بالمقابل السويدي التقريبي فتظهر بطاقة المصطلح العامي أو العبارة الإسلامية، والعبارة الإسلامية تُنطق بالعربية عند ضغط بطاقتها وبجانبها زر السويدية' },
            { type: 'feature', sv: 'Favoritord varje dag:', ar: 'تذكير بكلمة من المفضلة:', detailSv: 'En valfri daglig påminnelse vid vald tid med ett ord ur dina favoriter, av som standard', detailAr: 'تذكير يومي اختياري في وقت تختاره بكلمة من مفضلتك بجانب تنبيه المستحق، مطفأ افتراضياً ولا إذن إلا بتفعيله' },
            { type: 'fix', sv: 'Favoritstjärnan uppdateras på plats:', ar: 'نجمة المفضلة تتحدث في مكانها:', detailSv: 'Tryck på stjärnan så uppdateras stjärna, radfärg och märke direkt utan ny sökning, omladdning eller hopp i listan', detailAr: 'ضغطة النجمة تحدّث النجمة وخلفية الصف وشارة في مفضلتي فوراً في مكانها بلا إعادة بحث ولا تحميل ولا قفزة تمرير' },
            { type: 'feature', sv: 'Istikhara:', ar: 'الاستخارة:', detailSv: 'Salat al-istikhara, dess åkallan och Allahumma inni astakhiruka bi-ilmik finns nu bland de islamiska uttrycken', detailAr: 'صلاة الاستخارة ودعاء الاستخارة واللهم إني أستخيرك بعلمك صارت في العبارات الإسلامية ويجدها البحث بكلمة استخارة وحدها' },
            { type: 'improvement', sv: 'Sju sökfält i Information:', ar: 'حقول البحث السبعة في معلومات:', detailSv: 'Inställningar, Information visar de sju sökfälten på arabiska först', detailAr: 'الإعدادات ثم معلومات تعرض حقول البحث السبعة بالعربية أولاً: الكلمة وتصريفها والترجمة والمثال والجذر والعبارات والعامية والإسلامية' },
            { type: 'feature', sv: 'Sökfält-knapp 7/7:', ar: 'زر حقول البحث 7/7:', detailSv: 'Knappen bredvid sökfältet öppnar sju omkopplare; stäng av ett fält så försvinner dess träffar direkt och valet sparas', detailAr: 'الزر بجانب شريط البحث يفتح سبعة مفاتيح؛ إطفاء حقل يخفي نتائجه فوراً من البحث ويُحفظ اختيارك والعدّاد يعكس المفعّل' },
            { type: 'feature', sv: 'Egen flik för situationer:', ar: 'تبويب مواقف مستقل:', detailSv: 'Situationslistorna flyttade till en egen flik med kategorier: hälsa, arbete och studier, vardag och resa', detailAr: 'قوائم المواقف انتقلت إلى شاشة مستقلة بتبويب خامس ورقائق تصنيف: صحة وعمل ودراسة ويومي وسفر، وشاشة البحث بلا شبكة القوائم' },
            { type: 'feature', sv: 'Egen skärm för islamiska uttryck:', ar: 'شاشة خاصة للعبارات الإسلامية:', detailSv: 'Alla islamiska uttryck med sökning och kategorier: dagliga åkallan, hälsningar, böner, tillfällen och koraniska', detailAr: 'كل العبارات الإسلامية ببحث داخلها ورقائق تصنيف: أذكار يومية وتحيات ودعوات ومناسبات وقرآنية، تُفتح من مواقف ومن البحث بلا تبويب سادس' },
            { type: 'improvement', sv: 'Kontrast i dialektkort och märken:', ar: 'تباين بطاقة العامية والشارات:', detailSv: 'Kontrasten mäts i kvalitetsgrinden i ljust och mörkt läge för dialektkortet samt fras- och favoritmarkena', detailAr: 'التباين يُقاس في بوابة الجودة بالوضعين الفاتح والداكن لبطاقة العامية وشارة العبارة وشارة المفضلة وكلها فوق الحد' }
        ]
    },
    {
        version: 'v3.3.7',
        date: '21 Dec 2026',
        titleSv: 'Parklek och frisörvård, veckans ord som bildkort',
        titleAr: 'الحديقة واللعب والحلاق والعناية وكلمات الأسبوع بصورة',
        changes: [
            { type: 'feature', sv: 'Parklek och frisörvård:', ar: 'الحديقة واللعب والحلاق والعناية:', detailSv: 'Två nya situationslistor, nu tjugofem, med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم خمساً وعشرين، بكلمات من القاموس نفسه' },
            { type: 'feature', sv: 'Veckans ord som bildkort:', ar: 'كلمات الأسبوع بصورة بطاقة:', detailSv: 'Veckans sju ord delas som ett bildkort, och dagens ords exempelmening läses högt efter översättningen', detailAr: 'كلمات الأسبوع السبع تُشارك بصورة بطاقة واحدة، وجملة مثال كلمة اليوم تُنطق بعد ترجمتها عند فتحها' },
            { type: 'improvement', sv: 'Skjut upp till vald tid, hörsäkerhet:', ar: 'تأجيل لوقت مختار وثقة التعرف:', detailSv: 'Påminnelsen skjuts upp till en tid du väljer i tidväljaren, och röstsöket visar igenkänningssäkerheten när systemet ger den', detailAr: 'التنبيه يُؤجَّل إلى وقت تختاره من منتقي الوقت، والبحث الصوتي يعرض نسبة ثقة التعرف حين يعطيها النظام فعلاً' },
            { type: 'improvement', sv: 'Senaste sökningar och frassökning:', ar: 'آخر عمليات البحث وبحث العبارات:', detailSv: 'Senaste sökningar visas direkt under sökfältet, och flerrordiga fraser som Hysa agg hittas med hela frasen först', detailAr: 'آخر عمليات البحث تظهر فوراً تحت شريط البحث، والعبارات متعددة الكلمات مثل Hysa agg تُوجد بالعبارة الكاملة أولاً ثم كلماتها' },
            { type: 'improvement', sv: 'Favoriter syns tydligt, lugnare detaljer:', ar: 'المفضلة واضحة وتفاصيل أهدأ:', detailSv: 'Favoriter har fylld guldstjärna, ljusgul rad och märket I mina favoriter; detaljsidan har ren topplist och små åtgärdschips', detailAr: 'المفضلة نجمة ذهبية ممتلئة وصف أصفر فاتح وشارة في مفضلتي، وصفحة التفاصيل بشريط علوي نظيف ورقائق إجراءات صغيرة وسط الشاشة' },
            { type: 'feature', sv: 'Dialekt och islamiska uttryck:', ar: 'عامية وعبارات إسلامية:', detailSv: 'Ett kurerat lager med femtio dialektuttryck och tvåhundra islamiska uttryck med ungefärlig svensk motsvarighet, inte från Lexin', detailAr: 'طبقة منسّقة فيها خمسون مصطلحاً عامياً ومئتا عبارة إسلامية بمقابل سويدي تقريبي معلن، ليست من Lexin' }
        ]
    },
    {
        version: 'v3.3.6',
        date: '20 Dec 2026',
        titleSv: 'Vinter och transport, dagens ord som bildkort',
        titleAr: 'الشتاء والمواصلات ونتائج مضغوطة وتبسيط احترافي',
        changes: [
            { type: 'improvement', sv: 'Enklare gränssnitt:', ar: 'واجهة أبسط:', detailSv: 'Arabiska först, fyra flikar, lugn ordsida, korrekta böjningsetiketter', detailAr: 'العربية أساسية، أربعة تبويبات، صفحة كلمة هادئة وتسميات تصريف صحيحة من البيانات' },
            { type: 'feature', sv: 'Vinterkläder och vardagstransport:', ar: 'ملابس الشتاء والمواصلات اليومية:', detailSv: 'Två nya situationslistor, nu tjugotre, med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم ثلاثاً وعشرين، بكلمات من القاموس نفسه' },
            { type: 'feature', sv: 'Dagens ord som bildkort:', ar: 'كلمة اليوم بصورة بطاقة:', detailSv: 'Dagens ord delas som bildkort och läses på svenska sedan arabiska', detailAr: 'كلمة اليوم تُشارك بصورة بطاقة وتُنطق بالسويدية ثم ترجمتها بالعربية عند فتحها' },
            { type: 'improvement', sv: 'Kompakta resultat och organiserade detaljer:', ar: 'نتائج مضغوطة وتفاصيل منظمة:', detailSv: 'Resultatraderna är kompakta med täthetsval i inställningarna, huvudet krymper vid rullning och ordsidan har fasta hopfällbara avsnitt med åtgärdsrad', detailAr: 'صفوف النتائج مضغوطة بخيار كثافة في الإعدادات، والترويسة تنكمش عند التمرير، وصفحة الكلمة بأقسام ثابتة قابلة للطي وشريط إجراءات لاصق' },
            { type: 'improvement', sv: 'Snooze 15 minuter, en timme eller imorgon:', ar: 'تأجيل 15 دقيقة أو ساعة أو للغد:', detailSv: 'Påminnelsen skjuts upp med vald tid från notisen, och det hörda visas med översättning', detailAr: 'التنبيه يُؤجَّل بمدة مختارة من إشعاره، وما سمعه البحث الصوتي يظهر بترجمته' }
        ]
    },
    {
        version: 'v3.3.5',
        date: '20 Dec 2026',
        titleSv: 'Kropp och mat, listans bildkort, snooze',
        titleAr: 'الجسم والأكل وبطاقة القائمة وتأجيل التنبيه',
        changes: [
            { type: 'feature', sv: 'Kropp, hälsa, mat och dryck:', ar: 'الجسم والصحة والأكل والشرب:', detailSv: 'Två nya situationslistor, nu tjugoen, med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم إحدى وعشرين، بكلمات من القاموس نفسه' },
            { type: 'feature', sv: 'Dela listan som bildkort:', ar: 'مشاركة القائمة بصورة بطاقة:', detailSv: 'Varje situationslista delas som ett helt bildkort bredvid texten', detailAr: 'كل قائمة موقف تُشارك بصورة بطاقة كاملة بجانب النص' },
            { type: 'improvement', sv: 'Dagens ord läses högt, snooze en timme:', ar: 'كلمة اليوم تُنطق وتأجيل ساعة:', detailSv: 'Dagens ord läses högt när det öppnas från kortet, och påminnelsen skjuts upp en timme från notisen', detailAr: 'كلمة اليوم تُنطق تلقائياً عند فتحها من بطاقتها، والتنبيه يُؤجَّل ساعة واحدة من زر في إشعاره' }
        ]
    },
    {
        version: 'v3.3.4',
        date: '20 Dec 2026',
        titleSv: 'Hem och tid, bildkort, studera-knapp',
        titleAr: 'البيت والوقت وبطاقة صورة وزر دراسة',
        changes: [
            { type: 'feature', sv: 'Hem, familj, tid och datum:', ar: 'البيت والعائلة والوقت والتاريخ:', detailSv: 'Två nya situationslistor, nu nitton, med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم تسع عشرة، بكلمات من القاموس نفسه' },
            { type: 'feature', sv: 'Dela ord som bildkort:', ar: 'مشاركة كلمة بصورة بطاقة:', detailSv: 'Varje ordsida delar ordet som bild bredvid texten', detailAr: 'صفحة كل كلمة تشاركها بصورة بطاقة بجانب النص' },
            { type: 'improvement', sv: 'Håll inne alternativet, studera-knapp:', ar: 'اضغط البديل مطوّلاً وزر دراسة:', detailSv: 'Långtryck på röstsökets alternativ läser det högt, och påminnelsen har en studera-knapp till äldsta ordet', detailAr: 'الضغط المطوّل على بديل البحث الصوتي ينطقه قبل اختياره، والتنبيه يعرض زر دراسة يفتح مراجعة أقدم كلمة' }
        ]
    },
    {
        version: 'v3.3.3',
        date: '20 Dec 2026',
        titleSv: 'Väder och flygplats, påminnelsen öppnar ordet, dela ord',
        titleAr: 'الطقس والمطار والتنبيه يفتح الكلمة ومشاركة كلمة',
        changes: [
            { type: 'feature', sv: 'Väder, årstider, flygplats och tåg:', ar: 'الطقس والفصول والمطار والقطار:', detailSv: 'Två nya situationslistor, nu sjutton, med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم سبع عشرة، بكلمات من القاموس نفسه' },
            { type: 'improvement', sv: 'Påminnelsen öppnar äldsta ordet:', ar: 'التنبيه يفتح أقدم كلمة:', detailSv: 'Ett tryck på påminnelsen öppnar det äldsta ordet direkt, och röstsökets alternativ visas med arabisk översättning', detailAr: 'ضغط التنبيه يفتح أقدم كلمة مستحقة مباشرة، وبدائل البحث الصوتي تظهر بترجمتها العربية بجانبها' },
            { type: 'feature', sv: 'Dela ett ord som text:', ar: 'مشاركة كلمة كنص:', detailSv: 'Varje ordsida delar ordet med översättningen som text med en tryckning', detailAr: 'صفحة كل كلمة تشاركها بترجمتها كنص بضغطة واحدة' }
        ]
    },
    {
        version: 'v3.3.2',
        date: '20 Dec 2026',
        titleSv: 'Kläder och trädgård, dela lista, docken nära kanten',
        titleAr: 'الملابس والحديقة ومشاركة القائمة والشريط قرب الحافة',
        changes: [
            { type: 'feature', sv: 'Kläder, färger, trädgård och natur:', ar: 'الملابس والألوان والحديقة والطبيعة:', detailSv: 'Två nya situationslistor, nu femton, och varje lista delas som text med en tryckning', detailAr: 'قائمتا مواقف جديدتان فصارت القوائم خمس عشرة، وكل قائمة تُشارك كنص بضغطة واحدة' },
            { type: 'improvement', sv: 'Påminnelsen namnger äldsta ordet:', ar: 'التنبيه يسمّي أقدم كلمة:', detailSv: 'Röstsöket visar också alternativ till det hörda som tryckbara chips', detailAr: 'والبحث الصوتي يعرض بدائل ما سمعه رقائق قابلة للضغط' },
            { type: 'fix', sv: 'Docken sitter nära skärmkanten:', ar: 'الشريط السفلي قرب حافة الشاشة:', detailSv: 'Det stora tomrummet under docken är borta, bara en liten säker marginal kvar', detailAr: 'زال الفراغ الكبير أسفل الشريط وبقي هامش أمان صغير فقط' }
        ]
    },
    {
        version: 'v3.3.1',
        date: '19 Dec 2026',
        titleSv: 'Marknad och mekaniker, tyst påminnelse, hörde-rätta',
        titleAr: 'السوق والميكانيكي وتنبيه صامت وتصحيح ما سُمع',
        changes: [
            { type: 'feature', sv: 'Marknad, butik, mekaniker och bil:', ar: 'السوق والمتجر والميكانيكي والسيارة:', detailSv: 'Två nya situationslistor med ord ur ordboken, nu tretton listor', detailAr: 'قائمتا مواقف جديدتان بكلمات من القاموس نفسه فصارت القوائم ثلاث عشرة' },
            { type: 'feature', sv: 'Bara om ord väntar:', ar: 'تنبيه فقط إن وُجد مستحق:', detailSv: 'Valfritt, av som standard; påminnelsen är tyst vid noll ord, och vardagar/helg väljs med en tryckning', detailAr: 'خيار مطفأ افتراضياً يسكت التنبيه عند صفر كلمات، وأيام العمل أو نهاية الأسبوع تُختار بضغطة واحدة' },
            { type: 'improvement', sv: 'Röstsök visar vad det hörde:', ar: 'البحث الصوتي يعرض ما سمعه:', detailSv: 'Det hörda visas och rättas med en tryckning i sökfältet', detailAr: 'ما سُمع يظهر رقاقة ويُصحَّح بضغطة واحدة في حقل البحث' }
        ]
    },
    {
        version: 'v3.3.0',
        date: '19 Dec 2026',
        titleSv: 'Veckodagar, frisör och restaurang, smartare röstsök',
        titleAr: 'أيام التنبيه والحلاق والمطعم وبحث صوتي أذكى',
        changes: [
            { type: 'feature', sv: 'Påminnelse på valda veckodagar:', ar: 'تنبيه بأيام مختارة:', detailSv: 'Morgon- och kvällspåminnelsen gäller bara de veckodagar du väljer, allt av som standard', detailAr: 'التنبيه الصباحي والمسائي يعملان في أيام الأسبوع التي تختارها فقط، مطفأ افتراضياً ولا إذن إلا بتفعيلك' },
            { type: 'feature', sv: 'Frisör, skräddare, restaurang och café:', ar: 'الحلاق والخياط والمطعم والمقهى:', detailSv: 'Två nya situationslistor med ord ur ordboken', detailAr: 'قائمتا مواقف جديدتان بكلمات من القاموس نفسه فصارت القوائم إحدى عشرة' },
            { type: 'improvement', sv: 'Smartare röstsök:', ar: 'بحث صوتي أذكى:', detailSv: 'Ingen träff lyssnar igen automatiskt, och första träffen läses på sökspråket', detailAr: 'إن لم يجد نتيجة يعيد الاستماع تلقائياً بحدّ محاولتين، وقراءة النتيجة الأولى بلغة البحث فقط' }
        ]
    },
    {
        version: 'v3.2.9',
        date: '19 Dec 2026',
        titleSv: 'Två påminnelsetider, tandläkare och apotek, uppläsning',
        titleAr: 'تنبيه بوقتين وطبيب الأسنان والصيدلية وقراءة النتيجة',
        changes: [
            { type: 'feature', sv: 'Två påminnelsetider:', ar: 'تنبيه بوقتين:', detailSv: 'Morgon- och kvällspåminnelse med egna tider, båda av som standard', detailAr: 'تنبيه صباحي ومسائي اختياريان بوقت لكل منهما، مطفأ افتراضياً ولا إذن إلا بتفعيلك' },
            { type: 'feature', sv: 'Tandläkare och apotek:', ar: 'عند طبيب الأسنان والصيدلية:', detailSv: 'Ny situationslista med ord för tandvård och apotek', detailAr: 'قائمة مواقف جديدة بكلمات الأسنان والصيدلية من القاموس نفسه' },
            { type: 'improvement', sv: 'Röstsök läser första träffen:', ar: 'البحث الصوتي يقرأ النتيجة الأولى:', detailSv: 'Första träffen läses högt på svenska och arabiska, kan stängas av bredvid röstspråket', detailAr: 'النتيجة الأولى تُقرأ بصوت عالٍ بالسويدية والعربية وتُطفأ من رقاقة بجانب لغة الصوت' }
        ]
    },
    {
        version: 'v3.2.8',
        date: '19 Dec 2026',
        titleSv: 'Påminnelsetid, bank och post, smart röstsök',
        titleAr: 'وقت التنبيه والبنك والبريد وبحث صوتي ذكي',
        changes: [
            { type: 'feature', sv: 'Välj påminnelsetid:', ar: 'اختر وقت التنبيه:', detailSv: 'Den dagliga påminnelsen kan ställas på valfri tid i stället för 09:00', detailAr: 'التنبيه اليومي صار بوقت تختاره بدل 09:00 الثابتة ويُحفظ ويُعاد جدولته' },
            { type: 'feature', sv: 'Bank och post:', ar: 'عند البنك والبريد:', detailSv: 'Ny situationslista med ord för bank- och postärenden', detailAr: 'قائمة مواقف جديدة بكلمات معاملات البنك والبريد من القاموس نفسه' },
            { type: 'improvement', sv: 'Smart röstsök:', ar: 'بحث صوتي ذكي:', detailSv: 'Mikrofonens språk följer din senaste skrivna sökning, arabiska eller svenska', detailAr: 'لغة الميكروفون تتبع آخر بحث كتبته عربياً أو سويدياً والمبدّل اليدوي باقٍ' }
        ]
    },
    {
        version: 'v3.2.7',
        date: '19 Dec 2026',
        titleSv: 'Fler situationer, arabiskt röstsök och påminnelse',
        titleAr: 'مواقف أوسع وبحث صوتي عربي وتنبيه يومي',
        changes: [
            { type: 'feature', sv: 'Fler situationer:', ar: 'قوائم مواقف أوسع:', detailSv: 'Nya ordlistor för resa, boende och nödsituation', detailAr: 'قوائم كلمات جديدة للسفر والسكن والطوارئ من القاموس نفسه' },
            { type: 'feature', sv: 'Röstsök på arabiska:', ar: 'بحث صوتي بالعربية:', detailSv: 'Välj svenska eller arabiska för mikrofonen under sökfältet', detailAr: 'اختر السويدية أو العربية للميكروفون تحت حقل البحث' },
            { type: 'feature', sv: 'Daglig påminnelse:', ar: 'تنبيه يومي اختياري:', detailSv: 'Av som standard, slås på i inställningarna och visar antal ord att repetera', detailAr: 'مطفأ افتراضياً، يُفعَّل من الإعدادات ويعرض عدد الكلمات المستحقة' }
        ]
    },
    {
        version: 'v3.2.6',
        date: '19 Dec 2026',
        titleSv: 'Repetera idag, röstsök och situationer',
        titleAr: 'راجع اليوم وبحث بالصوت وقوائم مواقف',
        changes: [
            { type: 'feature', sv: 'Repetera idag:', ar: 'راجع اليوم:', detailSv: 'Startsidan visar hur många ord som ska repeteras från favoriter och fel', detailAr: 'الرئيسية تعرض عدد الكلمات المستحقة من المفضلة والأخطاء وتفتح الدراسة بضغطة' },
            { type: 'feature', sv: 'Sök med rösten:', ar: 'ابحث بصوتك:', detailSv: 'Mikrofonknapp i sökfältet lyssnar på svenska och söker direkt', detailAr: 'زر ميكروفون في البحث يستمع للسويدية ويبحث مباشرة' },
            { type: 'feature', sv: 'Exempel och böjning:', ar: 'جملة مثال وجدول تصريف:', detailSv: 'Ordsidan visar exempelmening med översättning och böjningstabell', detailAr: 'صفحة الكلمة تعرض جملة المثال مع ترجمتها وجدول التصريف كاملاً' },
            { type: 'feature', sv: 'Situationer:', ar: 'قوائم مواقف:', detailSv: 'Färdiga ordlistor för läkaren, skolan, jobbet och kommunen', detailAr: 'قوائم كلمات جاهزة للطبيب والمدرسة والعمل والبلدية' }
        ]
    },
    {
        version: 'v3.2.5',
        date: '19 Dec 2026',
        titleSv: 'Sökresultat klipps inte längre',
        titleAr: 'نتائج البحث لا تُقصّ بعد اليوم',
        changes: [
            { type: 'fix', sv: 'Hela ordet syns:', ar: 'الكلمة كاملة تظهر:', detailSv: 'Resultatkorten har fått tillbaka sin inre marginal, så arabisk översättning och svensk förklaring inte längre klipps vid kanterna', detailAr: 'بطاقات النتائج استعادت حشوتها الداخلية، فلا تُقصّ الترجمة العربية ولا التعريف السويدي عند الحواف' }
        ]
    },
    {
        version: 'v3.2.4',
        date: '18 Dec 2026',
        titleSv: 'Rotbokstäver och å/ä/ö-förslag',
        titleAr: 'حروف الجذر واقتراحات å/ä/ö',
        changes: [
            { type: 'improvement', sv: 'Rotbokstäver:', ar: 'حروف الجذر:', detailSv: 'Samma rot-avsnittet visar nu själva rotbokstäverna i titeln', detailAr: 'قسم من نفس الجذر يعرض الآن حروف الجذر نفسها في عنوانه، مثل ل-ه-م' },
            { type: 'improvement', sv: 'Menade du? utan å/ä/ö:', ar: 'هل تقصد؟ بلا å/ä/ö:', detailSv: 'forsta föreslår nu förstå även utan svenska bokstäver', detailAr: 'كتابة forsta بلا حروف سويدية تقترح الآن förstå أولاً' }
        ]
    },
    {
        version: 'v3.2.3',
        date: '18 Dec 2026',
        titleSv: 'Samma rot på ordsidan',
        titleAr: 'نفس الجذر في صفحة الكلمة',
        changes: [
            { type: 'feature', sv: 'Samma arabiska rot:', ar: 'من نفس الجذر:', detailSv: 'Ordsidan visar nu ord från samma arabiska rot som knappar', detailAr: 'صفحة الكلمة تعرض الآن كلمات من نفس الجذر العربي أزراراً، مثل إلهام ويُلهم' },
            { type: 'improvement', sv: 'Arabiskt ljudförslag:', ar: 'اقتراح بالصوت العربي:', detailSv: 'Menade du? förstår nu ljudnära bokstäver', detailAr: 'هل تقصد؟ صارت تفهم الحروف المتقاربة صوتاً، فاصتلهام تقترح استلهام' }
        ]
    },
    {
        version: 'v3.2.2',
        date: '18 Dec 2026',
        titleSv: 'Menade du? på båda språken',
        titleAr: 'هل تقصد؟ باللغتين',
        changes: [
            { type: 'feature', sv: 'Stavförslag på svenska:', ar: 'اقتراحات إملائية بالسويدية:', detailSv: 'En felstavning utan träffar föreslår nu närmaste svenska ord som knappar, precis som arabiskan redan gjorde', detailAr: 'الخطأ الإملائي السويدي بلا نتائج يقترح الآن أقرب كلمات سويدية أزراراً، كما كانت العربية تفعل' },
            { type: 'improvement', sv: 'Arabisk rot:', ar: 'جذر عربي أوسع:', detailSv: 'Arabiska härledningar hittar varandra via roten, till exempel مستلهم och إلهام', detailAr: 'المشتقات العربية تصل بعضها ببعض عبر الجذر، مثل مستلهم وإلهام' }
        ]
    },
    {
        version: 'v3.1.8',
        date: '17 Dec 2026',
        titleSv: 'Rullningen når slutet',
        titleAr: 'التمرير يصل للنهاية',
        changes: [
            { type: 'fix', sv: 'Sista innehållet syns:', ar: 'آخر المحتوى يظهر:', detailSv: 'Startsidan, inställningarna och alla listor rullar nu hela vägen så att sista kortet syns helt ovanför bottenmenyn på telefonen', detailAr: 'الرئيسية والإعدادات وكل القوائم تُمرَّر الآن حتى النهاية فيظهر آخر بطاقة كاملة فوق الشريط السفلي على الهاتف' }
        ]
    },
    {
        version: 'v3.1.7',
        date: '17 Dec 2026',
        titleSv: 'iPad-layout',
        titleAr: 'تخطيط الآيباد',
        changes: [
            { type: 'feature', sv: 'Två eller tre kolumner på iPad:', ar: 'عمودان أو ثلاثة على الآيباد:', detailSv: 'Startsida, sökresultat, spel, lektioner, inställningar, profil och Lägg till ord använder hela iPad-bredden i stället för en förstorad mobilvy, med en bredare bottenmeny', detailAr: 'الرئيسية ونتائج البحث والألعاب والدروس والإعدادات والملف الشخصي وإضافة كلمة تستعمل عرض الآيباد كله بدل تجربة جوال مكبرة، مع شريط سفلي أعرض' },
            { type: 'improvement', sv: 'Mobilen oförändrad:', ar: 'الجوال دون تغيير:', detailSv: 'iPad-layouten gäller bara från 768 px bredd; telefonvyn ser ut som förut', detailAr: 'تخطيط الآيباد يعمل من عرض 768px فقط، وعرض الهاتف كما كان تماماً' }
        ]
    },
    {
        version: 'v3.1.6',
        date: '17 Dec 2026',
        titleSv: 'Två språk överallt',
        titleAr: 'لغتان في كل مكان',
        changes: [
            { type: 'improvement', sv: 'All text på två språk:', ar: 'كل نص باللغتين:', detailSv: 'Spelzon, lärflikar, nivåer, profil och inställningar visas på svenska och arabiska; sökresultaten räknas tydligt', detailAr: 'منطقة الألعاب وتبويبات التعلّم والمستويات والملف الشخصي والإعدادات بالسويدية والعربية، وعدّاد النتائج صار واضحاً' },
            { type: 'improvement', sv: 'Tillgänglighet:', ar: 'إمكانية الوصول:', detailSv: 'Varje ikonknapp har ett läsbart namn på båda språken och inställningssektionerna är riktiga knappar', detailAr: 'كل زر أيقوني له اسم مقروء باللغتين وأقسام الإعدادات أزرار حقيقية تعمل بلوحة المفاتيح' }
        ]
    },
    {
        version: 'v3.1.5',
        date: '17 Dec 2026',
        titleSv: 'Favoriter och Mina fel',
        titleAr: 'المفضلة وأخطائي',
        changes: [
            { type: 'feature', sv: 'Två tydliga ingångar:', ar: 'مدخلان واضحان:', detailSv: 'Startsidan visar Mina favoriter och Mina fel med verkliga räknare från dina egna sparade ord', detailAr: 'الرئيسية تعرض «مفضلتي» و«أخطائي» بعدّادات حقيقية من كلماتك المحفوظة فعلاً' },
            { type: 'feature', sv: 'Hela listan:', ar: 'القائمة كاملة:', detailSv: 'Öppna, lyssna på eller ta bort varje ord i listan; tomma listor visas ärligt på båda språken', detailAr: 'افتح كل كلمة في القائمة أو استمع إليها أو احذفها، والقائمة الفارغة تظهر بصدق باللغتين' }
        ]
    },
    {
        version: 'v3.1.4',
        date: '17 Dec 2026',
        titleSv: 'Snabb start',
        titleAr: 'بداية فورية',
        changes: [
            { type: 'performance', sv: 'Sök direkt:', ar: 'ابحث فوراً:', detailSv: 'Sökningen öppnar direkt vid första start medan ordboken sparas i bakgrunden för offline-bruk', detailAr: 'البحث يفتح مباشرة عند أول تشغيل بينما يُحفظ القاموس في الخلفية للعمل دون اتصال' },
            { type: 'improvement', sv: 'Tips på två språk:', ar: 'نصائح باللغتين:', detailSv: 'Startskärmens tips visas på svenska och arabiska med lugn turkos glöd', detailAr: 'نصائح شاشة البداية بالسويدية والعربية مع توهج فيروزي هادئ' }
        ]
    },
    {
        version: 'v3.1.3',
        date: '17 Dec 2026',
        titleSv: 'Startknappar på rätt plats',
        titleAr: 'أزرار البدء في مكانها',
        changes: [
            { type: 'fix', sv: 'Startknapp:', ar: 'زر البدء:', detailSv: 'Startknappen i Vokalspel och Ord-Regn täcker inte längre titeln', detailAr: 'زر البدء في Vokalspel وOrd-Regn لا يغطي العنوان بعد الآن' }
        ]
    },
    {
        version: 'v3.1.2',
        date: '17 Dec 2026',
        titleSv: 'Spel i ljust och mörkt',
        titleAr: 'الألعاب بالنهاري والداكن',
        changes: [
            { type: 'fix', sv: 'Temat når spelen:', ar: 'السمة تصل الألعاب:', detailSv: 'Alla 19 spel och lärsektionerna följer ljust/mörkt läge med enhetlig rubrikrad', detailAr: 'الألعاب التسع عشرة وشاشات التعلّم الفرعية تتبع النهاري والداكن بشريط عنوان موحد بلا تداخل ولا قص' },
            { type: 'fix', sv: 'Ren färgpalett:', ar: 'لوحة ألوان نظيفة:', detailSv: 'Turkos och blått i profil och spelknappar', detailAr: 'فيروزي وأزرق في الملف الشخصي وأزرار الألعاب' }
        ]
    },
    {
        version: 'v3.1.1',
        date: '16 Dec 2026',
        titleSv: 'Uttal utan hinder',
        titleAr: 'نطق بلا حاجب',
        changes: [
            { type: 'fix', sv: 'Ingen ljudruta:', ar: 'لا نافذة صوت:', detailSv: 'Uttalet aktiveras tyst vid första tryck på högtalaren', detailAr: 'يُفعَّل النطق بصمت عند أول ضغطة على السماعة دون حجب الشاشة' }
        ]
    },
    {
        version: 'v3.1.0',
        date: '16 Dec 2026',
        titleSv: 'Levande startsida & studera',
        titleAr: 'رئيسية حية ودراسة',
        changes: [
            { type: 'feature', sv: 'Dagens ord:', ar: 'كلمة اليوم:', detailSv: 'Startsidan visar dagens ord, nästa lektion och studera', detailAr: 'الرئيسية تعرض كلمة اليوم والدرس التالي وبطاقة ادرس' },
            { type: 'feature', sv: 'Studera:', ar: 'ادرس:', detailSv: 'Repetition med mellanrum från favoriter och fel, helt på enheten', detailAr: 'مراجعة متباعدة من المفضلة والأخطاء، على الجهاز دون حساب' },
            { type: 'fix', sv: 'Tydliga skärmar:', ar: 'شاشات واضحة:', detailSv: 'Profil, lägg till ord, lär och minneskort fungerar i ljust och mörkt läge', detailAr: 'الملف الشخصي وإضافة كلمة والتعلّم وبطاقات الذاكرة تعمل في الوضعين' }
        ]
    },
    {
        version: 'v3.0.6',
        date: '16 Dec 2026',
        titleSv: 'Smidig rullning',
        titleAr: 'تمرير سلس',
        changes: [
            { type: 'fix', sv: 'Rullning:', ar: 'التمرير:', detailSv: 'Alla listor rullar nu hela vägen, sista raden syns ovanför dockan', detailAr: 'كل القوائم تُمرَّر حتى النهاية وآخر عنصر يظهر كاملاً فوق الشريط السفلي' }
        ]
    },
    {
        version: 'v3.0.5',
        date: '16 Dec 2026',
        titleSv: 'Uppdateringen når fram',
        titleAr: 'التحديث يصل فعلاً',
        changes: [
            { type: 'fix', sv: 'Gammal vy borta:', ar: 'زوال الواجهة القديمة:', detailSv: 'Appen visar alltid den nya versionen efter uppdatering, med ny turkos ikon', detailAr: 'التطبيق يعرض النسخة الجديدة دائماً بعد التحديث، مع أيقونة فيروزية جديدة' }
        ]
    },
    {
        version: 'v3.0.4',
        date: '16 Dec 2026',
        titleSv: 'Tydligare ljust läge & integritet',
        titleAr: 'وضع نهاري أوضح وخصوصية كاملة',
        changes: [
            { type: 'fix', sv: 'Ljust läge:', ar: 'الوضع النهاري:', detailSv: 'Orddetaljer och Lektioner är nu fullt läsbara i ljust läge', detailAr: 'تفاصيل الكلمة والدروس مقروءة تماماً في الوضع النهاري' },
            { type: 'security', sv: 'Integritet:', ar: 'الخصوصية:', detailSv: 'Uttal med enhetens röst och lokala typsnitt – inga data lämnar enheten', detailAr: 'النطق بصوت الجهاز والخطوط محلية، فلا بيانات تغادر الجهاز' },
            { type: 'improvement', sv: 'Bredare vy:', ar: 'عرض أوسع:', detailSv: 'Appen använder större skärmar bättre', detailAr: 'التطبيق يستعمل الشاشات الكبيرة بشكل أفضل' }
        ]
    },
    {
        version: 'v3.0.3',
        date: '16 Dec 2026',
        titleSv: 'Ljust/Mörkt-knapp',
        titleAr: 'زر النهاري/الداكن',
        changes: [
            { type: 'feature', sv: 'Temaknapp:', ar: 'زر الوضع:', detailSv: 'Stor Ljust/Mörkt-knapp överst i Inställningar', detailAr: 'زر كبير نهاري/داكن أعلى الإعدادات' }
        ]
    },
    {
        version: 'v3.0.2',
        date: '15 Jan 2026',
        titleSv: 'Kodkvalitet & Stabilitet',
        titleAr: 'جودة الكود والاستقرار',
        changes: [
            { type: 'improvement', sv: 'Renare Kod:', ar: 'كود أنظف:', detailSv: 'Borttagna 22+ debug console.log-satser för renare produktion', detailAr: 'إزالة 22+ عبارة console.log للإنتاج الأنظف' },
            { type: 'bugfix', sv: 'Felhantering:', ar: 'معالجة الأخطاء:', detailSv: 'Förbättrad felhantering i TTS med tydliga kommentarer', detailAr: 'تحسين معالجة الأخطاء في TTS مع تعليقات واضحة' },
            { type: 'feature', sv: 'Övningsfunktion:', ar: 'وظيفة التمرين:', detailSv: 'Implementerat snabbåtkomst till quiz från felgranskningslistan', detailAr: 'تنفيذ الوصول السريع للاختبار من قائمة مراجعة الأخطاء' },
            { type: 'test', sv: 'Tester Fixade:', ar: 'إصلاح الاختبارات:', detailSv: 'Alla 43 enhetstester passerar nu', detailAr: 'جميع 43 اختبار وحدة تجتاز الآن' },
            { type: 'performance', sv: 'Dependencies:', ar: 'التبعيات:', detailSv: 'Uppdaterade npm-paket för bättre kompatibilitet', detailAr: 'تحديث حزم npm لتوافق أفضل' }
        ]
    },
    {
        version: 'v3.0.1',
        date: '6 Jan 2026',
        titleSv: 'Security & Performance Update',
        titleAr: 'تحديث الأمان والأداء',
        changes: [
            { type: 'security', sv: 'Security Fixes:', ar: 'إصلاحات أمنية:', detailSv: 'Implemented safe HTML handling to prevent XSS attacks', detailAr: 'تنفيذ معالجة HTML آمنة لمنع هجمات XSS' },
            { type: 'performance', sv: 'Search Performance:', ar: 'أداء البحث:', detailSv: 'Added debouncing and optimized DOM operations', detailAr: 'إضافة Debouncing وتحسين عمليات DOM' },
            { type: 'bugfix', sv: 'Bug Fixes:', ar: 'إصلاح الأخطاء:', detailSv: 'Fixed gender detection priority in TypeColorSystem', detailAr: 'إصلاح أولوية تحديد الجنس في TypeColorSystem' },
            { type: 'improvement', sv: 'Code Organization:', ar: 'تنظيم الكود:', detailSv: 'Centralized theme management and utilities', detailAr: 'مركزية إدارة الثيمات والأدوات المساعدة' }
        ]
    },
    {
        version: 'v3.0.0',
        date: '25 Dec 2025',
        titleSv: 'Holiday Update - UX-förbättringar',
        titleAr: 'تحديث العطلة - تحسينات تجربة المستخدم',
        changes: [
            { type: 'feature', sv: 'Förbättrad Onboarding:', ar: 'جولة تعريفية محسنة:', detailSv: '6 bildspel som täcker sök, spel, favoriter, sviter och prestationer', detailAr: '6 شرائح تغطي البحث، الألعاب، المفضلة، السلاسل والإنجازات' },
            { type: 'feature', sv: 'Konfetti-firande:', ar: 'احتفالات الكنفيتي:', detailSv: 'Vackra partikelanimationer när du låser upp prestationer 🎉', detailAr: 'رسوم متحركة جذابة عند فتح الإنجازات 🎉' }
        ]
    }
];

