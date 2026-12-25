// src/workers/search.worker.ts
import { normalizeArabic as normalizeArabicWorker, arabicRootKey, arabicRootKeysOf, arabicRootLettersOf, arabicPhoneticKey, stripArabicSuffix, stripArabicSuffixVariants } from "../utils/arabic-search.util";
import { SITUATIONS } from "../data/situationsData";
export { normalizeArabicWorker, arabicRootKey, stripArabicSuffix, stripArabicSuffixVariants };


/**
 * Prefix Trie for fast Swedish autocomplete
 */
class TrieNode {
    children: Record<string, TrieNode> = {};
    wordIds: number[] = [];
}

class SwedishTrie {
    root = new TrieNode();

    insert(word: string, id: number) {
        let node = this.root;
        const clean = word.toLowerCase();
        for (const char of clean) {
            if (!node.children[char]) node.children[char] = new TrieNode();
            node = node.children[char];
            // Store IDs at each node for prefix matching
            if (node.wordIds.length < 50) node.wordIds.push(id); 
        }
    }

    search(prefix: string): number[] {
        let node = this.root;
        const clean = prefix.toLowerCase();
        for (const char of clean) {
            if (!node.children[char]) return [];
            node = node.children[char];
        }
        return node.wordIds;
    }
}

const swedishTrie = new SwedishTrie();

/**
 * Simple Arabic Root Extractor
 * Returns the likely 3-letter root by removing common prefixes/suffixes
 */
function extractArabicRoot(word: string): string {
    if (!word || word.length < 3) return word;
    // Remove common non-root letters (very simplified)
    let root = word.replace(/[ال|بال|وال|لل|ي|ت|ا|م|ون|ين|ات|ه|ة]/g, '');
    if (root.length > 3) root = root.substring(0, 3);
    if (root.length < 3) return word.substring(0, 3);
    return root;
}

/**
 * Simplified Swedish Phonetic Algorithm
 */
function getSwedishPhonetic(word: string): string {
    if (!word) return '';
    let p = word.toLowerCase();

    // 1. Sj-sounds -> X
    p = p.replace(/(sj|stj|skj|sch|sh|ch)/g, 'X');
    // sk before soft vowels (e, i, y, ä, ö)
    p = p.replace(/sk(?=[eiyäö])/g, 'X');

    // 2. J-sounds -> J
    p = p.replace(/(dj|gj|hj|lj|j)/g, 'J');
    // g before soft vowels
    p = p.replace(/g(?=[eiyäö])/g, 'J');

    // 3. Common clusters
    p = p.replace(/ck/g, 'K');
    p = p.replace(/ph/g, 'F');
    p = p.replace(/th/g, 'T');
    p = p.replace(/wr/g, 'R');

    // 4. Double consonants
    p = p.replace(/(.)\1+/g, '$1');

    return p;
}

/**
 * Basic Swedish Stemmer for Query Expansion
 */
function stemSwedish(word: string): string[] {
    const stems = [word];
    const clean = word.toLowerCase();

    // Common verb endings
    if (clean.endsWith('er') || clean.endsWith('ar')) stems.push(clean.slice(0, -2));
    else if (clean.endsWith('ade') || clean.endsWith('ede')) stems.push(clean.slice(0, -3));
    else if (clean.endsWith('te') || clean.endsWith('de')) stems.push(clean.slice(0, -2));
    
    // Common noun/adj endings
    if (clean.endsWith('arna') || clean.endsWith('erna')) stems.push(clean.slice(0, -4));
    else if (clean.endsWith('en') || clean.endsWith('et')) stems.push(clean.slice(0, -2));

    // Handle infinitives (ending in a)
    const expanded = [...stems];
    stems.forEach(s => {
        if (s.length > 2 && !s.endsWith('a')) expanded.push(s + 'a');
    });

    return Array.from(new Set(expanded));
}

/**
 * Fast Levenshtein distance implementation
 */
function levenshtein(a: string, b: string): number {
    if (a.length === 0) return b.length;
    if (b.length === 0) return a.length;

    const matrix = [];

    // Increment along the first column of each row
    for (let i = 0; i <= b.length; i++) {
        matrix[i] = [i];
    }

    // Increment each column in the first row
    for (let j = 0; j <= a.length; j++) {
        matrix[0][j] = j;
    }

    // Fill in the rest of the matrix
    for (let i = 1; i <= b.length; i++) {
        for (let j = 1; j <= a.length; j++) {
            if (b.charAt(i - 1) === a.charAt(j - 1)) {
                matrix[i][j] = matrix[i - 1][j - 1];
            } else {
                matrix[i][j] = Math.min(
                    matrix[i - 1][j - 1] + 1, // substitution
                    matrix[i][j - 1] + 1,     // insertion
                    matrix[i - 1][j] + 1      // deletion
                );
            }
        }
    }

    return matrix[b.length][a.length];
}

