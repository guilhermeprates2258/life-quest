/* Builds the game prototype into game-dist/ (same concatenation as prototype/build.py, without needing Python). */
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const order = ["core.js", "rig.js", "assets.js", "items.js", "hero2d.js", "icons.js", "world.js", "game.js", "life.js", "ruins.js", "kingdom.js", "pad.js", "app.js", "onboard.js", "ui.js", "chest.js", "meta.js"];
/* LF only: a Windows checkout (core.autocrlf) gives CRLF, and browsers turn CRLF into LF inside <script> before checking
   the CSP hash, so a CRLF build would be refused while the server hashed the CRLF text. */
const lf = (s) => s.replace(/\r\n?/g, "\n");
const js = order.map((f) => lf(readFileSync(`prototype/src/${f}`, "utf8"))).join("\n");
const html = lf(readFileSync("prototype/page.html", "utf8")).replace("{{SCRIPTS}}", () => js);
mkdirSync("game-dist", { recursive: true });
writeFileSync("game-dist/refugio-life-quest.html", html);
console.log("game-dist/refugio-life-quest.html", Math.round(html.length / 1024), "KB");

/* The game's fonts are served from this site instead of Google Fonts (privacy, and the game's strict CSP).
   Open Font License files, copied from the @fontsource packages into public/fontes. */
import { copyFileSync } from "node:fs";
const FONTS = [
  ["silkscreen", "silkscreen-latin-400-normal.woff2"], ["silkscreen", "silkscreen-latin-700-normal.woff2"],
  ["pixelify-sans", "pixelify-sans-latin-400-normal.woff2"], ["pixelify-sans", "pixelify-sans-latin-600-normal.woff2"], ["pixelify-sans", "pixelify-sans-latin-700-normal.woff2"],
  ["inter", "inter-latin-400-normal.woff2"], ["inter", "inter-latin-500-normal.woff2"], ["inter", "inter-latin-600-normal.woff2"],
];
mkdirSync("public/fontes", { recursive: true });
for (const [pkg, file] of FONTS) copyFileSync(`node_modules/@fontsource/${pkg}/files/${file}`, `public/fontes/${file}`);
console.log("public/fontes", FONTS.length, "fonts");
