# ما الجديد 3.4.3 — تجهيز فقط دون إرسال

## Svenska (sv)
Vid sökningen عند الطبيب står läkare och situationslistans ord först före delträffar som Hos. Träffantalet i sökrutan skymmer inte längre kort söktext som Led. Resultatkorten är nu en rad: svenskt ord och arabisk översättning bredvid varandra med typprick, högtalare och stjärna, så fler träffar syns utan slösad yta, och sortering och delning delar en lika rad.

## العربية (ar-SA)
في بحث عند الطبيب يتصدر läkare وكلمات قائمة المواقف بترتيبها فوق مطابقة جزئية مثل Hos. وعدّاد النتائج داخل حقل البحث لم يعد يحجب نصاً قصيراً مثل Led. وبطاقة النتيجة صارت سطراً واحداً: الكلمة السويدية وترجمتها العربية بجانبها ونقطة نوع الكلمة وزرا سماعة ونجمة، فتظهر نتائج أكثر بلا فراغ والترتيب والمشاركة صف واحد متساوٍ.
EOF
cat > asc_local.py <<'PYEOF'
#!/usr/bin/env python3
"""تشغيل asc_probe.py بمفتاح الفريق الشخصي القابل للحل من الماك.

يقرأ ~/.config/snabba-asc.json (key_path وissuer، صلاحيات 600)
ويمرر البيئة لasc_probe.py دون طباعة أي سر.
الاستعمال: python3 asc_local.py probe|profile|postupload
"""
import base64, json, os, subprocess, sys
cfg = json.load(open(os.path.expanduser("~/.config/snabba-asc.json")))
key_path = os.path.expanduser(cfg["key_path"])
key_id = os.path.basename(key_path).replace("AuthKey_", "").replace(".p8", "")
env = {**os.environ, "ISSUER": cfg["issuer"], "KEY_ID": key_id,
       "KEY_B64": base64.b64encode(open(key_path, "rb").read()).decode()}
sys.exit(subprocess.run([sys.executable, "asc_probe.py", *sys.argv[1:]], env=env).returncode)
PYEOF