export interface SearchResult {
    id: number;
    type: string;
    swedish: string;
    arabic: string;
    forms?: string;
    gender?: string;
    score?: number; // Added for relevance
    phraseMatch?: boolean;
    compoundPart?: boolean;
    rootLetters?: string;
    definition?: string;
    example?: string;
}

export interface SearchStats {
    total: number;
    types: Record<string, number>;
}

export interface SearchResultWithStats {
    results: SearchResult[];
    stats: SearchStats;
    suggestions?: string[];
}

// Optimization: Pre-calculated index.
// s = Swedish headword, a = short Arabic (field 3), x = extended Arabic
// (field 4), lx = Lexin extra translations (tr + senses.tr, filled in
// lazily from the compact data/lexin-search.json; empty until it loads).
export interface SearchIndexEntry { s: string, a: string, x: string, lx: string, ps: string, ar: string, roots: string, ex: string, exa: string, def: string, forms: string, syn: string, sit: string, sitWords: string }
let optimizedIndex: SearchIndexEntry[] = [];

const SITUATION_BY_WORD = (() => {
    const map = new Map<string, string[]>();
    for (const sit of SITUATIONS) {
        const title = (sit.sv + ' ' + normalizeArabicWorker(sit.ar)).toLowerCase();
        for (const w of sit.words) {
            const k = w.toLowerCase();
            map.set(k, [...(map.get(k) || []), title]);
        }
    }
    return map;
})();

export function buildSearchIndex(data: any[][]): SearchIndexEntry[] {
    const index = new Array(data.length);
    for (let i = 0; i < data.length; i++) {
        const swe = (data[i][2] || '').toLowerCase();
        const arb = normalizeArabicWorker(data[i][3] || '').toLowerCase();
        index[i] = {
            s: swe,
            a: arb,
            x: normalizeArabicWorker(data[i][4] || '').toLowerCase(),
            lx: '',
            ps: getSwedishPhonetic(swe),
            ar: extractArabicRoot(arb),
            roots: arabicRootKeysOf([data[i][3] || '', data[i][4] || '']),
            ex: (data[i][7] || '').toLowerCase(),
            exa: normalizeArabicWorker(data[i][8] || '').toLowerCase(),
            def: (data[i][5] || '').toLowerCase(),
            forms: (data[i][6] || '').toLowerCase(),
            syn: (data[i][5] || '').toLowerCase(),
            sit: (SITUATION_BY_WORD.get(swe) || []).join(' | '),
            sitWords: SITUATION_BY_WORD.has(swe) ? swe : ''
        };
    }
    return index;
}

// Merge the compact Lexin translation index ({rowId: "tr | tr"}) into the
// search index. Returns how many rows gained Lexin translations.
export function mergeLexinSearchIndex(
    index: SearchIndexEntry[], data: any[][], lexinSearch: Record<string, string>
): number {
    let merged = 0;
    for (let i = 0; i < data.length; i++) {
        const tr = lexinSearch[String(data[i][0])];
        if (tr) {
            index[i].lx = normalizeArabicWorker(tr).toLowerCase();
            index[i].roots = (index[i].roots + ' ' + arabicRootKeysOf([tr])).trim();
            merged++;
        }
    }
    return merged;
}

export function mergeLexinRefsIndex(
    index: SearchIndexEntry[], data: any[][], refs: Record<string, string>
): number {
    let merged = 0;
    for (let i = 0; i < data.length; i++) {
        const ref = refs[String(data[i][0])];
        if (ref) {
            index[i].syn = (index[i].syn + ' | ' + ref.toLowerCase()).trim();
            merged++;
        }
    }
    return merged;
}

