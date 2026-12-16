import base64, json, os, subprocess, sys, time, urllib.request, urllib.error
ISSUER=os.environ["ISSUER"]; KEY_ID=os.environ["KEY_ID"]
key_path=os.path.expanduser(f"~/.appstoreconnect/private_keys/AuthKey_{KEY_ID}.p8")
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
    cert=d["data"][0]["id"]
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
elif mode=="postupload":
    import time as _t
    app="1365181853"; version="3.0.2"; build=None
    for attempt in range(40):
        st,d=api("GET",f"/v1/builds?filter[app]={app}&sort=-uploadedDate&limit=5&include=preReleaseVersion")
        inc={x["id"]:x["attributes"].get("version") for x in d.get("included",[])}
        for b in d.get("data",[]):
            rel=b.get("relationships",{}).get("preReleaseVersion",{}).get("data") or {}
            if inc.get(rel.get("id"))==version:
                build=b; break
        if build:
            print("BUILD_FOUND",version,build["attributes"].get("version"),build["attributes"].get("processingState"))
            if build["attributes"].get("processingState")=="VALID": break
            if build["attributes"].get("processingState") in ("FAILED","INVALID"):
                print("BUILD_BAD"); sys.exit(2)
        _t.sleep(30)
    if not build: print("BUILD_NOT_FOUND"); sys.exit(3)
    bid=build["id"]
    if build["attributes"].get("usesNonExemptEncryption") is None:
        st,d=api("PATCH",f"/v1/builds/{bid}",{"data":{"type":"builds","id":bid,"attributes":{"usesNonExemptEncryption":False}}})
        print("encryption set",st)
    # مجموعة داخلية «محمد» بوصول لكل البناءات
    st,d=api("GET",f"/v1/apps/{app}/betaGroups?limit=50")
    group=None
    for g in d.get("data",[]):
        if g["attributes"].get("name")=="محمد": group=g["id"]
    if not group:
        st,d=api("POST","/v1/betaGroups",{"data":{"type":"betaGroups","attributes":{
            "name":"محمد","isInternalGroup":True,"hasAccessToAllBuilds":True},
            "relationships":{"app":{"data":{"type":"apps","id":app}}}}})
        print("group create",st)
        if st>=300: print(json.dumps(d)[:600]); sys.exit(4)
        group=d["data"]["id"]
    print("GROUP_OK",group)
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
    st,d=api("GET",f"/v1/builds/{bid}/buildBetaDetail")
    print("BETA_DETAIL",d.get("data",{}).get("attributes",{}).get("internalBuildState"))
