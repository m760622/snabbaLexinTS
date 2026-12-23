#!/usr/bin/env python3
"""مراقبة خفيفة لحالة SnabbaLexinet 3.4.6 بعد إطلاقها (3.4.7).
الكشف بسكريبت والحكم للوكيل: يفحص App Store Connect ويسكت عند عدم
التغيير (exit 0 بلا مخرجات صاخبة)، ويطبع CHANGED ويخرج 2 عند قبول/
رفض/طلب معلومات/أي تغيير حالة. الحالة السابقة في ملف STATE_FILE.
الاختبار الذاتي: python3 asc_review_watch.py --self-test
"""
import base64, json, os, subprocess, sys, time, urllib.request, urllib.error

APP = "1365181853"
WATCH_VERSION = os.environ.get("WATCH_VERSION", "3.4.6")
STATE_FILE = os.environ.get("STATE_FILE", os.path.expanduser("~/.local/state/snabba-review-state.json"))

def decide(old, new):
    """(changed, message) — صامت عند عدم التغيير."""
    if old is None:
        return False, f"BASELINE {new}"
    if old == new:
        return False, f"UNCHANGED {new}"
    return True, f"CHANGED {old} -> {new}"

def self_test():
    assert decide(None, "WAITING_FOR_REVIEW")[0] is False
    assert decide("WAITING_FOR_REVIEW", "WAITING_FOR_REVIEW") == (False, "UNCHANGED WAITING_FOR_REVIEW")
    for nxt in ["IN_REVIEW", "PENDING_DEVELOPER_RELEASE", "REJECTED", "METADATA_REJECTED"]:
        changed, msg = decide("WAITING_FOR_REVIEW", nxt)
        assert changed and nxt in msg, msg
    print("self-test ok: silent on unchanged, wakes on change")
    return 0

def token():
    # يقرأ مفتاح الماك المحلي مباشرة دون كتابة أي ملف مفتاح (درس 3.4.5)
    if os.environ.get("ISSUER") and os.environ.get("KEY_ID"):
        issuer, key_id = os.environ["ISSUER"], os.environ["KEY_ID"]
        key_path = os.path.expanduser(f"~/.appstoreconnect/private_keys/AuthKey_{key_id}.p8")
    else:
        cfg = json.load(open(os.path.expanduser("~/.config/snabba-asc.json")))
        issuer = cfg["issuer"]; key_path = os.path.expanduser(cfg["key_path"])
        key_id = os.path.basename(key_path).replace("AuthKey_", "").replace(".p8", "")
    b64u = lambda b: base64.urlsafe_b64encode(b).rstrip(b"=").decode()
    header = b64u(json.dumps({"alg": "ES256", "kid": key_id, "typ": "JWT"}).encode())
    payload = b64u(json.dumps({"iss": issuer, "iat": int(time.time()),
        "exp": int(time.time()) + 1200, "aud": "appstoreconnect-v1"}).encode())
    msg = f"{header}.{payload}".encode()
    sig = subprocess.run(["openssl", "dgst", "-sha256", "-sign", key_path],
                         input=msg, capture_output=True, check=True).stdout
    i = 2
    if sig[1] & 0x80: i += sig[1] & 0x7f
    rl = sig[i + 1]; r = sig[i + 2:i + 2 + rl].lstrip(b"\0").rjust(32, b"\0"); i += 2 + rl
    sl = sig[i + 1]; s = sig[i + 2:i + 2 + sl].lstrip(b"\0").rjust(32, b"\0")
    return f"{header}.{payload}.{b64u(r + s)}"

def fetch_state(tok):
    req = urllib.request.Request(
        f"https://api.appstoreconnect.apple.com/v1/apps/{APP}/appStoreVersions?limit=10",
        headers={"Authorization": f"Bearer {tok}"})
    with urllib.request.urlopen(req) as resp:
        data = json.loads(resp.read())
    for v in data.get("data", []):
        a = v["attributes"]
        if a.get("versionString") == WATCH_VERSION:
            return a.get("appStoreState") or a.get("state") or "UNKNOWN"
    return "VERSION_NOT_FOUND"

def main():
    if "--self-test" in sys.argv:
        return self_test()
    state = fetch_state(token())
    old = None
    if os.path.exists(STATE_FILE):
        prev = json.load(open(STATE_FILE))
        if prev.get("version") == WATCH_VERSION:
            old = prev.get("state")
    changed, msg = decide(old, state)
    os.makedirs(os.path.dirname(STATE_FILE), exist_ok=True)
    json.dump({"version": WATCH_VERSION, "state": state}, open(STATE_FILE, "w"))
    if changed or "--quiet" not in sys.argv: print(msg)
    if changed and "--notify" in sys.argv:
        subprocess.run(["osascript", "-e",
            f'display notification "{msg}" with title "SnabbaLexinet {WATCH_VERSION}"'],
            capture_output=True)
    if os.environ.get("GITHUB_OUTPUT"):
        with open(os.environ["GITHUB_OUTPUT"], "a") as f:
            f.write(f"changed={'true' if changed else 'false'}\nstate={state}\nmessage={msg}\n")
    return 2 if changed else 0

if __name__ == "__main__":
    sys.exit(main())