self.onmessage = (e: MessageEvent) => {
    try {
        const { type, payload } = e.data;

        if (type === 'INIT_DATA') {
            // Payload is the rows array, or { data, lexinSearchUrl }.
            const data = (Array.isArray(payload) ? payload : payload.data) as any[][];
            const lexinSearchUrl = Array.isArray(payload) ? '' : (payload.lexinSearchUrl || '');
            const lexinRefsUrl = Array.isArray(payload) ? '' : (payload.lexinRefsUrl || '');
            (self as any).dictionaryData = data;

            console.log('[SearchWorker] Building optimized index and Trie for ' + data.length + ' words');
            optimizedIndex = buildSearchIndex(data);
            for (let i = 0; i < data.length; i++) {
                if (optimizedIndex[i].s) swedishTrie.insert(optimizedIndex[i].s, i);
            }

            self.postMessage({ type: 'DATA_LOADED' });

            // Lexin translations load lazily and never block search: the
            // compact index (~1.4 MB, ~0.4 MB gzipped) is fetched in the
            // worker after startup, cached by the service worker for
            // offline use, and bundled in the native app. If it cannot
            // load (first run offline), search simply continues with the
            // short + extended Arabic fields.
            if (lexinSearchUrl && typeof fetch === 'function') {
                fetch(lexinSearchUrl)
                    .then(r => (r.ok ? r.json() : null))
                    .then(doc => {
                        if (!doc) return;
                        const merged = mergeLexinSearchIndex(optimizedIndex, data, doc);
                        console.log('[SearchWorker] Lexin translations indexed for ' + merged + ' rows');
                        self.postMessage({ type: 'LEXIN_SEARCH_LOADED' });
                    })
                    .catch(() => { /* offline first run: keep searching without Lexin tr */ });
            }
            if (lexinRefsUrl && typeof fetch === 'function') {
                fetch(lexinRefsUrl)
                    .then(r => (r.ok ? r.json() : null))
                    .then(doc => {
                        if (!doc) return;
                        const merged = mergeLexinRefsIndex(optimizedIndex, data, doc);
                        console.log('[SearchWorker] Lexin antonyms indexed for ' + merged + ' rows');
                        self.postMessage({ type: 'LEXIN_REFS_LOADED' });
                    })
                    .catch(() => { /* offline first run: synonyms still search the definition */ });
            }
        } else if (type === 'SEARCH') {
            const { options, favIds } = payload;
            const data = (self as any).dictionaryData || [];
            
            if (data.length === 0) {
                 self.postMessage({ type: 'SEARCH_RESULT', payload: { results: [], stats: { total: 0, types: {} } } });
                 return;
            }

            if (!optimizedIndex || optimizedIndex.length !== data.length) {
                optimizedIndex = buildSearchIndex(data);
            }

            const results = searchWithStats(data, options, favIds);
            self.postMessage({ type: 'SEARCH_RESULT', payload: results });
        }
    } catch (error: any) {
        console.error('Worker Search Error:', error);
        self.postMessage({ type: 'ERROR', payload: error.message });
    }
};

export interface SearchFields { swedish: boolean; definition: boolean; forms: boolean; arabic: boolean; example: boolean; root: boolean; synonyms: boolean; compound: boolean; phrase: boolean; dialect: boolean; islamic: boolean; situations: boolean }
export const ALL_SEARCH_FIELDS: SearchFields = { swedish: true, definition: true, forms: true, arabic: true, example: true, root: true, synonyms: true, compound: true, phrase: true, dialect: true, islamic: true, situations: true };
export function calculateScore(query: string, item: SearchIndexEntry, fields: SearchFields = ALL_SEARCH_FIELDS): number {
    let score = 0;
    const q = query;
    const s = item.s;
    const a = item.a;
    const ps = item.ps;
    const ar = item.ar;

    // حقول البحث الاثنا عشر (3.4.2): إطفاء حقل يخفي نتائجه فعلاً
    const svOn = fields.swedish, arOn = fields.arabic;
    // 1. Exact match (highest priority)
    if ((svOn && s === q) || (arOn && a === q)) score += 1000;
    
    // 1ب. طيّ الحروف السويدية (3.4.5): forsta تجد förstå مباشرة عند
    // تطابق الطيّ å/ä/ö، بدرجة تحت المطابقة الحرفية الكاملة وفوق البادئة،
    // فلا يحتاج الكاتب بلا حروف سويدية إلى خطوة «Menade du?» إضافية.
    else if (svOn && q.length >= 3 && !/[\u0621-\u064A]/.test(q) && swedishFold(s) === swedishFold(q)) score += 980;

    // 2. Starts with (ومطويّة الحروف أيضاً: oversatt تجد översättning)
    else if ((svOn && (s.startsWith(q) || (q.length >= 3 && swedishFold(s).startsWith(swedishFold(q))))) || (arOn && a.startsWith(q))) score += 500;
    
    // 3. Word boundary match
    else if ((svOn && s.includes(' ' + q)) || (arOn && a.includes(' ' + q))) score += 300;
    
    // 4. Arabic Root Match
    else if (fields.root && q.match(/[أ-ي]/) && q.length === 3 && ar === q) score += 200;

    // 5. Contains
    else if ((svOn && s.includes(q)) || (arOn && a.includes(q))) score += 100;

    const tokenHit = (text: string): number => {
        if (!text || !q) return 0;
        const toks = text.split(/[^a-zåäöé\u0621-\u064A0-9-]+/).filter(Boolean);
        if (toks.includes(q)) return 2;
        if (q.length >= 3 && toks.some(tok => tok.startsWith(q))) return 1;
        return 0;
    };
    if (fields.forms) {
        const h = tokenHit(item.forms || '');
        if (h === 2) score = Math.max(score, 650);
        else if (h === 1) score = Math.max(score, 450);
    }
    if (fields.definition && item.def) {
        if (item.def === q) score = Math.max(score, 420);
        else if (tokenHit(item.def) === 2) score = Math.max(score, 350);
        else if (q.length >= 3 && item.def.includes(q)) score = Math.max(score, 180);
    }
    if (fields.synonyms && item.syn) {
        if (tokenHit(item.syn) === 2) score = Math.max(score, 340);
        else if (q.length >= 3 && item.syn.includes(q)) score = Math.max(score, 170);
    }
    if (fields.example && (item.ex || item.exa)) {
        if (tokenHit(item.ex) === 2 || tokenHit(item.exa) === 2) score = Math.max(score, 220);
        else if (q.length >= 3 && (item.ex.includes(q) || item.exa.includes(q))) score = Math.max(score, 120);
    }
    if (fields.situations && item.sit) {
        const titles = item.sit.split(' | ');
        if (titles.includes(q)) score = Math.max(score, 800);
        else if (q.length >= 3 && titles.some(title => title.includes(q))) score = Math.max(score, 600);
        else if (item.sitWords === q) score = Math.max(score, 650);
    }

    // Phonetic match (Fallback for Swedish)
    if (svOn && score < 300 && !q.match(/[أ-ي]/)) {
        const queryPhonetic = getSwedishPhonetic(q);
        if (ps === queryPhonetic) score = Math.max(score, 250);
        else if (ps.startsWith(queryPhonetic)) score = Math.max(score, 150);
    }

    // Length penalty
    score -= (s.length * 2);

    return score;
}

