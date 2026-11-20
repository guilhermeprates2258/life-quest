import pathlib
root = pathlib.Path(__file__).parent
order = ["core.js", "rig.js", "sprdata.js", "sprite.js", "forge-ui.js"]
js = "\n".join((root / "src" / f).read_text() for f in order)
html = (root / "forge.html").read_text().replace("{{SCRIPTS}}", js)
out = root / "forja-de-personagens.html"
out.write_text(html)
print("built", out, len(html)//1024, "KB")
