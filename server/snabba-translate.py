#!/usr/bin/env python3
"""SnabbaLexinet translation proxy (3.6.0).

Real internal translation without any exposed key and without payment:
upstream is the official free MyMemory API (translated.net). Google Cloud
Translation officially requires a billed API key, which Mohammed has not
approved, so it is not used and the UI says so honestly.
Cache + per-IP rate limit protect the free upstream quota.
"""
import json, os, re, sqlite3, time, urllib.parse, urllib.request
from collections import defaultdict, deque
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

PORT = 18801
DB = os.environ.get('SNABBA_TRANSLATE_DB', '/var/lib/snabba-translate/cache.db')
ALLOWED_ORIGINS = {
    'https://palai.cloud', 'capacitor://localhost', 'http://localhost',
    'https://localhost', 'ionic://localhost',
}
hits = defaultdict(deque)

os.makedirs(os.path.dirname(DB), exist_ok=True)
con = sqlite3.connect(DB, check_same_thread=False)
con.execute('CREATE TABLE IF NOT EXISTS cache (k TEXT PRIMARY KEY, v TEXT, ts INTEGER)')
con.commit()
import threading
lock = threading.Lock()

def cache_get(k):
    with lock:
        row = con.execute('SELECT v FROM cache WHERE k=?', (k,)).fetchone()
    return row[0] if row else None

def cache_put(k, v):
    with lock:
        con.execute('INSERT OR REPLACE INTO cache VALUES (?,?,?)', (k, v, int(time.time())))
        con.commit()

def rate_ok(ip):
    now = time.time()
    q = hits[ip]
    while q and q[0] < now - 3600:
        q.popleft()
    if len(q) >= 120:
        return False
    q.append(now)
    return True

def upstream(q, pair):
    url = 'https://api.mymemory.translated.net/get?' + urllib.parse.urlencode(
        {'q': q, 'langpair': pair})
    req = urllib.request.Request(url, headers={'User-Agent': 'SnabbaLexinet/3.6.0 (palai.cloud)'})
    with urllib.request.urlopen(req, timeout=12) as r:
        data = json.loads(r.read().decode('utf-8'))
    text = ((data.get('responseData') or {}).get('translatedText') or '').strip()
    if not text or data.get('quotaFinished'):
        raise RuntimeError('upstream quota or empty')
    # MyMemory sometimes echoes the query when it cannot translate.
    if text.lower() == q.strip().lower():
        raise RuntimeError('upstream echoed query')
    return text

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def cors(self):
        origin = self.headers.get('Origin', '')
        if origin in ALLOWED_ORIGINS or re.fullmatch(r'http://(127\.0\.0\.1|localhost)(:\d+)?', origin):
            self.send_header('Access-Control-Allow-Origin', origin)
            self.send_header('Vary', 'Origin')
        self.send_header('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def send_json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.cors()
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.cors()
        self.end_headers()

    def do_GET(self):
        if self.path.rstrip('/').endswith('health'):
            return self.send_json(200, {'ok': True, 'service': 'snabba-translate', 'version': '3.6.2'})
        return self.send_json(404, {'error': 'not found'})

    def do_POST(self):
        # 3.6.2 تجهيز ذكاء اصطناعي بسقف كلفة، بلا تفعيل ولا دفع:
        # مغلق افتراضياً ولا يُفتح إلا بمتغير بيئة على الخادم بعد
        # موافقة محمد الصريحة على الكلفة، وبسقف يومي صلب للطلبات.
        if self.path.rstrip('/').endswith('ai'):
            if os.environ.get('SNABBA_AI_ENABLED') != '1':
                return self.send_json(503, {'error': 'ai not enabled', 'prepared': True,
                    'daily_cap_requests': int(os.environ.get('SNABBA_AI_DAILY_CAP', '50')),
                    'note': 'requires Mohammed explicit cost approval'})
            return self.send_json(503, {'error': 'ai provider not configured'})

        try:
            n = int(self.headers.get('Content-Length') or 0)
            payload = json.loads(self.rfile.read(min(n, 4096)).decode('utf-8') or '{}')
        except Exception:
            return self.send_json(400, {'error': 'bad json'})
        q = re.sub(r'\s+', ' ', str(payload.get('q') or '')).strip()
        if not q or len(q) > 500:
            return self.send_json(400, {'error': 'empty or too long (max 500 chars)'})
        ip = (self.headers.get('X-Real-IP') or self.client_address[0])
        if not rate_ok(ip):
            return self.send_json(429, {'error': 'rate limit, try later'})
        is_ar = bool(re.search(r'[\u0621-\u064A]', q))
        pair = 'ar|sv' if is_ar else 'sv|ar'
        key = pair + '|' + q.lower()
        cached = cache_get(key)
        if cached:
            return self.send_json(200, {'translation': cached, 'source': 'cache', 'pair': pair})
        try:
            text = upstream(q, pair)
        except Exception as e:
            return self.send_json(502, {'error': 'translation upstream unavailable', 'detail': str(e)[:120]})
        cache_put(key, text)
        return self.send_json(200, {'translation': text, 'source': 'mymemory', 'pair': pair})

if __name__ == '__main__':
    ThreadingHTTPServer(('127.0.0.1', PORT), H).serve_forever()
