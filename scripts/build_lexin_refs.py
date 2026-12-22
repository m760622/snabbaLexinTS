#!/usr/bin/env python3
"""يبني فهرس مرادفات/أضداد مضغوطاً للبحث من lexin-extra.json (Lexin/Isof CC BY 4.0).
المخرج public/data/lexin-refs.json: {rowId: "antonym/compare ..."} يقرأه عامل البحث كسولاً."""
import json, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
extra = json.loads((root / 'public/data/lexin-extra.json').read_text())['entries']
out = {}
for row_id, entry in extra.items():
    vals = []
    for typ, val in entry.get('ref') or []:
        if typ in ('antonym', 'compare') and val:
            vals.append(str(val))
    for sense in entry.get('senses') or []:
        for typ, val in sense.get('ref') or []:
            if typ in ('antonym', 'compare') and val:
                vals.append(str(val))
    vals = sorted(set(vals))
    if vals:
        out[row_id] = ' | '.join(vals)
(root / 'public/data/lexin-refs.json').write_text(json.dumps(out, ensure_ascii=False, separators=(',', ':')))
print('lexin refs rows', len(out))
