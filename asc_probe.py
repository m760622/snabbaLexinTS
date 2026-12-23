import base64, json, os, subprocess, sys, time, urllib.request, urllib.error
ISSUER=os.environ["ISSUER"]; KEY_ID=os.environ["KEY_ID"]
key_path=os.path.expanduser(f"~/.appstoreconnect/private_keys/AuthKey_{KEY_ID}.p8")
# كتابة المفتاح فقط إن غاب الملف المحلي (CI)؛ على الماك لا نسخ ملف إلى نفسه أبداً
if os.environ.get("KEY_B64") and not (os.path.exists(key_path) and os.path.getsize(key_path) > 0):
    os.makedirs(os.path.dirname(key_path), exist_ok=True)
    open(key_path,"wb").write(base64.b64decode(os.environ["KEY_B64"]))
def b64u(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
header=b64u(json.dumps({"alg":"ES256","kid":KEY_ID,"typ":"JWT"}).encode())
payload=b64u(json.dumps({"iss":ISSUER,"iat":int(time.time()),"exp":int(time.time())+900,"aud":"appstoreconnect-v1"}).encode())
msg=f"{header}.{payload}".encode()
sig=subprocess.run(["openssl","dgst","-sha256","-sign",key_path],input=msg,capture_output=True,check=True).stdout
i=2
if sig[1]&0x80: i+=sig[1]&0x7f
rl=sig[i+1]; r=sig[i+2:i+2+rl].lstrip(b"\0").rjust(32,b"\0"); i+=2+rl
sl=sig[i+1]; s=sig[i+2:i+2+sl].lstrip(b"\0").rjust(32,b"\0")
TOKEN=f"{header}.{payload}.{b64u(r+s)}"
def api(method,path,body=None):
    req=urllib.request.Request("https://api.appstoreconnect.apple.com"+path,method=method,
        data=json.dumps(body).encode() if body else None,
        headers={"Authorization":f"Bearer {TOKEN}","Content-Type":"application/json"})
    try:
        with urllib.request.urlopen(req) as resp: return resp.status,json.loads(resp.read() or b"{}")
    except urllib.error.HTTPError as e: return e.code,json.loads(e.read() or b"{}")
mode=sys.argv[1]
if mode=="probe":
    st,d=api("GET","/v1/apps?filter[bundleId]=se.nmds.snabbaLexin")
    print("apps status",st)
    for a in d.get("data",[]):
        print("APP",a["id"],a["attributes"].get("name"),a["attributes"].get("bundleId"),a["attributes"].get("sku"))
        app=a["id"]
        st2,d2=api("GET",f"/v1/apps/{app}/appStoreVersions?limit=10")
        for v in d2.get("data",[]):
            at=v["attributes"]; print("VERSION",at.get("versionString"),at.get("appStoreState"),at.get("platform"),at.get("createdDate"))
        st3,d3=api("GET",f"/v1/builds?filter[app]={app}&sort=-uploadedDate&limit=10&include=preReleaseVersion")
        inc={x["id"]:x["attributes"].get("version") for x in d3.get("included",[])}
        for b in d3.get("data",[]):
            at=b["attributes"]; rel=b.get("relationships",{}).get("preReleaseVersion",{}).get("data") or {}
            print("BUILD",inc.get(rel.get("id")),at.get("version"),at.get("processingState"),at.get("uploadedDate"),"expired",at.get("expired"))
        st4,d4=api("GET",f"/v1/apps/{app}/betaGroups?limit=20")
        for g in d4.get("data",[]):
            print("GROUP",g["id"],g["attributes"].get("name"),"internal",g["attributes"].get("isInternalGroup"))
    st,d=api("GET","/v1/bundleIds?filter[identifier]=se.nmds.snabbaLexin")
    for b in d.get("data",[]): print("BUNDLEID",b["id"],b["attributes"].get("identifier"),b["attributes"].get("platform"))
    st,d=api("GET","/v1/certificates?filter[certificateType]=DISTRIBUTION&limit=10")
    for c in d.get("data",[]): print("CERT",c["id"],c["attributes"].get("name"),c["attributes"].get("expirationDate"))
elif mode=="profile":
    # إنشاء ملف تجهيز App Store لمعرف التطبيق القديم بشهادة التوزيع القائمة
    st,d=api("GET","/v1/bundleIds?filter[identifier]=se.nmds.snabbaLexin")
    bundle=d["data"][0]["id"]
    st,d=api("GET","/v1/certificates?filter[certificateType]=DISTRIBUTION&limit=10")
    cert=os.environ.get("CERT_ID") or d["data"][0]["id"]
    # حذف أي ملفات تجهيز بنفس الاسم حتى لا يتكرر التعارض 409
    st,d=api("GET","/v1/profiles?filter[name]=SnabbaLexinet%20App%20Store&limit=200")
    for prof in d.get("data",[]):
        dst,_=api("DELETE",f"/v1/profiles/{prof['id']}")
        print("deleted old profile",prof["id"],dst)
    st,d=api("POST","/v1/profiles",{"data":{"type":"profiles","attributes":{
        "name":"SnabbaLexinet App Store","profileType":"IOS_APP_STORE"},
        "relationships":{"bundleId":{"data":{"type":"bundleIds","id":bundle}},
        "certificates":{"data":[{"type":"certificates","id":cert}]}}}})
    print("profile create",st)
    if st>=300:
        print(json.dumps(d)[:600]); sys.exit(1)
    content=d["data"]["attributes"]["profileContent"]
    open(os.environ["PROFILE_OUT"],"wb").write(base64.b64decode(content))
    print("PROFILE_OK",d["data"]["attributes"]["name"],d["data"]["attributes"].get("expirationDate"))
elif mode=="cert":
    csr=open(os.environ["CSR_PATH"]).read()
    st,d=api("POST","/v1/certificates",{"data":{"type":"certificates","attributes":{"certificateType":"DISTRIBUTION","csrContent":csr}}})
    print("cert create",st)
    if st>=300:
        print(json.dumps(d)[:600]); sys.exit(1)
    open(os.environ["CERT_OUT"],"wb").write(base64.b64decode(d["data"]["attributes"]["certificateContent"]))
    print("CERT_OK",d["data"]["id"],d["data"]["attributes"].get("expirationDate"))
elif mode=="postupload":
    # بعد الرفع: البناء الجديد نفسه (نسخة package.json ورقم بناء التشغيل)،
    # إعفاء التشفير، إدراج صريح في مجموعة محمد الداخلية، وانتظار الحالة
    # الداخلية IN_BETA_TESTING/READY_FOR_BETA_TESTING مع ظهوره فعلاً في
    # قائمة بناءات المجموعة. VALID وحده لا يعني متاحاً في TestFlight.
    import time as _t
    app="1365181853"
    version=os.environ.get("MARKETING_VERSION") or json.load(open("package.json"))["version"]
    want_build=os.environ.get("BUILD_NUMBER") or ""
    print("POSTUPLOAD_TARGET",version,want_build or "(newest)")
    build=None
    for attempt in range(40):
        st,d=api("GET",f"/v1/builds?filter[app]={app}&sort=-uploadedDate&limit=10&include=preReleaseVersion")
        inc={x["id"]:x["attributes"].get("version") for x in d.get("included",[])}
        for b in d.get("data",[]):
            rel=b.get("relationships",{}).get("preReleaseVersion",{}).get("data") or {}
            if inc.get(rel.get("id"))==version and (not want_build or str(b["attributes"].get("version"))==want_build):
                build=b; break
        if build:
            print("BUILD_FOUND",version,build["attributes"].get("version"),build["attributes"].get("processingState"),"expired",build["attributes"].get("expired"),"uploaded",build["attributes"].get("uploadedDate"),flush=True)
            if build["attributes"].get("processingState")=="VALID": break
            if build["attributes"].get("processingState") in ("FAILED","INVALID"):
                print("BUILD_BAD"); sys.exit(2)
        _t.sleep(30)
    if not build or build["attributes"].get("processingState")!="VALID":
        print("BUILD_NOT_VALID"); sys.exit(3)
    bid=build["id"]
    if build["attributes"].get("usesNonExemptEncryption") is None:
        st,d=api("PATCH",f"/v1/builds/{bid}",{"data":{"type":"builds","id":bid,"attributes":{"usesNonExemptEncryption":False}}})
        print("encryption set",st,json.dumps(d)[:300] if st>=300 else "ok")
    else:
        print("encryption already",build["attributes"].get("usesNonExemptEncryption"))
    # مجموعة داخلية «محمد» بوصول لكل البناءات
    st,d=api("GET",f"/v1/apps/{app}/betaGroups?limit=50")
    group=None; group_attrs={}
    for g in d.get("data",[]):
        if g["attributes"].get("name")=="محمد": group=g["id"]; group_attrs=g["attributes"]
    if not group:
        st,d=api("POST","/v1/betaGroups",{"data":{"type":"betaGroups","attributes":{
            "name":"محمد","isInternalGroup":True,"hasAccessToAllBuilds":True},
            "relationships":{"app":{"data":{"type":"apps","id":app}}}}})
        print("group create",st)
        if st>=300: print(json.dumps(d)[:600]); sys.exit(4)
        group=d["data"]["id"]; group_attrs=d["data"]["attributes"]
    print("GROUP_OK",group,"internal",group_attrs.get("isInternalGroup"),"allBuilds",group_attrs.get("hasAccessToAllBuilds"))
    # إدراج صريح للبناء في المجموعة (إن لم يكن وصولها لكل البناءات يكفي وحده)
    st,d=api("POST",f"/v1/betaGroups/{group}/relationships/builds",
        {"data":[{"type":"builds","id":bid}]})
    print("build add to group",st,json.dumps(d)[:300] if st>=300 else "ok")
    # المختبر محمد
    email="mohnada76@gmail.com"
    st,d=api("GET",f"/v1/betaTesters?filter[email]={email}&filter[apps]={app}")
    tester=d["data"][0]["id"] if d.get("data") else None
    if not tester:
        st,d=api("POST","/v1/betaTesters",{"data":{"type":"betaTesters","attributes":{
            "email":email,"firstName":"Mohammed","lastName":"Abunada"},
            "relationships":{"betaGroups":{"data":[{"type":"betaGroups","id":group}]}}}})
        print("tester create",st)
        if st>=300: print(json.dumps(d)[:600]); sys.exit(5)
        tester=d["data"]["id"]
    else:
        st,d=api("POST",f"/v1/betaGroups/{group}/relationships/betaTesters",
            {"data":[{"type":"betaTesters","id":tester}]})
        print("tester add to group",st)
    st,d=api("GET",f"/v1/betaTesters/{tester}?include=apps")
    print("TESTER_OK",tester,d.get("data",{}).get("attributes",{}).get("inviteType"))
    # انتظار التأهيل الداخلي والإدراج الفعلي في قائمة بناءات المجموعة
    ready=False
    for attempt in range(40):
        st,d=api("GET",f"/v1/builds/{bid}/buildBetaDetail")
        attrs=d.get("data",{}).get("attributes",{})
        internal=attrs.get("internalBuildState"); external=attrs.get("externalBuildState")
        st2,d2=api("GET",f"/v1/betaGroups/{group}/builds?limit=50")
        in_group=any(b["id"]==bid for b in d2.get("data",[]))
        print("BETA_DETAIL",internal,"external",external,"in_group_list",in_group,"group_all_builds",bool(group_attrs.get("hasAccessToAllBuilds")),flush=True)
        if internal in ("IN_BETA_TESTING","READY_FOR_BETA_TESTING") and (in_group or group_attrs.get("hasAccessToAllBuilds")):
            ready=True; break
        _t.sleep(30)
    print("TESTFLIGHT_READY" if ready else "TESTFLIGHT_NOT_READY_YET",version,build["attributes"].get("version"))
    if not ready: sys.exit(6)
