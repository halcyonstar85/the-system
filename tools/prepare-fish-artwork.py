"""Prepare the 163 approved fal assets without any generation or paid calls."""
import concurrent.futures, hashlib, io, json, pathlib, urllib.request, time
from PIL import Image, ImageOps

ROOT=pathlib.Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/"tools/fish-artwork-sources.json").read_text(encoding="utf-8"))
OUT=ROOT/"assets/illustrated/fish"
OUT.mkdir(parents=True, exist_ok=True)
SIZE=256
MARGIN=12

def prepare(row):
    path=OUT/row["file"]
    if row["source"]=="local":
        return {"name":row["name"],"file":row["file"],"status":"local-pending"}
    if not row["url"].startswith("https://v3b.fal.media/"):
        raise ValueError("Unexpected source host")
    for n in range(3):
        try:
            req=urllib.request.Request(row["url"],headers={"User-Agent":"The-System-Artwork-Preparation/1.0"})
            with urllib.request.urlopen(req,timeout=45) as resp:
                raw=resp.read(20*1024*1024+1)
            if len(raw)>20*1024*1024: raise ValueError("Source too large")
            with Image.open(io.BytesIO(raw)) as source:
                if source.format!="PNG" or source.size!=(1024,1024):
                    raise ValueError(f"Unexpected source {source.format} {source.size}")
                im=source.convert("RGBA")
            alpha=im.getchannel("A")
            if alpha.getextrema()[0]==255: raise ValueError("Source has no alpha transparency")
            box=alpha.getbbox()
            if not box: raise ValueError("Empty image")
            im=im.crop(box)
            im.thumbnail((SIZE-2*MARGIN,SIZE-2*MARGIN),Image.Resampling.LANCZOS)
            canvas=Image.new("RGBA",(SIZE,SIZE))
            canvas.alpha_composite(im,((SIZE-im.width)//2,(SIZE-im.height)//2))
            canvas.save(path,"WEBP",quality=90,method=6,exact=True)
            with Image.open(path) as check:
                if check.size!=(SIZE,SIZE) or check.mode!="RGBA" or check.getchannel("A").getextrema()[0]!=0:
                    raise ValueError("Invalid output")
            return {"name":row["name"],"file":row["file"],"status":"ready","bytes":path.stat().st_size,"sha256":hashlib.sha256(path.read_bytes()).hexdigest()}
        except Exception as e:
            error=str(e)
            if n<2: time.sleep(n+1)
    return {"name":row["name"],"file":row["file"],"status":"failed","error":error}

with concurrent.futures.ThreadPoolExecutor(max_workers=12) as pool:
    report=list(pool.map(prepare,DATA))
(ROOT/"tools/fish-artwork-report.json").write_text(json.dumps(report,indent=2,ensure_ascii=False)+"\n",encoding="utf-8")
ready=sum(r["status"]=="ready" for r in report)
failed=[r for r in report if r["status"]=="failed"]
print(f"Ready: {ready}; local pending: {len(report)-ready-len(failed)}; failed: {len(failed)}")
for r in failed: print(r)
if failed or ready!=163: raise SystemExit(1)
