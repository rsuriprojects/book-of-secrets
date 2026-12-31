#!/usr/bin/env python3
"""lock:   source.json -> puzzles.js (hints and solutions scrambled) and a new version stamp
   unlock: puzzles.js -> source.json, to edit or add puzzles. source.json is never uploaded."""
import base64, hashlib, json, pathlib, re, sys
R=pathlib.Path(__file__).resolve().parent.parent; K=b"the first lock"
x=lambda b: bytes(c^K[i%len(K)] for i,c in enumerate(b))
P=R/"puzzles.js"; S=R/"source.json"
if sys.argv[1]=="unlock":
    d=json.loads(P.read_text()[len("window.PAGES="):-2])
    for p in d: p["secret"]=json.loads(x(base64.b64decode(p["secret"])))
    S.write_text(json.dumps(d,ensure_ascii=False,indent=1)); sys.exit()
d=json.loads(S.read_text()); assert len({p["id"] for p in d})==len(d)
for p in d:
    assert len(p["secret"]["hints"])==3,p["id"]
    p["secret"]=base64.b64encode(x(json.dumps(p["secret"],ensure_ascii=False).encode())).decode()
P.write_text("window.PAGES="+json.dumps(d,ensure_ascii=False,indent=1)+";\n")
sw=(R/"sw.js").read_text(); files=re.findall(r"'\./([^']+)'",sw); h=hashlib.sha256()
idx=R/"index.html"; t=re.sub(r'(name="version" content=")[^"]*',r'\1',idx.read_text())
for f in files: h.update(t.encode() if f=="index.html" else (R/f).read_bytes())
h.update(re.sub(r"VERSION = '[^']*'","",sw).encode()); v=h.hexdigest()[:8]
idx.write_text(t.replace('name="version" content="',f'name="version" content="{v}'))
(R/"sw.js").write_text(re.sub(r"VERSION = '[^']*'",f"VERSION = '{v}'",sw)); print("version",v,"puzzles",len(d))
