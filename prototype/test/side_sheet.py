"""Dump recolored side-avatar frames at 4x from the live page."""
import json, subprocess, base64, sys, pathlib
import pathlib
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"
js = """(()=>{const specs=%s;const rows=[];let W=0;
for(const sp of specs){const px=heroPixels(sp),sh=px.sh,aw=sh.aw?sh.aw():sh.cw*sh.cols;const A=sh.anims;
 for(const k of ['idle','run','attack','attack2']){const n=Math.min(8,A[k][1]);rows.push({px,sh,aw,row:A[k][0],n});W=Math.max(W,n*sh.cw);}}
let H=rows.reduce((a,r)=>a+r.sh.ch,0);const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');const im=g.createImageData(W,H);const d=new Uint32Array(im.data.buffer);d.fill(0xff2a3a2a);
let y0=0;for(const r of rows){for(let i=0;i<r.n;i++)for(let y=0;y<r.sh.ch;y++)for(let x=0;x<r.sh.cw;x++){const v=r.px[(r.row*r.sh.ch+y)*r.aw+i*r.sh.cw+x];if(v)d[(y0+y)*W+i*r.sh.cw+x]=v;}y0+=r.sh.ch;}
g.putImageData(im,0,0);return c.toDataURL();})()""" % sys.argv[1]
r = subprocess.run(["python3","test/play.py",json.dumps([["wait",2500],["eval",js]])],capture_output=True,text=True)
l=[x for x in r.stdout.splitlines() if x.startswith("eval:")]
if not l: print(r.stdout[-800:], r.stderr[-800:]); sys.exit(1)
(OUT/"side_raw.png").write_bytes(base64.b64decode(l[0].split(",",1)[1]))
from PIL import Image
im=Image.open(OUT/"side_raw.png"); im=im.resize((im.width*3,im.height*3),Image.NEAREST); im.save(OUT/(sys.argv[2]+".png")); print(im.size)
