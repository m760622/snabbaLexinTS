#!/usr/bin/env python3
"""تشغيل asc_probe.py بمفتاح الفريق الشخصي القابل للحل من الماك.
يقرأ ~/.config/snabba-asc.json (key_path وissuer، صلاحيات 600)
ويمرر البيئة دون طباعة أي سر. الاستعمال: python3 asc_local.py probe|profile|postupload
"""
import json, os, subprocess, sys
cfg = json.load(open(os.path.expanduser("~/.config/snabba-asc.json")))
key_path = os.path.expanduser(cfg["key_path"])
key_id = os.path.basename(key_path).replace("AuthKey_", "").replace(".p8", "")
# لا تمرير محتوى المفتاح ولا إعادة كتابته: asc_probe يقرأ الملف المحلي مباشرة
env = {**os.environ, "ISSUER": cfg["issuer"], "KEY_ID": key_id}
sys.exit(subprocess.run([sys.executable, "asc_probe.py", *sys.argv[1:]], env=env).returncode)