// Secondary Arabic match on the extended meaning (x) and Lexin extra
// translations (lx). Segment-aware (" | "-joined synonyms): exact segment
// beats word-boundary/prefix beats contains, and the extended field beats
// Lexin tr. The caller scales this into a band below every primary
// (headword/short-Arabic) match, so a secondary hit can never outrank a
// short-meaning hit. Arabic queries only, at least 2 characters, and
// contains-matching needs 3+ so short queries do not flood results.
export function secondaryArabicScore(query: string, item: SearchIndexEntry): number {
    const q = query;
    if (q.length < 2 || !/[أ-ي]/.test(q)) return 0;
    const segmentScore = (text: string, exact: number, boundary: number, contains: number): number => {
        if (!text) return 0;
        if (text === q || text.startsWith(q + ' |') || text.endsWith(' | ' + q)
            || text.includes(' | ' + q + ' |')) return exact;
        if (text.startsWith(q) || text.includes(' ' + q) || text.includes('| ' + q)) return boundary;
        if (q.length >= 3 && text.includes(q)) return contains;
        return 0;
    };
    return Math.max(
        segmentScore(item.x, 90, 70, 50),
        segmentScore(item.lx, 85, 65, 45)
    );
}


// «هل تقصد؟» (3.2.1): عند بحث عربي بلا نتائج نقترح أقرب كلمات عربية
// موجودة فعلاً في البيانات (قصيرة أو موسعة أو Lexin) بمسافة تحرير صغيرة
// أو جذر/بادئة مشتركة، بدل شاشة فارغة. مثال محمد: استلهام موجودة في
// المعنى الموسع لـInspiration، وخطأ حرف واحد فيها يقترحها.
export function arabicSuggestions(query: string, data: any[][], index: SearchIndexEntry[], limit = 5): string[] {
    const q = normalizeArabicWorker(query.trim().toLowerCase());
    if (q.length < 3 || !/[أ-ي]/.test(q)) return [];
    const qPhon = arabicPhoneticKey(q);
    const best = new Map<string, number>();
    const consider = (raw: string) => {
        for (const seg of (raw || '').split('|')) {
            const term = seg.trim();
            if (!term || term.includes(' ') || term.length < 3) continue;
            const n = normalizeArabicWorker(term.toLowerCase());
            if (n === q) continue;
            const d = levenshtein(q, n);
            const maxD = q.length >= 6 ? 2 : 1;
            let score = -1;
            if (d <= maxD) score = 100 - d * 20 - Math.abs(n.length - q.length);
            // صوت عربي (3.2.3): اصتلهام تقترح استلهام، وقط/قت ونحوها
            else if (arabicPhoneticKey(n) === qPhon) score = 75;
            else if (levenshtein(qPhon, arabicPhoneticKey(n)) <= 1) score = 55;
            else if (n.startsWith(q.slice(0, 4)) || q.startsWith(n.slice(0, 4))) score = 40;
            if (score > (best.get(term) ?? -1)) best.set(term, score);
        }
    };
    for (let i = 0; i < data.length; i++) {
        consider(data[i][3] || '');
        consider(data[i][4] || '');
        if (index[i]?.lx) consider(index[i].lx);
    }
    return [...best.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(e => e[0]);
}



// «Menade du?» للسويدية (3.2.2): عند بحث سويدي بلا نتائج نقترح أقرب
// كلمات سويدية موجودة فعلاً بمسافة تحرير صغيرة أو صوت سويدي مطابق
// أو بادئة مشتركة، أزراراً تبحث بضغطة كالعربية.
// طيّ الحروف السويدية الخاصة (3.2.4): å/ä تُكتب a وö تُكتب o
// على لوحات بلا حروف سويدية، فforsta يجب أن تقترح förstå أولاً.
export function swedishFold(word: string): string {
    return (word || '').toLowerCase().replace(/[åä]/g, 'a').replace(/ö/g, 'o').replace(/é/g, 'e');
}

export function swedishSuggestions(query: string, data: any[][], limit = 5): string[] {
    const q = query.trim().toLowerCase();
    const qFold = swedishFold(q);
    if (q.length < 3 || /[\u0621-\u064A]/.test(q) || !/[a-zåäö]/.test(q)) return [];
    const qPhon = getSwedishPhonetic(q);
    const best = new Map<string, number>();
    for (let i = 0; i < data.length; i++) {
        const term = (data[i][2] || '').trim();
        const n = term.toLowerCase();
        if (!term || term.includes(' ') || n.length < 3 || n === q) continue;
        if (Math.abs(n.length - q.length) > 2 && !n.startsWith(q.slice(0, 4))) continue;
        const d = levenshtein(q, n);
        const maxD = q.length >= 6 ? 2 : 1;
        let score = -1;
        if (swedishFold(n) === qFold) score = 95;
        else if (d <= maxD) score = 100 - d * 20; // 3.6.1 بلا عقوبة طول فلا تتأخر Mumie
        else if (levenshtein(qFold, swedishFold(n)) <= 1) score = 70;
        else if (getSwedishPhonetic(n) === qPhon) score = 50; // 3.6.1: الصوت وحده لا يسبق مسافة تحرير 2 فتتصدر Mumie
        else if (n.startsWith(q.slice(0, 4)) || q.startsWith(n.slice(0, 4))) score = 40;
        if (score > (best.get(term) ?? -1)) best.set(term, score);
    }
    // 3.6.1: عند تعادل الدرجة تتصدر الكلمة بنفس الحرف الأول وأطول بادئة
    // مشتركة، فبحث Mummia يقترح Mumie مومياء في المقدمة لا Kummin.
    const pref = (n: string) => { let i = 0; while (i < q.length && i < n.length && q[i] === n[i]) i++; return i; };
    return [...best.entries()].sort((a, b) => b[1] - a[1]
        || ((b[0].toLowerCase()[0] === q[0] ? 1 : 0) - (a[0].toLowerCase()[0] === q[0] ? 1 : 0))
        || pref(b[0].toLowerCase()) - pref(a[0].toLowerCase())).slice(0, limit).map(e => e[0]);
}

// محرك تفكيك المركّبات السويدية (3.4.1): عند غياب الكلمة كاملة يُقسَّم
// الاستعلام لأجزاء موجودة فعلاً في القاموس، مع حرف الربط s وحذف الحرف
// الأخير أحياناً (skola→skol, arbete→arbets)، جزأين حتى خمسة، مرتبة
// بالأقل أجزاءً ثم الأطول أقصر جزء، بلا اختراع معنى للمركبة كلها.
export function decomposeSwedishCompound(query: string, headwords: Map<string, any[]>): any[][] | null {
    const q = (query || '').trim().toLowerCase();
    if (!/^[a-zåäöé-]+$/.test(q) || q.length < 7 || headwords.has(q)) return null;
    const partRow = (seg: string): any[] | null => {
        if (seg.length < 3) return null;
        const direct = headwords.get(seg);
        if (direct) return direct;
        if (seg.endsWith('s') && seg.length > 3) {
            const base = headwords.get(seg.slice(0, -1));
            if (base) return base;
            // حذف الحرف الأخير + s: arbets ← arbete
            for (const v of ['e', 'a']) {
                const r = headwords.get(seg.slice(0, -1) + v);
                if (r) return r;
            }
        }
        // حذف الحرف الأخير: skol ← skola، förskol ← förskola
        for (const v of ['a', 'e']) {
            const r = headwords.get(seg + v);
            if (r) return r;
        }
        return null;
    };
    // 3.4.4: حتى خمسة أجزاء (أربعة فأكثر للمركّبات الطويلة)، والأقل
    // أجزاءً يسبق دائماً فلا تتغير نتائج الجزأين والثلاثة المعتمدة.
    const splits: Array<{ rows: any[][]; minLen: number }> = [];
    const walk = (pos: number, rows: any[][], minLen: number) => {
        if (rows.length >= 2 && pos === q.length) { splits.push({ rows: [...rows], minLen }); return; }
        if (rows.length >= 5 || pos >= q.length) return;
        for (let end = pos + 3; end <= q.length; end++) {
            if (q.length - end > 0 && q.length - end < 3) continue;
            const row = partRow(q.slice(pos, end));
            if (row) walk(end, [...rows, row], Math.min(minLen, end - pos));
        }
    };
    walk(0, [], q.length);
    if (!splits.length) return null;
    splits.sort((x, y) => x.rows.length - y.rows.length || y.minLen - x.minLen);
    return splits[0].rows;
}

export function searchWithStats(data: any[][], options: any, favIdsList: string[] = [], indexOverride?: SearchIndexEntry[]): SearchResultWithStats {
    const activeIndex = indexOverride || optimizedIndex;
    const { query, mode, type, sort } = options;
    const fields: SearchFields = { ...ALL_SEARCH_FIELDS, ...(options.fields || {}) };
    const normalizedQuery = normalizeArabicWorker(query.trim().toLowerCase());
    const queryRootKey = normalizedQuery.length >= 4 ? arabicRootKey(normalizedQuery) : '';
    
    // Query Expansion
    const stems = normalizedQuery ? stemSwedish(normalizedQuery) : [];
    
    const stats: SearchStats = {
        total: 0,
        types: {}
    };
    
    const isBrowsing = mode === 'favorites' || type !== 'all';
    const hasQuery = !!normalizedQuery;
    const favSet = mode === 'favorites' ? new Set(favIdsList) : null;

    const phraseTokens = normalizedQuery.includes(' ') ? normalizedQuery.split(/\s+/).filter(t => t.length >= 2) : [];
    // ترتيب المواقف (3.4.3): عنوان قائمة مطابق كاملاً يرفع كلماتها
    // بترتيب القائمة فوق مطابقة عبارة جزئية مثل Hos لعند الطبيب.
    const situationBoost = new Map<string, number>();
    if (fields.situations && normalizedQuery) {
        for (const sit of SITUATIONS) {
            const titles = [normalizeArabicWorker(sit.ar).toLowerCase(), sit.sv.toLowerCase()];
            if (titles.includes(normalizedQuery)) {
                sit.words.forEach((w, pos) => situationBoost.set(w.toLowerCase(), Math.max(situationBoost.get(w.toLowerCase()) || 0, 1850 - pos * 10)));
            }
        }
    }
    let allMatches: { row: any[], score: number, phrase?: boolean }[] = [];

    const len = data.length;
    for (let i = 0; i < len; i++) {
        const row = data[i];
        const idx = activeIndex[i];
        
        if (favSet && !favSet.has(row[0].toString())) continue;

        let matchScore = 0;
        let phraseMatch = false;
        if (hasQuery && phraseTokens.length >= 2) {
            // بحث عبارات (3.3.7): العبارة الكاملة أولاً من البيانات نفسها
            // (عنوان أو جملة مثال بترجمتها أو تعريف)، ثم كلماتها منفردة.
            const q = normalizedQuery;
            if (fields.phrase && (idx.s === q || idx.a === q)) { matchScore = 2000; phraseMatch = true; }
            else if (fields.phrase && (idx.s.startsWith(q + ' ') || idx.a.startsWith(q + ' '))) { matchScore = 1900; phraseMatch = true; }
            else if (fields.phrase && (idx.ex.includes(q) || idx.exa.includes(q))) { matchScore = 1500; phraseMatch = true; }
            else if (fields.phrase && (idx.def.includes(q) || idx.x.includes(q))) { matchScore = 1400; phraseMatch = true; }
            else if (fields.phrase && phraseTokens.every(tok => (' ' + idx.s + ' ' + idx.ex + ' ' + idx.def + ' ').includes(' ' + tok + ' ') || idx.s === tok)) { matchScore = 1300; phraseMatch = true; }
            else {
                let best = 0;
                for (const tok of phraseTokens) best = Math.max(best, calculateScore(tok, idx, fields));
                if (best > 0) matchScore = 300 + Math.min(best, 600);
                // كلمات العبارة معاً (3.5.4): الكلمة المفردة المطابقة تماماً
                // لإحدى كلمات العبارة تتصدر بعد العبارة الكاملة.
                if ((fields.swedish && phraseTokens.includes(idx.s)) || (fields.arabic && phraseTokens.includes(idx.a))) matchScore = Math.max(matchScore, 1200 - Math.max(0, phraseTokens.indexOf(idx.s)) * 10);
            }
            const sitBoost = situationBoost.get(idx.s) || 0;
            if (sitBoost > matchScore) matchScore = sitBoost;
        } else if (hasQuery) {
            matchScore = calculateScore(normalizedQuery, idx, fields);
            
            // Query Expansion Match (if no direct match or low score)
            if (fields.swedish && matchScore < 500) {
                for (const stem of stems) {
                    if (idx.s === stem || idx.s.startsWith(stem)) {
                        matchScore = Math.max(matchScore, 400); 
                        break;
                    }
                }
            }

            // بحث الجمع (3.3.9): متضامنون/متضامنين تُجرَّد لاحقتهما إلى
            // متضامن وتُطابَق بدرجة تحت المطابقة الكاملة وفوق الموسع.
            // الأصل يجب أن يكون كلمة كاملة في الترجمة حتى لا يكسر
            // التجريد بحثاً قائماً (استلهان/مستلهم لا يُجرَّدان لنتائج زائفة)،
            // ومعلمتان/معلمات تُجرَّبان بصيغة معلمة أيضاً (3.4.0).
            if (fields.arabic) {
                const toks = (idx.a || '').split(/[^\u0621-\u064A]+/);
                stripArabicSuffixVariants(normalizedQuery).forEach((stripped, vi) => {
                    if (stripped === normalizedQuery || stripped.length < 3) return;
                    if (!toks.some(tok => tok === stripped || tok === 'ال' + stripped)) return;
                    const sScore = calculateScore(stripped, idx, fields);
                    if (sScore > 0) matchScore = Math.max(matchScore, Math.min(900, sScore * (0.9 - vi * 0.05))); // 3.4.1: الأصل كلمة كاملة فوق البادئة وتحت المطابقة الكاملة، والأولى أعلى من بدائلها
                });
            }

            if (matchScore <= 0) {
                // Extended/Lexin Arabic match, scaled into 0.5-9 so it
                // ranks below every primary match (and below typo hits).
                const secondary = fields.arabic ? secondaryArabicScore(normalizedQuery, idx) : 0;
                if (secondary > 0) matchScore = secondary / 10;
            }

            if (fields.root && matchScore <= 0 && queryRootKey && idx.roots
                && (' ' + idx.roots + ' ').includes(' ' + queryRootKey + ' ')) {
                // جذر عربي مشترك (3.2.2): استلهم/مستلهم يصلان إلهام،
                // بدرجة تحت الموسع وفوق الخطأ الإملائي.
                matchScore = 3;
            }

            if (fields.swedish && matchScore <= 0 && normalizedQuery.length > 3) {
                // Typo tolerance (3.6.1): مسافة 2 للكلمات الطويلة نتائج
                // قريبة تملأ الشاشة، فبحث Mummia يجد Mumie مومياء أيضاً
                // لا Mumma مشروب بيرة وحدها.
                const dist = levenshtein(normalizedQuery, idx.s);
                // 3.6.2 ترتيب القريبة بالأقرب: درجة متدرجة بمسافة التحرير
                // وفرق الطول والبادئة المشتركة، فلا تتساوى كل القريبة.
                let pref362 = 0; while (pref362 < normalizedQuery.length && pref362 < idx.s.length && normalizedQuery[pref362] === idx.s[pref362]) pref362++;
                if (dist <= 1) matchScore = 50 + pref362 - Math.abs(idx.s.length - normalizedQuery.length);
                else if (dist <= 2 && normalizedQuery.length >= 6) matchScore = 40 + pref362 - Math.abs(idx.s.length - normalizedQuery.length);
            }
        } else {
            matchScore = 1;
        }

        if (matchScore <= 0) continue;

        const rawType = (row[1] || '').toLowerCase();

        // Faceted Stats
        const isSubst = rawType.includes('subst') || rawType === 'noun';
        const isVerb = rawType.includes('verb');
        const isAdj = rawType.includes('adj');
        
        if (isSubst) stats.types['subst'] = (stats.types['subst'] || 0) + 1;
        if (isVerb) stats.types['verb'] = (stats.types['verb'] || 0) + 1;
        if (isAdj) stats.types['adj'] = (stats.types['adj'] || 0) + 1;
        
        if (rawType.includes('fras') || rawType.includes('uttin') || rawType.includes('idiom')) 
            stats.types['fras'] = (stats.types['fras'] || 0) + 1;

        if (!hasQuery && !isBrowsing) continue;

        // Filter by Type (Multi-select support)
        if (type !== 'all') {
             const types = Array.isArray(type) ? type : [type];
             let matchesType = false;
             
             for (const t of types) {
                 if (t === 'subst' && isSubst) { matchesType = true; break; }
                 if (t === 'verb' && isVerb) { matchesType = true; break; }
                 if (t === 'adj' && isAdj) { matchesType = true; break; }
                 if (t === 'fras' && (rawType.includes('fras') || rawType.includes('uttin') || rawType.includes('idiom'))) { matchesType = true; break; }
             }
             
             if (!matchesType) continue;
        }

        allMatches.push({ row, score: matchScore, phrase: phraseMatch });
    }
    
    // Sort by Score (Relevance)
    allMatches.sort((a, b) => b.score - a.score);

    // إزالة بطاقات مكررة ظاهرياً: نفس الكلمة والترجمة بمعانٍ مختلفة في البيانات
    const seenCards = new Set<string>();
    for (let i = 0; i < allMatches.length; i++) {
        const key = `${(allMatches[i].row[2] || '').trim().toLowerCase()}|${(allMatches[i].row[3] || '').trim()}`;
        if (seenCards.has(key)) { allMatches.splice(i, 1); i--; }
        else seenCards.add(key);
    }
    // تفكيك مركّبة سويدية غائبة كاملة (3.4.1): أجزاؤها أولاً بشارة،
    // ولا يغيّر نتائج كلمة موجودة لأن المحرك يرفض الموجودة أصلاً.
    if (fields.compound && hasQuery && phraseTokens.length < 2 && !allMatches.some(m => m.score >= 900)) { // 3.4.5: مطابقة مطوية كاملة تسبق التفكيك فلا يبتلع forstar
        const headwords = new Map<string, any[]>();
        for (const r of data) {
            const k = String(r[2] || '').trim().toLowerCase();
            if (k && !k.includes(' ') && r[3] && !headwords.has(k)) headwords.set(k, r);
        }
        const parts = decomposeSwedishCompound(normalizedQuery, headwords);
        if (parts) {
            const partIds = new Set(parts.map(r => String(r[0])));
            allMatches = allMatches.filter(m => !partIds.has(String(m.row[0])));
            allMatches.unshift(...parts.map(row => ({ row, score: 950, phrase: false, compound: true } as any)));
        }
    }
    stats.total = allMatches.length;

    const MAX_RESULTS = 500;
    const slicedResults = allMatches.slice(0, MAX_RESULTS).map(m => ({
        id: m.row[0],
        type: m.row[1],
        swedish: m.row[2],
        arabic: m.row[3],
        forms: m.row[6],
        definition: m.row[5],
        example: m.row[7],
        gender: m.row[13],
        score: m.score,
        phraseMatch: !!m.phrase,
        compoundPart: !!(m as any).compound,
        rootLetters: arabicRootLettersOf(m.row)
    }));

    const phraseSuggestions = (phraseTokens.length >= 2 && mode !== 'favorites' && !slicedResults.some(r => r.phraseMatch))
        ? (() => { const out: string[] = []; const seen = new Set<string>();
            for (let i = 0; i < len && out.length < 5; i++) { const ex = activeIndex[i].ex;
                if (ex && phraseTokens.some(t => ex.includes(t))) { const seg = ex.split(/\s+/).slice(0, 3).join(' ');
                    if (seg && !seen.has(seg)) { seen.add(seg); out.push(seg); } } }
            return out; })() : [];
    // هل تقصد؟ (3.6.1): تظهر أيضاً عند نتائج ضعيفة بلا مطابقة قوية،
    // وتستبعد ما ظهر أصلاً بدرجة عالية فتتصدر Mumie عند بحث Mummia.
    const weak361 = !slicedResults.length || (slicedResults[0].score || 0) < 900;
    const shown361 = new Set(slicedResults.filter(r => (r.score || 0) >= 50).map(r => String(r.swedish || '').toLowerCase()));
    const suggestions = phraseSuggestions.length > 0 ? phraseSuggestions
        : weak361 && hasQuery && mode !== 'favorites'
        ? (/[\u0621-\u064A]/.test(normalizedQuery)
            ? arabicSuggestions(normalizedQuery, data, activeIndex)
            : swedishSuggestions(normalizedQuery, data)).filter(s => !shown361.has(s.toLowerCase())) : [];
    return { results: slicedResults, stats, suggestions };
}