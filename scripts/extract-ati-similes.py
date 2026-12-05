"""ATI 비유 색인 — Access to Insight 의 Index of Similes(CC BY 4.0)를 경별 자료로.

  python3 scripts/extract-ati-similes.py <index-similes.html>
  → content/ati-similes.json   [{ en, items: [{ v(비유의 모습), m(뜻), ref(ATI 표기), s(이 사이트 경 id), k(법구경 게송 문장) }] }]

ATI 원본은 GitHub 사본 alexgenaud/AccessToInsight 의 index-similes.html 에서 받았다 (2026-12).
번호 맞추기: 링크 주소로 책을 정하고, 범위 파일(iti.3.050-099 등)은 글자 번호를 쓴다.
밀린다빤하(Kelly 번역)는 빠알리 원문에서 비유 낱말을 찾아 맞춘 표(MILN)를 쓴다 — II.1.14(등불)만 이 사이트 3.1.15.
ATI 글자 표기가 틀린 곳(SN 1.5 → Sn 1.5, SN 5.10 → Thag 5.10)은 링크 주소를 따른다.
한국어 이름·뜻은 content/ati-simile-ko.json (scripts/build-similes.ts 가 합친다).
"""
import os
ROOT=os.path.join(os.path.dirname(os.path.abspath(__file__)),"..")
import re,html,json,collections,sys
src=open(sys.argv[1],encoding="utf-8",errors="replace").read()
src=src[src.find("<dl"):src.rfind("</dl>")]
idx=json.load(open(os.path.join(ROOT,"public/data/sutta-index.json")))
ids=[s["id"] for s in idx]; idset=set(ids)
def rng_find(prefix,a,b):
    for i in ids:
        m=re.fullmatch(re.escape(prefix)+r"(\d+)\.(\d+)-(\d+)",i) if b is not None else re.fullmatch(re.escape(prefix)+r"(\d+)-(\d+)",i)
        if not m: continue
        if b is not None and int(m[1])==a and int(m[2])<=b<=int(m[3]): return i
        if b is None and int(m[1])<=a<=int(m[2]): return i
    return None
def res(book,a,b=None):
    c=f"{book}{a}" if b is None else f"{book}{a}.{b}"
    return c if c in idset else rng_find(book,a,b)
TXT={"DN":"dn","MN":"mn","SN":"sn","AN":"an","Snp":"snp","Sn":"snp","Ud":"ud","Iti":"iti","Thag":"thag","Thig":"thig","Khp":"kp","Dhp":"dhp","Miln":"mil"}
clean=lambda s: re.sub(r"\s+"," ",html.unescape(re.sub(r"<[^>]+>","",s))).strip()
def to_id(href,text):
    t=clean(text); p=href.split("#")[0]; anchor=href.split("#")[1] if "#" in href else ""
    m=re.search(r"tipitaka/(dn)/dn\.(\d+)x?\.",p) or re.search(r"tipitaka/(mn)/mn\.(\d+)x?\.",p)
    if m: return res(m[1],int(m[2]))
    m=re.search(r"tipitaka/(sn|an)/\w+/[a-z]+(\d+)\.(\d+)(?:-\d+)?x?\.",p)
    if m: return res(m[1],int(m[2]),int(m[3]))
    m=re.search(r"kn/(snp|ud|thag|thig)/\w+\.(\d+)\.(\d+)\.",p)
    if m: return res(m[1],int(m[2]),int(m[3]))
    if "/kn/dhp/" in p:
        v=re.search(r"Dhp\s+(\d+)",t) or re.search(r"dhp-(\d+)",anchor)
        return res("dhp",int(v[1])) if v else None
    if "/kn/khp/" in p:
        m=re.search(r"khp\.(\d+)\.",p); return res("kp",int(m[1]))
    MILN={"2-1-08":"mil3.1.8","2-1-14":"mil3.1.15","2-3-08":"mil3.3.8","2-3-09":"mil3.3.9","2-3-10":"mil3.3.10","2-3-11":"mil3.3.11","2-3-12":"mil3.3.12","2-3-13":"mil3.3.13","2-3-14":"mil3.3.14","3-5-05":"mil3.5.5"}
    m=re.search(r"miln-(\d-\d-\d\d)",anchor)
    if m: return MILN.get(m[1])
    m=re.search(r"kn/iti/.*#\w+?(\d+)[a-z]?$",href)
    if "/kn/iti/" in p and not re.match(r"Iti",t) and m: return res("iti",int(m[1]))
    # 범위 파일·x 파일·밀린다: 글자 번호로
    m=re.match(r"(Iti|Thag|Thig|Ud|Snp|Sn)\s+(\d+)(?:\.(\d+))?",t)
    if m: return res(TXT[m[1]],int(m[2]),int(m[3]) if m[3] else None)
    return None
