"""Load the built page, run the sim deterministically, take screenshots at chosen moments."""
import sys, json, pathlib
import pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"
SRC = pathlib.Path(__file__).resolve().parents[1].joinpath("refugio-life-quest.html").read_text()
wrapped = ('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover">'
           '<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom)}body{margin:0;font:14px system-ui}img{max-width:100%}[hidden]{display:none!important}</style>'
           '</head><body>' + SRC + '</body></html>')
page = OUT / "page.html"; page.write_text(wrapped)
plan = json.loads(sys.argv[1]) if len(sys.argv) > 1 else [["shot","a"]]
vw = int(sys.argv[2]) if len(sys.argv) > 2 else 1280
vh = int(sys.argv[3]) if len(sys.argv) > 3 else 860
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": vw, "height": vh}, device_scale_factor=1)
    errs = []
    pg.on("console", lambda m: errs.append(f"{m.type}: {m.text}") if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errs.append(f"pageerror: {e}"))
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(page.as_uri())
    pg.wait_for_timeout(400)
    # freeze rAF loop: we drive steps manually
    pg.evaluate("window.__steps = (n, dt) => { for (let i=0;i<n;i++) LQ.step(dt, performance.now()); }")
    for cmd in plan:
        if cmd[0] == "run": pg.evaluate(f"__steps({int(cmd[1]*30)}, 1/30)")
        elif cmd[0] == "eval": print("eval:", pg.evaluate(cmd[1]))
        elif cmd[0] == "click": pg.click(cmd[1])
        elif cmd[0] == "wait": pg.wait_for_timeout(cmd[1])
        elif cmd[0] == "shot":
            pg.screenshot(path=str(OUT / f"{cmd[1]}.png"), full_page=cmd[2] if len(cmd) > 2 else False)
            print("shot", cmd[1])
    print("scrollWidth", pg.evaluate("document.documentElement.scrollWidth"), "vw", vw)
    print("ERRORS:", errs[:10])
    b.close()
