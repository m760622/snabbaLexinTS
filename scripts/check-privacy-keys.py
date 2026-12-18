#!/usr/bin/env python3
"""حارس مفاتيح الخصوصية: يفشل إن استعمل الكود قدرة دون وصف خصوصية في Info.plist.
وُلد بعد انهيار فريقي 1.5.3 (فتح الكاميرا دون NSCameraUsageDescription فقتل النظام التطبيق).
يفحص الكود الأصلي وكود الويب المعروض داخل التطبيق، ويقابل كل قدرة بمفتاحها.
مربوط بمسار نشر الشاشة (scripts/release.js) وباختبارها الكامل (test/run-test.sh)
وببناء التطبيق، فأي قدرة ويب جديدة بلا وصف مقابل توقف النشر قبل وصولها لهاتف محمد.
الاستعمال: check-privacy-keys.py [--plist PATH] [--scan DIR ...]"""
import argparse, os, plistlib, re, sys
from pathlib import Path

SCRIPT_DIR = Path(__file__).resolve().parent
SCAN_EXT = {".swift", ".js", ".ts", ".tsx", ".html"}

# قدرة -> (أنماط الاستعمال في الكود, مجموعات مفاتيح: يكفي مفتاح واحد من كل مجموعة)
CAPABILITIES = [
    ("بصمة الوجه", [r"LAContext", r"evaluatePolicy"], [["NSFaceIDUsageDescription"]]),
    ("الميكروفون", [r"getUserMedia\(\{\s*audio", r"getUserMedia\(\{[^}]*audio\s*:\s*true", r"MediaRecorder", r"setCategory\(\.(record|playAndRecord)", r"AVAudioRecorder"], [["NSMicrophoneUsageDescription"]]),
    ("التعرف على الكلام (الإملاء)", [r"SpeechRecognition", r"SFSpeechRecognizer"], [["NSSpeechRecognitionUsageDescription"]]),
    ("الكاميرا والصور (منتقي الملفات)", [r'type="file"[^>]*accept="image', r"UIImagePickerController", r"PHPickerViewController", r"AVCaptureDevice", r"getUserMedia\(\{[^}]*video\s*:\s*true"], [["NSCameraUsageDescription"], ["NSPhotoLibraryUsageDescription"]]),
    ("الموقع", [r"CLLocationManager", r"navigator\.geolocation"], [["NSLocationWhenInUseUsageDescription", "NSLocationAlwaysAndWhenInUseUsageDescription"]]),
    ("جهات الاتصال", [r"CNContactStore"], [["NSContactsUsageDescription"]]),
    ("التقويم", [r"EKEventStore"], [["NSCalendarsUsageDescription", "NSCalendarsFullAccessUsageDescription"]]),
    ("الصحة", [r"HKHealthStore"], [["NSHealthShareUsageDescription"]]),
    ("البلوتوث", [r"CBCentralManager"], [["NSBluetoothAlwaysUsageDescription"]]),
    ("الحركة", [r"CMMotionManager"], [["NSMotionUsageDescription"]]),
    ("مكتبة الوسائط", [r"MPMediaLibrary"], [["NSAppleMusicUsageDescription"]]),
]

def default_plist():
    env = os.environ.get("FARIQI_INFO_PLIST")
    candidates = [env] if env else []
    candidates += [
        SCRIPT_DIR / "../ios/App/App/Info.plist",                       # app/scripts في المستودع
        SCRIPT_DIR / "../../app/ios/App/App/Info.plist",                # server/scripts في المستودع
        SCRIPT_DIR / "../../muse-team-repo/app/ios/App/App/Info.plist", # مجلد الشاشة بجانب المستودع
        Path.home() / "workspace/muse-team-repo/app/ios/App/App/Info.plist",
        Path.home() / "Developer/muse-team-repo/app/ios/App/App/Info.plist",
    ]
    for c in candidates:
        if c and Path(c).exists():
            return Path(c)
    return None

def default_scan_dirs():
    candidates = [
        SCRIPT_DIR / "../public",                 # شاشة الخادم
        SCRIPT_DIR / "../../server/public",       # من app/scripts
        SCRIPT_DIR / "../../app/www",
        SCRIPT_DIR / "../www",
        SCRIPT_DIR / "../../app/ios/App/App",
        SCRIPT_DIR / "../ios/App/App",
    ]
    seen, out = set(), []
    for c in candidates:
        r = c.resolve()
        if r.exists() and r not in seen:
            seen.add(r); out.append(r)
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--plist")
    ap.add_argument("--scan", nargs="*", default=None)
    args = ap.parse_args()
    plist_path = Path(args.plist) if args.plist else default_plist()
    scan_dirs = [Path(d) for d in args.scan] if args.scan else default_scan_dirs()
    corpus = {}
    for d in scan_dirs:
        if not d.exists():
            continue
        for p in d.rglob("*"):
            if p.suffix in SCAN_EXT and "node_modules" not in p.parts:
                corpus[p] = p.read_text(encoding="utf-8", errors="ignore")
    used = {}
    for name, patterns, groups in CAPABILITIES:
        hits = sorted({str(p) for p, t in corpus.items()
                       if any(re.search(pat, t) for pat in patterns)})
        if hits:
            used[name] = (hits, groups)
    if not used:
        print("ok: privacy keys guard — لا قدرات حساسة مستعملة")
        return 0
    if plist_path is None or not plist_path.exists():
        print("فشل حارس مفاتيح الخصوصية: قدرات مستعملة "
              f"({'، '.join(used)}) لكن Info.plist غير موجود للتحقق من أوصافها")
        return 1
    with open(plist_path, "rb") as f:
        plist = plistlib.load(f)
    failures = []
    for name, (hits, groups) in used.items():
        for group in groups:
            if not any(str(plist.get(k) or "").strip() for k in group):
                failures.append(f"قدرة «{name}» مستعملة في {', '.join(hits)} "
                                f"لكن {' أو '.join(group)} غائب أو فارغ في Info.plist")
    if failures:
        print("فشل حارس مفاتيح الخصوصية:")
        for f_ in failures:
            print(" -", f_)
        return 1
    print(f"ok: privacy keys guard — {len(used)} قدرات مستعملة وكل أوصافها موجودة: {'، '.join(used)}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
