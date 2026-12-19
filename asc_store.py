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
META=json.load(open("store/store_metadata.json")) if os.path.exists("store/store_metadata.json") else None

def draft_version():
    st,d=api("GET",f"/v1/apps/{APP}/appStoreVersions?limit=10")
    for v in d["data"]:
        if v["attributes"]["appStoreState"]=="PREPARE_FOR_SUBMISSION": return v
    return None
def draft_info():
    st,d=api("GET",f"/v1/apps/{APP}/appInfos?limit=10")
    for v in d["data"]:
        if v["attributes"].get("state")=="PREPARE_FOR_SUBMISSION": return v
    return d["data"][0] if d.get("data") else None
def build_for_version():
    want=(META or {}).get("versionString")
    st,d=api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=20&include=preReleaseVersion")
    inc={x["id"]:x["attributes"].get("version") for x in d.get("included",[])}
    for b in d["data"]:
        rel=b.get("relationships",{}).get("preReleaseVersion",{}).get("data") or {}
        if inc.get(rel.get("id"))==want and b["attributes"].get("processingState")=="VALID": return b
    return None

def upload_shot(set_id, filepath):
    data=open(filepath,"rb").read()
    st,d=api("POST","/v1/appScreenshots",{"data":{"type":"appScreenshots","attributes":{"fileName":os.path.basename(filepath),"fileSize":len(data)},"relationships":{"appScreenshotSet":{"data":{"type":"appScreenshotSets","id":set_id}}}}})
    if st>=300: print("SHOT_RESERVE_FAIL",filepath,st,json.dumps(d)[:400]); return False
    shot=d["data"]; sid=shot["id"]
    for op in shot["attributes"]["uploadOperations"]:
        chunk=data[op["offset"]:op["offset"]+op["length"]]
        headers={h["name"]:h["value"] for h in op["requestHeaders"]}
        req=urllib.request.Request(op["url"],data=chunk,method=op["method"],headers=headers)
        with urllib.request.urlopen(req) as resp: resp.read()
    md5=hashlib.md5(data).hexdigest()
    st,d=api("PATCH",f"/v1/appScreenshots/{sid}",{"data":{"type":"appScreenshots","id":sid,"attributes":{"uploaded":True,"sourceFileChecksum":md5}}})
    state=(d.get("data",{}).get("attributes",{}).get("assetDeliveryState") or {}).get("state")
    print("SHOT_UPLOADED",os.path.basename(filepath),st,state)
    return st<300

