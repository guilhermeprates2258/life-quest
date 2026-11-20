"""Render a JS expression (returning a dataURL) on a page that loads the given src files; save upscaled PNG."""
import sys, base64, pathlib
import pathlib
from playwright.sync_api import sync_playwright
from PIL import Image
SRC = pathlib.Path(__file__).resolve().parents[1].joinpath("src")
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"
files = sys.argv[1].split(","); expr = pathlib.Path(sys.argv[2]).read_text(); name = sys.argv[3]
scale = int(sys.argv[4]) if len(sys.argv) > 4 else 3
code = "\n".join((SRC / f).read_text() for f in files)
p = OUT / "t.html"; p.write_text("<!doctype html><html><body><script>" + code + "</script></body></html>")
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error","log") else None)
    pg.goto(p.as_uri())
    import time; t=time.time()
    data = pg.evaluate(expr)
    print("eval %.2fs" % (time.time()-t))
    b.close()
if errs: print("MSG", errs[:10])
raw = base64.b64decode(data.split(",")[1]); (OUT / f"{name}-raw.png").write_bytes(raw)
im = Image.open(OUT / f"{name}-raw.png"); im.resize((im.width*scale, im.height*scale), Image.NEAREST).save(OUT / f"{name}.png")
print("saved", OUT / f"{name}.png", im.size)
