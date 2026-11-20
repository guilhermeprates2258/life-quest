"""Dump the whole static map of a scene (half size) with a world-coordinate grid. usage: mapshot.py <scene> <out>"""
import json, subprocess, base64, sys, pathlib
import pathlib
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"
scene, name = sys.argv[1], sys.argv[2]
js = """(()=>{const S=A.S,rb=S.rb,c=document.createElement('canvas');c.width=rb.w;c.height=rb.h;const g=c.getContext('2d');const im=g.createImageData(rb.w,rb.h);new Uint32Array(im.data.buffer).set(rb.col.map(v=>v|0xff000000));g.putImageData(im,0,0);
g.font='bold 14px monospace';for(let x=Math.ceil(MAP.x0/4)*4;x<=MAP.x1;x+=4)for(let y=Math.ceil(MAP.y0/4)*4;y<=MAP.y1;y+=4){const [px,py]=proj(S.cam,x,y,0);g.fillStyle='#ff0';g.fillRect(px-2,py-2,4,4);if((x%8===0)&&(y%8===0)){g.fillStyle='#000';g.fillText(x+','+y,px+3,py-3);g.fillStyle='#fff';g.fillText(x+','+y,px+2,py-4);}}
const d=document.createElement('canvas');d.width=rb.w>>1;d.height=rb.h>>1;const dg=d.getContext('2d');dg.drawImage(c,0,0,d.width,d.height);return d.toDataURL();})()"""
steps = [["wait", 4000]]
if scene == 'forest': steps += [["eval", "(G.firstHorde=true,1)"], ["click", "[data-scene=forest]"], ["wait", 12000]]
steps += [["eval", js]]
r = subprocess.run(["python3", "test/play.py", json.dumps(steps), "1280", "800"], capture_output=True, text=True)
l = [x for x in r.stdout.splitlines() if x.startswith("eval: data")]
if not l: print(r.stdout[-1500:], r.stderr[-800:]); sys.exit(1)
(OUT / (name + ".png")).write_bytes(base64.b64decode(l[0].split(",", 1)[1])); print('ok')
