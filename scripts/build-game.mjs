/* Builds the game prototype into game-dist/ (same concatenation as prototype/build.py, without needing Python). */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const order = ["core.js", "rig.js", "assets.js", "items.js", "hero2d.js", "icons.js", "world.js", "game.js", "life.js", "ruins.js", "kingdom.js", "app.js", "onboard.js", "ui.js"];
const js = order.map((f) => readFileSync(`prototype/src/${f}`, "utf8")).join("\n");
const html = readFileSync("prototype/page.html", "utf8").replace("{{SCRIPTS}}", () => js);
mkdirSync("game-dist", { recursive: true });
writeFileSync("game-dist/refugio-life-quest.html", html);
console.log("game-dist/refugio-life-quest.html", Math.round(html.length / 1024), "KB");
