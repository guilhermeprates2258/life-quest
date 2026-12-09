import pathlib
root = pathlib.Path(__file__).parent
order = ["core.js", "rig.js", "assets.js", "items.js", "hero2d.js", "icons.js", "world.js", "game.js", "life.js", "ruins.js", "kingdom.js", "pad.js", "app.js", "onboard.js", "ui.js", "chest.js", "meta.js"]
js = "\n".join((root / "src" / f).read_text() for f in order)
html = (root / "page.html").read_text().replace("{{SCRIPTS}}", js)
out = root / "refugio-life-quest.html"
out.write_text(html)
print("built", out, len(html)//1024, "KB")
