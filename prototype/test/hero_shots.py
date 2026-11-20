"""Run the sim and save crops around the hero at several moments."""
import sys, json, pathlib, subprocess
import pathlib
from PIL import Image
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"
times = [float(x) for x in sys.argv[1].split(',')]
plan = [["wait", 2500]]
loc = "(()=>{const r=document.getElementById('cv').getBoundingClientRect();const h=G.hero;const p=proj(A.S.cam,h.x,h.y,0);const k=r.width/A.vw;return [r.left+(p[0]-A.vxR)*k, r.top+(p[1]-A.vyR)*k, k, h.anim, G.threat.phase, h.hidden].join(',')})()"
prev = 0
for i, t in enumerate(times):
    plan.append(["run", t - prev]); prev = t
    plan.append(["shot", f"h{i}"]); plan.append(["eval", loc])
r = subprocess.run(["python3", "test/play.py", json.dumps(plan), "1280", "860"], capture_output=True, text=True)
evals = [l for l in r.stdout.splitlines() if l.startswith("eval:")]
print(r.stdout[-300:], r.stderr[-500:])
crops = []
for i, e in enumerate(evals):
    x, y, k, anim, phase, hidden = e[6:].split(',')
    x, y = float(x), float(y)
    im = Image.open(OUT / f"h{i}.png")
    c = im.crop((int(x) - 110, int(y) - 120, int(x) + 110, int(y) + 50)).resize((440, 340), Image.NEAREST)
    crops.append((c, f"{times[i]}s {anim} {phase}"))
W = 440 * min(4, len(crops)); H = 340 * ((len(crops) + 3) // 4)
sheet = Image.new("RGB", (W, H), (20, 20, 28))
for i, (c, lab) in enumerate(crops):
    sheet.paste(c, ((i % 4) * 440, (i // 4) * 340)); print(i, lab)
sheet.save(OUT / "heroes.png")
