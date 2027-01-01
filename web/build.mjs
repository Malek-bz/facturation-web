// Meme recette que mobile/scripts/build.mjs, avec l'entree web.
import { readFileSync, writeFileSync } from "node:fs";
const src = new URL("../mobile/scripts/build.mjs", import.meta.url);
const tmp = new URL("../mobile/scripts/.build-web.mjs", import.meta.url);
let code = readFileSync(src, "utf-8")
  .replace('join(mobile, "www")', 'join(racine, "web/dist")')
  .replace('join(mobile, "src/main-mobile.js")', 'join(racine, "web/main-web.js")');
writeFileSync(tmp, code);
await import(tmp.href);
(await import("node:fs")).rmSync(tmp);
