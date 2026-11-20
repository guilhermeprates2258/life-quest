import pathlib
import sys, pathlib
from playwright.sync_api import sync_playwright
OUT = pathlib.Path(__file__).resolve().parents[1] / "out"
SRC = pathlib.Path(__file__).resolve().parents[1].joinpath("forja-de-personagens.html").read_text()
page = OUT / "forge_page.html"
page.write_text('<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1"></head><body>' + SRC + '</body></html>')
vw = int(sys.argv[1]) if len(sys.argv) > 1 else 1280
with sync_playwright() as p:
    b = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
    pg = b.new_page(viewport={"width": vw, "height": 900}, device_scale_factor=1)
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    pg.route("**/*", lambda r: r.abort() if r.request.url.startswith("http") else r.continue_())
    pg.goto(page.as_uri()); pg.wait_for_timeout(700)
    for a in sys.argv[2:]:
        if a.startswith("click:"): pg.click(a[6:]); pg.wait_for_timeout(350)
    pg.screenshot(path=str(OUT / f"forge_{vw}.png"), full_page=True)
    print("scrollWidth", pg.evaluate("document.documentElement.scrollWidth"), "errors", errs[:5])
    b.close()
