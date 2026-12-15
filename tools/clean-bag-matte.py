# Remove only the edge-connected dark matte of the existing opaque bag art.
# This is an asset-format correction, not a redraw. Interior outlines stay intact.
from pathlib import Path
from PIL import Image
from collections import deque

for path in sorted(Path("assets/bags").glob("*.webp")):
    with Image.open(path) as source:
        im=source.convert("RGBA")
    w,h=im.size
    pix=im.load()
    corners=[pix[0,0],pix[w-1,0],pix[0,h-1],pix[w-1,h-1]]
    if im.getchannel("A").getextrema()[0]<255:
        print(path.name,"already transparent")
        continue
    assert all(max(c[:3])<=35 for c in corners), (path.name,corners)
    # Low-luminance connected border only. Avoid erasing enclosed dark details.
    def eligible(x,y):
        r,g,b,a=pix[x,y]
        return max(r,g,b)<=34 and max(r,g,b)-min(r,g,b)<=20
    seen=set()
    q=deque((x,y) for x,y in [(x,0) for x in range(w)]+[(x,h-1) for x in range(w)]+[(0,y) for y in range(h)]+[(w-1,y) for y in range(h)] if eligible(x,y))
    while q:
        x,y=q.popleft()
        if (x,y) in seen or not eligible(x,y):continue
        seen.add((x,y))
        for nx,ny in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=nx<w and 0<=ny<h and (nx,ny) not in seen:q.append((nx,ny))
    assert len(seen)>w*h*.08 and len(seen)<w*h*.92,(path.name,len(seen),w*h)
    for x,y in seen:pix[x,y]=(0,0,0,0)
    # Preserve all other pixels, including the original artwork and shadows.
    im.save(path,"WEBP",lossless=True,method=6,exact=True)
    with Image.open(path) as check:
        assert check.mode=="RGBA" and check.size==(w,h)
        assert check.getchannel("A").getextrema()==(0,255)
    print(path.name, w,h, "removed",round(100*len(seen)/(w*h),1),"percent matte",path.stat().st_size,"bytes")
