"""코덱스가 그린 음식 그림 묶음을 하나씩 오려 src/img/{종류}.webp로 만든다. 그림을 바꿨을 때만 돌린다.
사용: python cut_foods.py <그림 폴더>  (sheets.json과 sheet0.png, sheet1.png … 가 든 폴더)"""
import base64, json, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from common import HERE

# 칸마다 그림이 있는 곳만 찾아 200×144 안에 맞춘다. 옆 칸에서 넘어온 조각은 가장 큰 덩어리가 아니므로 버려진다
CUT = """async([src,names])=>{const im=new Image();im.src=src;await im.decode();const W=im.width,H=im.height,s=new OffscreenCanvas(W,H),x=s.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
const d=x.getImageData(0,0,W,H),n=W*H,own=new Int32Array(n),blobs=[];for(let i=0;i<n;i++){if(own[i]||d.data[i*4+3]<100)continue;const id=blobs.length+1,b={id,a:0,l:W,r:0,t:H,b:0},q=[i];own[i]=id;while(q.length){const p=q.pop(),px=p%W,py=p/W|0;b.a++;if(px<b.l)b.l=px;if(px>b.r)b.r=px;if(py<b.t)b.t=py;if(py>b.b)b.b=py;for(const[k,ok]of[[p-1,px],[p+1,px<W-1],[p-W,py],[p+W,py<H-1]])if(ok&&!own[k]&&d.data[k*4+3]>=100){own[k]=id;q.push(k)}}blobs.push(b)}
const cols={1:1,10:5}[names.length]||3,rows=names.length/cols,out=[];for(let c=0;c<names.length;c++){const m=blobs.filter(b=>b.a>250&&Math.floor((b.l+b.r)/2/W*cols)==c%cols&&Math.floor((b.t+b.b)/2/H*rows)==(c/cols|0));if(!m.length){out.push([names[c],null]);continue}
const l=Math.min(...m.map(b=>b.l))-2,r=Math.max(...m.map(b=>b.r))+3,t=Math.min(...m.map(b=>b.t))-2,b=Math.max(...m.map(b=>b.b))+3,k=Math.min(200/(r-l),144/(b-t)),w=(r-l)*k,h=(b-t)*k,o=new OffscreenCanvas(200,144),y=o.getContext('2d');y.imageSmoothingQuality='high';y.drawImage(s,l,t,r-l,b-t,(200-w)/2,144-h,w,h);
const u=new Uint8Array(await(await o.convertToBlob({type:'image/webp',quality:.82})).arrayBuffer());out.push([names[c],btoa(String.fromCharCode(...u)),m.length,l<=0||t<=0||r>=W||b>=H])}return out}"""

if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf8"); folder, out = Path(sys.argv[1]), HERE / "src" / "img"; out.mkdir(parents=True, exist_ok=True); total = 0
    with sync_playwright() as p:
        b = p.chromium.launch(channel="chrome"); page = b.new_page()
        for n, foods in enumerate(json.loads((folder / "sheets.json").read_text(encoding="utf8"))):
            src = "data:image/png;base64," + base64.b64encode((folder / f"sheet{n}.png").read_bytes()).decode()
            for name, data, *info in page.evaluate(CUT, [src, [k for k, _ in foods]]):
                if name.endswith('_egg'): continue   # 다시 그려서 안 쓰는 것
                if not data: print("없음", name); continue
                raw = base64.b64decode(data); (out / f"{name}.webp").write_bytes(raw); total += len(raw)
                if info[1]: print("가장자리에 닿음", name)
        b.close()
    print("그림", len(list(out.glob("*.webp"))), f"{total/1024:.0f}KB")