def apply():
    ver=draft_version(); print("DRAFT_VERSION",ver["id"],ver["attributes"]["versionString"])
    st,d=api("PATCH",f"/v1/appStoreVersions/{ver['id']}",{"data":{"type":"appStoreVersions","id":ver["id"],"attributes":{"versionString":META["versionString"],"copyright":META["copyright"],"releaseType":META["releaseType"],"usesIdfa":False}}})
    print("VERSION_PATCH",st,json.dumps(d)[:300] if st>=300 else d["data"]["attributes"]["versionString"])
    b=build_for_version(); print("BUILD",b["id"] if b else None, b["attributes"].get("version") if b else None)
    if b:
        st,d=api("PATCH",f"/v1/appStoreVersions/{ver['id']}/relationships/build",{"data":{"type":"builds","id":b["id"]}})
        print("BUILD_ATTACH",st,json.dumps(d)[:300] if st>=300 else "ok")
    info=draft_info(); print("DRAFT_INFO",info["id"],info["attributes"])
    st,d=api("PATCH",f"/v1/appInfos/{info['id']}",{"data":{"type":"appInfos","id":info["id"],"relationships":{"primaryCategory":{"data":{"type":"appCategories","id":META["primaryCategory"]}},"secondaryCategory":{"data":{"type":"appCategories","id":META["secondaryCategory"]}}}}})
    print("CATEGORY_PATCH",st,json.dumps(d)[:500] if st>=300 else "ok")
    # age rating
    st,d=api("GET",f"/v1/appInfos/{info['id']}/ageRatingDeclaration")
    print("AGE_GET",st)
    if st<300:
        decl=d["data"]; attrs=decl["attributes"]
        print("AGE_ATTRS",json.dumps(attrs,ensure_ascii=False))
        bool_fields=["gambling","unrestrictedWebAccess","parentalControls","advertising","healthOrWellnessTopics","sharedLocation","lootBox","messagingAndChat","datingAndRelationships","userGeneratedContent","ageAssurance","socialMedia","socialMediaAgeRestricted"]
        enum_fields=["contests","gunsOrOtherWeapons","sexualContentGraphicAndNudity","horrorOrFearThemes","violenceRealisticProlongedGraphicOrSadistic","matureOrSuggestiveThemes","violenceCartoonOrFantasy","medicalOrTreatmentInformation","alcoholTobaccoOrDrugUseOrReferences","sexualContentOrNudity","profanityOrCrudeHumor","gamblingSimulated","violenceRealistic"]
        patch={}
        for f in bool_fields:
            if f in attrs and attrs[f] is None: patch[f]=False
        for f in enum_fields:
            if f in attrs and attrs[f] is None: patch[f]="NONE"
        if patch:
            st2,d2=api("PATCH",f"/v1/ageRatingDeclarations/{decl['id']}",{"data":{"type":"ageRatingDeclarations","id":decl["id"],"attributes":patch}})
            print("AGE_PATCH",st2,json.dumps(d2)[:600] if st2>=300 else json.dumps(d2["data"]["attributes"],ensure_ascii=False))
    # app info localizations
    st,d=api("GET",f"/v1/appInfos/{info['id']}/appInfoLocalizations?limit=50")
    existing={l["attributes"]["locale"]:l for l in d["data"]}
    for locale,loc in META["locales"].items():
        attrs={"name":loc["name"],"subtitle":loc["subtitle"],"privacyPolicyUrl":META["privacyPolicyUrl"]}
        if locale in existing:
            lid=existing[locale]["id"]
            st2,d2=api("PATCH",f"/v1/appInfoLocalizations/{lid}",{"data":{"type":"appInfoLocalizations","id":lid,"attributes":attrs}})
            print("INFOLOC_PATCH",locale,st2,json.dumps(d2)[:400] if st2>=300 else "ok")
        else:
            st2,d2=api("POST","/v1/appInfoLocalizations",{"data":{"type":"appInfoLocalizations","attributes":dict(attrs,locale=locale),"relationships":{"appInfo":{"data":{"type":"appInfos","id":info["id"]}}}}})
            print("INFOLOC_CREATE",locale,st2,json.dumps(d2)[:400] if st2>=300 else "ok")
    # version localizations
    st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations?limit=50")
    existing={l["attributes"]["locale"]:l for l in d["data"]}
    vloc_ids={}
    for locale,loc in META["locales"].items():
        attrs={"description":loc["description"],"keywords":loc["keywords"],"promotionalText":loc["promotionalText"],"whatsNew":loc["whatsNew"],"supportUrl":META["supportUrl"],"marketingUrl":META["marketingUrl"]}
        if locale in existing:
            lid=existing[locale]["id"]; vloc_ids[locale]=lid
            st2,d2=api("PATCH",f"/v1/appStoreVersionLocalizations/{lid}",{"data":{"type":"appStoreVersionLocalizations","id":lid,"attributes":attrs}})
            print("VERLOC_PATCH",locale,st2,json.dumps(d2)[:400] if st2>=300 else "ok")
        else:
            st2,d2=api("POST","/v1/appStoreVersionLocalizations",{"data":{"type":"appStoreVersionLocalizations","attributes":dict(attrs,locale=locale),"relationships":{"appStoreVersion":{"data":{"type":"appStoreVersions","id":ver["id"]}}}}})
            print("VERLOC_CREATE",locale,st2,json.dumps(d2)[:400] if st2>=300 else "ok")
            if st2<300: vloc_ids[locale]=d2["data"]["id"]
    # review detail notes
    st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreReviewDetail")
    if st<300 and d.get("data"):
        rid=d["data"]["id"]
        st2,d2=api("PATCH",f"/v1/appStoreReviewDetails/{rid}",{"data":{"type":"appStoreReviewDetails","id":rid,"attributes":{"notes":META["reviewNotes"],"demoAccountRequired":False}}})
        print("REVIEW_PATCH",st2,json.dumps(d2)[:400] if st2>=300 else "ok")
    # screenshots per locale
    shot_plan=[("APP_IPHONE_67","store/screenshots/iphone69"),("APP_IPAD_PRO_3GEN_129","store/screenshots/ipad13")]
    files=["01-home.png","02-search.png","03-games.png","04-learn.png","05-settings.png"]
    for locale,lid in vloc_ids.items():
        st,d=api("GET",f"/v1/appStoreVersionLocalizations/{lid}/appScreenshotSets?limit=50")
        for sset in d.get("data",[]):
            st2,d2=api("DELETE",f"/v1/appScreenshotSets/{sset['id']}")
            print("SHOTSET_DELETE",locale,sset["attributes"]["screenshotDisplayType"],st2)
        for dtype,folder in shot_plan:
            st,d=api("POST","/v1/appScreenshotSets",{"data":{"type":"appScreenshotSets","attributes":{"screenshotDisplayType":dtype},"relationships":{"appStoreVersionLocalization":{"data":{"type":"appStoreVersionLocalizations","id":lid}}}}})
            print("SHOTSET_CREATE",locale,dtype,st,json.dumps(d)[:400] if st>=300 else "ok")
            if st>=300: continue
            set_id=d["data"]["id"]
            for fn in files:
                upload_shot(set_id, os.path.join(folder,fn))
    # privacy endpoints probe
    for path in [f"/v1/apps/{APP}/appPrivacyDetails",f"/v1/apps/{APP}/dataUsages",f"/v1/appDataUsages?filter[app]={APP}",f"/v1/apps/{APP}/appDataUsages"]:
        st,d=api("GET",path); print("PRIVACY_PROBE",path,st)

