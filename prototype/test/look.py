"""Screenshots centred on world points of a scene. usage: look.py scene name:x,y ..."""
import json, subprocess, sys
scene = sys.argv[1]
steps = [["wait", 4000], ["eval", "(G.firstHorde=true,1)"]]
if scene != 'city': steps += [["click", "[data-scene=forest]"], ["wait", 14000]]
for a in sys.argv[2:]:
    n, xy = a.split(':'); x, y = xy.split(',')
    steps += [["eval", f"(()=>{{const p=proj(A.S.cam,{x},{y},0);A.manual=true;A.vx=p[0]-A.vw/2;A.vy=p[1]-A.vh/2;return 1}})()"], ["run", 0.4], ["shot", n]]
r = subprocess.run(["python3", "test/play.py", json.dumps(steps), "1280", "800"], capture_output=True, text=True)
print('\n'.join(l for l in r.stdout.splitlines() if 'scroll' not in l)[-600:])
