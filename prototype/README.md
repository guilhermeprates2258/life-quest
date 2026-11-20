# Life Quest — interactive prototype

A browser prototype used to settle the game's mechanics, art direction and lore before the production app (Next.js + TypeScript, see the [project plan](../docs/project-proposal.md)) is built. It is plain JavaScript with no dependencies: one build step concatenates the modules into a single HTML page.

## What is in it

| Part | Where |
|---|---|
| **Opening (onboarding):** splash, name and age, hero creator, Balance Wheel (24 areas, 4 axes), snapshot, first Discovery questions with the evidence-quote rule, end card | `src/onboard.js`, markup and styles in `page.html` |
| **Zombie City:** isometric city with the shelter, school, park, beach; daily routine, the weekly horde driven by real activities | `src/world.js`, `src/game.js`, `src/life.js` |
| **The Ruins:** second scenario with the kingdom, market, enterable forge, farms, goblin village and the war | `src/kingdom.js`, `src/ruins.js` |
| **Hero:** sprites, colours, hair, gear, inventory with rarity, shop and base chest | `src/hero2d.js`, `src/items.js`, `src/ui.js` |
| **Engine:** software rasteriser for the isometric scene (depth buffer, pixel-art shading, outlines) | `src/core.js`, `src/rig.js`, `src/app.js` |
| **Character forge:** a separate page for designing hero variants | `forge.html`, `src/sprite.js`, `src/sprdata.js`, `src/forge-ui.js` |

## Run it

```bash
cd prototype
python3 build.py          # -> refugio-life-quest.html (open it in a browser)
python3 build_forge.py    # -> forja-de-personagens.html
```

The onboarding is stored in the browser's `localStorage`; use **Rever a abertura** at the top of the page to see it again.

## Tests and screenshots

The scripts in `test/` drive the built page with Playwright (`pip install playwright && playwright install chromium`) and write screenshots to `out/`:

```bash
python3 test/onb.py 390 844                   # walks the whole onboarding on a phone viewport
python3 test/play.py '[["wait",3000],["shot","city"]]'
python3 test/mapshot.py forest ruins_map      # full static map of a scene
python3 test/look.py forest market:-2,25      # close-ups centred on world points
```

## Art

Sprites and tiles are embedded as data URIs in `src/assets.js`. They were cut, recoloured and combined from purchased and free packs; see the credits at the bottom of the page. Those packs are licensed for use in the game but not for redistribution, so **this repository must stay private** while it contains `src/assets.js`.

The scripts in `tools/` rebuild the atlases from the original packs, which are kept outside git. Put them in `../../art-packs` (next to the repository) or point `LQ_PACKS` at their folder:

```bash
LQ_PACKS=~/Downloads/art-packs python3 tools/props3.py out/work/props3.json
python3 tools/embed_props3.py
```

Academic, non-commercial use (BYU–Idaho CSE 499 senior project).