def verify():
    ver=draft_version()
    print("VERIFY_VERSION",json.dumps(ver["attributes"],ensure_ascii=False) if ver else None)
    if ver:
        st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/build")
        print("VERIFY_BUILD",st,(d.get("data") or {}).get("attributes",{}).get("version"))
        st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations?limit=50")
        for l in d["data"]:
            a=l["attributes"]
            print("VERIFY_VLOC",a["locale"],"desc",len(a.get("description") or ""),"kw",a.get("keywords"),"promo",len(a.get("promotionalText") or ""),"whatsNew",len(a.get("whatsNew") or ""),"support",a.get("supportUrl"),"marketing",a.get("marketingUrl"))
            st2,d2=api("GET",f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets?limit=50&include=appScreenshots")
            for sset in d2.get("data",[]): print("VERIFY_SET",a["locale"],sset["attributes"]["screenshotDisplayType"],sset["id"])
            for s in d2.get("included",[]):
                at=s["attributes"]; print("VERIFY_SHOT",a["locale"],at.get("fileName"),(at.get("imageAsset") or {}).get("width"),(at.get("imageAsset") or {}).get("height"),(at.get("assetDeliveryState") or {}).get("state"))
        st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreReviewDetail")
        print("VERIFY_REVIEW",st,json.dumps((d.get("data") or {}).get("attributes",{}),ensure_ascii=False)[:500])
    info=draft_info()
    print("VERIFY_INFO",info["id"],json.dumps(info["attributes"],ensure_ascii=False))
    st,d=api("GET",f"/v1/appInfos/{info['id']}?include=primaryCategory,secondaryCategory,ageRatingDeclaration")
    for inc in d.get("included",[]): print("VERIFY_INC",inc["type"],inc["id"],json.dumps(inc.get("attributes",{}),ensure_ascii=False)[:700])
    st,d=api("GET",f"/v1/appInfos/{info['id']}/appInfoLocalizations?limit=50")
    for l in d["data"]: print("VERIFY_INFOLOC",json.dumps(l["attributes"],ensure_ascii=False))
    st,d=api("GET",f"/v1/apps/{APP}/appPriceSchedule?include=manualPrices,baseTerritory")
    print("VERIFY_PRICE_SCHEDULE",st)
    for inc in d.get("included",[]):
        if inc["type"]=="territories": print("VERIFY_PRICE_BASE",inc["id"])
    sched=(d.get("data") or {}).get("id")
    if sched:
        st2,d2=api("GET",f"/v1/appPriceSchedules/{sched}/manualPrices?include=appPricePoint,territory&limit=50")
        print("VERIFY_MANUAL_PRICES",st2,"count",len(d2.get("data",[])))
        for inc in d2.get("included",[]):
            if inc["type"]=="appPricePoints":
                print("VERIFY_PRICE","customerPrice",inc["attributes"].get("customerPrice"),"proceeds",inc["attributes"].get("proceeds"))
            if inc["type"]=="territories": print("VERIFY_PRICE_TERRITORY",inc["id"])
    # البناءات والحالة الداخلية ومجموعة محمد (VALID وحده لا يكفي)
    st,d=api("GET",f"/v1/builds?filter[app]={APP}&sort=-uploadedDate&limit=10&include=preReleaseVersion")
    inc={x["id"]:x["attributes"].get("version") for x in d.get("included",[])}
    for b in d.get("data",[]):
        at=b["attributes"]; rel=b.get("relationships",{}).get("preReleaseVersion",{}).get("data") or {}
        st2,d2=api("GET",f"/v1/builds/{b['id']}/buildBetaDetail")
        beta=(d2.get("data") or {}).get("attributes",{})
        print("VERIFY_BUILD_LIST",inc.get(rel.get("id")),at.get("version"),at.get("processingState"),
              "internal",beta.get("internalBuildState"),"external",beta.get("externalBuildState"),
              "expired",at.get("expired"),"encryption",at.get("usesNonExemptEncryption"),"uploaded",at.get("uploadedDate"))
    st,d=api("GET",f"/v1/apps/{APP}/betaGroups?limit=50")
    for g in d.get("data",[]):
        ga=g["attributes"]
        st2,d2=api("GET",f"/v1/betaGroups/{g['id']}/builds?limit=200")
        builds=[str(b["attributes"].get("version")) for b in d2.get("data",[])]
        print("VERIFY_GROUP_BUILDS_QUERY",st2,"count",len(builds))
        print("VERIFY_GROUP",ga.get("name"),"internal",ga.get("isInternalGroup"),"allBuilds",ga.get("hasAccessToAllBuilds"),"builds",",".join(builds))


def submit():
    # 1) content rights declaration -> uses third-party content (Lexin, CC BY 4.0, Isof)
    st,d=api("GET",f"/v1/apps/{APP}")
    print("APP_GET",st,(d.get("data") or {}).get("attributes",{}).get("contentRightsDeclaration"))
    st,d=api("PATCH",f"/v1/apps/{APP}",{"data":{"type":"apps","id":APP,"attributes":{"contentRightsDeclaration":"USES_THIRD_PARTY_CONTENT"}}})
    print("CONTENT_RIGHTS_PATCH",st,json.dumps(d)[:500] if st>=300 else d["data"]["attributes"].get("contentRightsDeclaration"))
    if st>=300: print("ABORT content rights"); return
    # 2) verify draft
    ver=draft_version()
    if not ver: print("ABORT no draft"); return
    va=ver["attributes"]; print("DRAFT",va["versionString"],va["appStoreState"],"releaseType",va.get("releaseType"))
    if va["versionString"]!="3.2.0" or va.get("releaseType")!="MANUAL": print("ABORT draft mismatch"); return
    st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/build")
    b=(d.get("data") or {}).get("attributes",{})
    print("ATTACHED_BUILD",st,b.get("version"),b.get("processingState"))
    if b.get("version")!="20.1": print("ABORT build mismatch"); return
    # 3) review notes with CC BY attribution
    st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreReviewDetail")
    if st<300 and d.get("data"):
        rid=d["data"]["id"]
        st2,d2=api("PATCH",f"/v1/appStoreReviewDetails/{rid}",{"data":{"type":"appStoreReviewDetails","id":rid,"attributes":{"notes":META["reviewNotes"],"demoAccountRequired":False}}})
        print("REVIEW_NOTES_PATCH",st2,json.dumps(d2)[:400] if st2>=300 else "ok")
    # 4) existing open submission?
    st,d=api("GET",f"/v1/apps/{APP}/reviewSubmissions?filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW&limit=10")
    print("OPEN_SUBMISSIONS",st,[s["attributes"].get("state") for s in d.get("data",[])])
    if d.get("data"): print("ABORT already submitted"); return
    # 5) create submission + item + submit
    st,d=api("POST","/v1/reviewSubmissions",{"data":{"type":"reviewSubmissions","attributes":{"platform":"IOS"},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}})
    print("SUBMISSION_CREATE",st,json.dumps(d)[:600] if st>=300 else d["data"]["id"]+" "+str(d["data"]["attributes"].get("state")))
    if st>=300: return
    sid=d["data"]["id"]
    st,d=api("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":sid}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":ver["id"]}}}}})
    print("ITEM_CREATE",st,json.dumps(d)[:800] if st>=300 else d["data"]["id"]+" "+str(d["data"]["attributes"].get("state")))
    if st>=300: return
    st,d=api("PATCH",f"/v1/reviewSubmissions/{sid}",{"data":{"type":"reviewSubmissions","id":sid,"attributes":{"submitted":True}}})
    print("SUBMIT",st,json.dumps(d)[:800] if st>=300 else d["data"]["attributes"].get("state"))
    for i in range(6):
        time.sleep(10)
        st,d=api("GET",f"/v1/reviewSubmissions/{sid}")
        print("SUBMISSION_STATE",st,(d.get("data") or {}).get("attributes",{}).get("state"))
        st2,d2=api("GET",f"/v1/appStoreVersions/{ver['id']}")
        print("VERSION_STATE",st2,(d2.get("data") or {}).get("attributes",{}).get("appStoreState"))
        if (d.get("data") or {}).get("attributes",{}).get("state") in ("WAITING_FOR_REVIEW","IN_REVIEW"): break



def state():
    st,d=api("GET",f"/v1/apps/{APP}")
    print("APP",st,"contentRights",(d.get("data") or {}).get("attributes",{}).get("contentRightsDeclaration"))
    st,d=api("GET",f"/v1/apps/{APP}/appStoreVersions?limit=10")
    for v in d.get("data",[]):
        a=v["attributes"]; print("VERSION",v["id"],a.get("versionString"),a.get("appStoreState"),a.get("releaseType"),a.get("platform"))
        st2,d2=api("GET",f"/v1/appStoreVersions/{v['id']}/build")
        print("  BUILD",st2,(d2.get("data") or {}).get("attributes",{}).get("version"))
        st3,d3=api("GET",f"/v1/appStoreVersions/{v['id']}/appStoreVersionLocalizations?limit=50")
        for l in d3.get("data",[]):
            la=l["attributes"]; print("  VLOC",la.get("locale"),"whatsNew",len(la.get("whatsNew") or ""),"desc",len(la.get("description") or ""))
            st4,d4=api("GET",f"/v1/appStoreVersionLocalizations/{l['id']}/appScreenshotSets?limit=50&include=appScreenshots")
            print("    SHOTSETS",[(x["attributes"]["screenshotDisplayType"]) for x in d4.get("data",[])],"shots",len(d4.get("included",[])))
    st,d=api("GET",f"/v1/apps/{APP}/reviewSubmissions?limit=10")
    print("SUBMISSIONS",st)
    for s_ in d.get("data",[]):
        print("SUB",s_["id"],s_["attributes"])
        st2,d2=api("GET",f"/v1/reviewSubmissions/{s_['id']}/items?include=appStoreVersion&limit=10")
        for it in d2.get("data",[]): print("  ITEM",it["id"],it["attributes"])
        for inc in d2.get("included",[]): print("  INC",inc["type"],inc["id"],inc["attributes"].get("versionString"),inc["attributes"].get("appStoreState"))



def replace325():
    # أمر محمد 19 ديسمبر 2026: سحب 3.2.0 (Pending Developer Release) وإرسال 3.2.5 بدلاً منها
    st,d=api("GET",f"/v1/apps/{APP}")
    cr=(d.get("data") or {}).get("attributes",{}).get("contentRightsDeclaration")
    print("CONTENT_RIGHTS",st,cr)
    if cr!="USES_THIRD_PARTY_CONTENT": print("ABORT content rights"); return
    st,d=api("GET",f"/v1/apps/{APP}/appStoreVersions?limit=10")
    ver=None
    for v in d.get("data",[]):
        a=v["attributes"]
        if a.get("versionString") in ("3.2.0","3.2.5") and a.get("appStoreState")!="READY_FOR_SALE":
            ver=v; break
    if not ver: print("ABORT no 3.2.x version"); return
    va=ver["attributes"]; print("VERSION_BEFORE",va["versionString"],va["appStoreState"],va.get("releaseType"))
    if va["versionString"]=="3.2.0" and va["appStoreState"]=="PENDING_DEVELOPER_RELEASE":
        # Cancel This Release: إلغاء الإرسال المعتمد عبر reviewSubmissions
        st,d=api("GET",f"/v1/apps/{APP}/reviewSubmissions?limit=10")
        sid=None
        for s_ in d.get("data",[]):
            st2,d2=api("GET",f"/v1/reviewSubmissions/{s_['id']}/items?include=appStoreVersion&limit=10")
            for inc in d2.get("included",[]):
                if inc["id"]==ver["id"]: sid=s_["id"]
        print("SUBMISSION_FOR_VERSION",sid)
        canceled=False
        if sid:
            st,d=api("PATCH",f"/v1/reviewSubmissions/{sid}",{"data":{"type":"reviewSubmissions","id":sid,"attributes":{"canceled":True}}})
            print("CANCEL_SUBMISSION",st,json.dumps(d)[:600] if st>=300 else d["data"]["attributes"].get("state"))
            canceled = st<300
        if not canceled:
            st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreVersionSubmission")
            print("LEGACY_SUBMISSION_GET",st,json.dumps(d)[:400])
            lid=(d.get("data") or {}).get("id")
            if lid:
                st,d=api("DELETE",f"/v1/appStoreVersionSubmissions/{lid}")
                print("LEGACY_SUBMISSION_DELETE",st,json.dumps(d)[:600])
                canceled = st<300
        if not canceled: print("ABORT cancel failed"); return
        for i in range(6):
            time.sleep(10)
            st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}")
            va=d["data"]["attributes"]; print("VERSION_AFTER_CANCEL",va["versionString"],va["appStoreState"])
            if va["appStoreState"] in ("DEVELOPER_REJECTED","PREPARE_FOR_SUBMISSION"): break
        if va["appStoreState"] not in ("DEVELOPER_REJECTED","PREPARE_FOR_SUBMISSION"):
            print("ABORT version not editable after cancel"); return
    elif va["appStoreState"] in ("DEVELOPER_REJECTED","PREPARE_FOR_SUBMISSION","REJECTED","METADATA_REJECTED"):
        print("ALREADY_EDITABLE",va["versionString"],va["appStoreState"])
    else:
        print("ABORT unexpected state",va["versionString"],va["appStoreState"]); return
    # rename to 3.2.5, manual release, attach build 27.1
    st,d=api("PATCH",f"/v1/appStoreVersions/{ver['id']}",{"data":{"type":"appStoreVersions","id":ver["id"],"attributes":{"versionString":"3.2.5","releaseType":"MANUAL","copyright":META["copyright"],"usesIdfa":False}}})
    print("RENAME_325",st,json.dumps(d)[:600] if st>=300 else (d["data"]["attributes"]["versionString"],d["data"]["attributes"].get("releaseType"),d["data"]["attributes"].get("appStoreState")))
    if st>=300: print("ABORT rename"); return
    b=build_for_version()
    print("BUILD_325",b["id"] if b else None,b["attributes"].get("version") if b else None,b["attributes"].get("processingState") if b else None)
    if not b or b["attributes"].get("version")!="27.1": print("ABORT build 27.1 not found"); return
    st,d=api("PATCH",f"/v1/appStoreVersions/{ver['id']}/relationships/build",{"data":{"type":"builds","id":b["id"]}})
    print("BUILD_ATTACH",st,json.dumps(d)[:600] if st>=300 else "ok")
    if st>=300: print("ABORT attach"); return
    # localizations: whatsNew + description etc from META, screenshots carried over
    st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreVersionLocalizations?limit=50")
    existing={l["attributes"]["locale"]:l for l in d["data"]}
    for locale,loc in META["locales"].items():
        attrs={"description":loc["description"],"keywords":loc["keywords"],"promotionalText":loc["promotionalText"],"whatsNew":loc["whatsNew"],"supportUrl":META["supportUrl"],"marketingUrl":META["marketingUrl"]}
        lid=existing[locale]["id"]
        st2,d2=api("PATCH",f"/v1/appStoreVersionLocalizations/{lid}",{"data":{"type":"appStoreVersionLocalizations","id":lid,"attributes":attrs}})
        print("VERLOC_PATCH",locale,st2,json.dumps(d2)[:400] if st2>=300 else "ok")
        if st2>=300: print("ABORT verloc"); return
        st3,d3=api("GET",f"/v1/appStoreVersionLocalizations/{lid}/appScreenshotSets?limit=50&include=appScreenshots")
        print("SHOTS",locale,[(x["attributes"]["screenshotDisplayType"]) for x in d3.get("data",[])],"count",len(d3.get("included",[])))
    # review notes CC BY
    st,d=api("GET",f"/v1/appStoreVersions/{ver['id']}/appStoreReviewDetail")
    if st<300 and d.get("data"):
        rid=d["data"]["id"]
        st2,d2=api("PATCH",f"/v1/appStoreReviewDetails/{rid}",{"data":{"type":"appStoreReviewDetails","id":rid,"attributes":{"notes":META["reviewNotes"],"demoAccountRequired":False}}})
        print("REVIEW_NOTES_PATCH",st2,json.dumps(d2)[:400] if st2>=300 else "ok")
    # open submission check
    st,d=api("GET",f"/v1/apps/{APP}/reviewSubmissions?filter[state]=READY_FOR_REVIEW,WAITING_FOR_REVIEW,IN_REVIEW&limit=10")
    print("OPEN_SUBMISSIONS",st,[s_["attributes"].get("state") for s_ in d.get("data",[])])
    if d.get("data"): print("ABORT already submitted"); return
    st,d=api("POST","/v1/reviewSubmissions",{"data":{"type":"reviewSubmissions","attributes":{"platform":"IOS"},"relationships":{"app":{"data":{"type":"apps","id":APP}}}}})
    print("SUBMISSION_CREATE",st,json.dumps(d)[:600] if st>=300 else d["data"]["id"]+" "+str(d["data"]["attributes"].get("state")))
    if st>=300: return
    sid=d["data"]["id"]
    st,d=api("POST","/v1/reviewSubmissionItems",{"data":{"type":"reviewSubmissionItems","relationships":{"reviewSubmission":{"data":{"type":"reviewSubmissions","id":sid}},"appStoreVersion":{"data":{"type":"appStoreVersions","id":ver["id"]}}}}})
    print("ITEM_CREATE",st,json.dumps(d)[:800] if st>=300 else d["data"]["id"]+" "+str(d["data"]["attributes"].get("state")))
    if st>=300: return
    st,d=api("PATCH",f"/v1/reviewSubmissions/{sid}",{"data":{"type":"reviewSubmissions","id":sid,"attributes":{"submitted":True}}})
    print("SUBMIT",st,json.dumps(d)[:800] if st>=300 else d["data"]["attributes"].get("state"))
    if st>=300: return
    for i in range(6):
        time.sleep(10)
        st,d=api("GET",f"/v1/reviewSubmissions/{sid}")
        sstate=(d.get("data") or {}).get("attributes",{}).get("state")
        st2,d2=api("GET",f"/v1/appStoreVersions/{ver['id']}")
        vstate=(d2.get("data") or {}).get("attributes",{}).get("appStoreState")
        print("FINAL_STATE submission",sstate,"version",vstate)
        if sstate in ("WAITING_FOR_REVIEW","IN_REVIEW"): break

if mode=="replace325": replace325()
elif mode=="state": state()
elif mode=="apply": apply()
elif mode=="submit": submit()
elif mode=="verify": verify()
else: print("unknown mode",mode)
