import base64, json, os, subprocess, sys, time, urllib.request, urllib.error, hashlib
ISSUER=os.environ["ISSUER"]; KEY_ID=os.environ["KEY_ID"]
key_path=os.path.expanduser(f"~/.appstoreconnect/private_keys/AuthKey_{KEY_ID}.p8")
os.makedirs(os.path.dirname(key_path),exist_ok=True)
open(key_path,"wb").write(base64.b64decode(os.environ["KEY_B64"]))
def b64u(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()
header=b64u(json.dumps({"alg":"ES256","kid":KEY_ID,"typ":"JWT"}).encode())
payload=b64u(json.dumps({"iss":ISSUER,"iat":int(time.time()),"exp":int(time.time())+1200,"aud":"appstoreconnect-v1"}).encode())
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
APP="1365181853"
mode=sys.argv[1] if len(sys.argv)>1 else "inspect"
st,d=api("GET",f"/v1/apps/{APP}")
print("APP",st,json.dumps(d.get("data",{}).get("attributes",{}),ensure_ascii=False))
st,d=api("GET",f"/v1/apps/{APP}/appInfos?limit=10&include=primaryCategory,secondaryCategory,ageRatingDeclaration")
print("APPINFOS",st)
inc={x["id"]:x for x in d.get("included",[])}
for info in d.get("data",[]):
    print(" INFO",info["id"],json.dumps(info["attributes"],ensure_ascii=False))
    print("  rel",json.dumps(info.get("relationships",{}),ensure_ascii=False)[:800])
    for cid,cat in inc.items():
        print("  INC",cat["type"],cid,json.dumps(cat.get("attributes",{}),ensure_ascii=False)[:600])
    st2,d2=api("GET",f"/v1/appInfos/{info['id']}/appInfoLocalizations?limit=50")
    print("  INFOLOCS",st2)
    for l in d2.get("data",[]):
        print("   LOC",l["id"],json.dumps(l["attributes"],ensure_ascii=False))
st,d=api("GET",f"/v1/apps/{APP}/appStoreVersions?limit=10")
print("VERSIONS",st)
for v in d.get("data",[]):
    print(" VER",v["id"],json.dumps(v["attributes"],ensure_ascii=False))
    st2,d2=api("GET",f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations?limit=50")
    print("  VERLOCS",st2)
    for l in d2.get("data",[]):
        print("   VLOC",l["id"],json.dumps(l["attributes"],ensure_ascii=False))
        st3,d3=api("GET",f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets?limit=50&include=appScreenshots")
        print("    SHOTSETS",st3)
        for sset in d3.get("data",[]):
            print("     SET",sset["id"],json.dumps(sset["attributes"],ensure_ascii=False))
        for s in d3.get("included",[]):
            a=s["attributes"]; print("     SHOT",s["id"],a.get("fileName"),a.get("imageAsset",{}).get("width"),a.get("imageAsset",{}).get("height"),a.get("assetDeliveryState",{}).get("state"))
        st3,d3=api("GET",f"/v1/appStoreVersionLocalizations/{l['id']}/appPreviewSets?limit=20")
        print("    PREVSETS",st3,len(d3.get("data",[])))
    st2,d2=api("GET",f"/v1/appStoreVersions/{v['id']}/build")
    print("  BUILDREL",st2,json.dumps(d2.get("data"),ensure_ascii=False)[:400])
    st2,d2=api("GET",f"/v1/appStoreVersions/{v['id']}/appStoreReviewDetail")
    print("  REVIEWDETAIL",st2,json.dumps(d2.get("data",{}).get("attributes",{}) if d2.get("data") else d2,ensure_ascii=False)[:800])
    st2,d2=api("GET",f"/v1/appStoreVersions/{v['id']}/ageRatingDeclaration")
    print("  AGERATING_VER",st2,json.dumps(d2.get("data",{}).get("attributes",{}) if d2.get("data") else d2,ensure_ascii=False)[:1000])
for path in [f"/v1/apps/{APP}/appPriceSchedule?include=baseTerritory,manualPrices,automaticPrices",
             f"/v1/apps/{APP}/dataUsages?limit=50",
             f"/v1/apps/{APP}/appDataUsages?limit=50",
             f"/v1/apps/{APP}/appPrivacyDetails",
             f"/v1/apps/{APP}/ageRatingDeclaration",
             f"/v1/apps/{APP}/appAvailabilityV2",
             f"/v1/apps/{APP}/inAppPurchasesV2?limit=10",
             f"/v1/apps/{APP}/appClips?limit=5"]:
    st,d=api("GET",path)
    print("EXTRA",path.split("?")[0],st,json.dumps(d,ensure_ascii=False)[:1200])
st,d=api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=5&include=preReleaseVersion")
inc={x["id"]:x["attributes"].get("version") for x in d.get("included",[])}
for b in d.get("data",[]):
    rel=b.get("relationships",{}).get("preReleaseVersion",{}).get("data") or {}
    print("BUILD",b["id"],inc.get(rel.get("id")),b["attributes"].get("version"),b["attributes"].get("processingState"),b["attributes"].get("usesNonExemptEncryption"))