out=[]; bad=[]
for m in re.finditer(r"<dt\b[^>]*>(.*?)</dt>\s*<dd\b[^>]*>(.*?)</dd>",src,re.S):
    name=clean(m[1]).rstrip(":").strip()
    fixm=re.match(r'(.*?)\s*\{([^}]*)\}"?$',name)
    if fixm: name=fixm[1]
    body=re.split(r"\.?\s*See also\b",m[2])[0]
    note=re.search(r"\(<b>Note:</b>(.*)\)\s*$",body,re.S)
    if fixm:
        for it in items: it["m"]=it["m"] or fixm[2]
    if note: body=body[:note.start()]
    toks=re.findall(r"(\{[^}]*\})|<a\s+href=[\"'](tipitaka/[^\"']+)[\"'][^>]*>(.*?)</a>|(<a\s+href=\"#[^\"]*\"[^>]*>.*?</a>)|([;,])|([^{}<;,]+|<[^>]+>)",body,re.S)
    var="";mean="";items=[];pending="";refpre="";dflt="";last=""
    lead=re.match(r"\s*\{([^}]*)\}\s*[^<\s]",body)
    if lead: dflt=clean(lead[1])
    for br,href,lt,xref,sep,txt in toks:
        last="br" if br else "link" if href else "sep" if sep else ("txt" if txt and clean(txt) else last)
        if br: mean=clean(br[1:-1]); var=(var+" "+pending).strip() if pending else var; pending=""
        elif href:
            if pending: var=(var+" "+pending).strip(); pending=""
            lab=clean(lt)
            if refpre and re.fullmatch(r"[a-z]",lab): lab=refpre+" "+lab
            sid=to_id(href,lt); a=href.split("#")[1] if "#" in href else ""
            rec={"v":var,"m":mean,"ref":lab,"s":sid,"a":a,"href":href}
            items.append(rec)
            if not sid: bad.append((name,clean(lt),href))
        elif sep==";": var="";mean=dflt;pending=""
        elif sep==",":
            if last=="link": pending=""
        elif txt:
            c=clean(txt)
            rp=re.match(r"^(.*?)\s*\b((?:DN|MN|SN|AN|Sn|Snp|Iti|Ud|Thag|Thig|Dhp)\s+[\d.]+)\s*\($",c)
            if rp: refpre=rp[2]; c=rp[1]
            for bm in re.finditer(r"\b(DN|MN|SN|AN|Snp|Sn|Iti|Ud|Thag|Thig|Dhp)\s+(\d+)(?:\.(\d+))?\s*$",c):
                bb=TXT[bm[1]]; sid=res(bb,int(bm[2]),int(bm[3]) if bm[3] else None)
                vv=(var+" "+(pending+" "+c[:bm.start()]).strip()).strip()
                items.append({"v":vv,"m":mean,"ref":bm[0].strip(),"s":sid,"a":"","href":"","bare":True})
                if not sid: bad.append((name,bm[0],""))
                var=vv; pending=""; c=""; last="link"
            if c.startswith(")"): refpre=""; c=c.lstrip(") ").strip()
            if c and c not in("(",")","(see","see"): pending=(pending+" "+c).strip()
    if fixm:
        for it in items: it["m"]=it["m"] or fixm[2]
    if note:
        for href,lt in re.findall(r"<a\s+href=[\"'](tipitaka/[^\"']+)[\"'][^>]*>(.*?)</a>",note[1]):
            items.append({"v":"","m":"","ref":clean(lt),"s":to_id(href,lt),"a":"","href":href,"note":"kisagotami"})
    if items: out.append({"en":name,"items":items})
def dhp_key(sid,ref):
    v=re.match(r"Dhp\s+(\d+)",ref)
    if not v or not sid: return None
    p=os.path.join(ROOT,"public/data/suttas",sid,"pli-ms.json")
    keys=[x["key"] for x in json.load(open(p))["segments"]] if os.path.exists(p) else []
    return next((k for k in keys if k.startswith(f"dhp{v[1]}:") and not k.split(":")[1].startswith("0")),None)
for e in out:
    for it in e["items"]:
        for x in ("href","a","bare"): it.pop(x,None)
        k=dhp_key(it["s"],it["ref"])
        if k: it["k"]=k
        if it.get("note"): it["note"]=True
json.dump(out,open(os.path.join(ROOT,"content/ati-similes.json"),"w"),ensure_ascii=False,indent=1)
n=sum(len(x["items"]) for x in out)
print("비유",len(out),"참조",n,"못 맞춤",len(bad))
for b in bad: print(" ",b)
