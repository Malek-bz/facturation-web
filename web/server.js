"use strict";
const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const crypto = require("node:crypto");
const { chromium } = require("playwright");

const DATA = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const DIST = path.join(__dirname, "dist");
// GATE_PATTERN : vos coups X dans une partie (cases 1-9), ex. "4692"
const normal = (s) => String(s).replace(/[^1-9]/g, "");
const SECRET = normal(process.env.GATE_PATTERN || "");
if (SECRET.length < 3 || SECRET.length > 5) {
  console.error('Set GATE_PATTERN to your X moves, e.g. GATE_PATTERN="4692"');
  process.exit(1);
}
const sha = (s) => crypto.createHash("sha256").update(s).digest();
const sessions = new Map(); // token -> expiration
const HOURS = 8;
const IDLE = 4.5 * 60e3; // prolongee seulement par /api/ping (activite reelle)
let fails = [];

const token = (req) => (req.headers.cookie || "").match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1];
const authed = (req) => (sessions.get(token(req)) || 0) > Date.now();

async function body(req, max = 60e6) {
  const chunks = [];
  let n = 0;
  for await (const c of req) {
    if ((n += c.length) > max) throw new Error("too large");
    chunks.push(c);
  }
  return Buffer.concat(chunks);
}
function send(res, code, data = "", type = "text/plain; charset=utf-8", extra = {}) {
  res.writeHead(code, { "content-type": type, "cache-control": "no-store", "x-frame-options": "DENY",
    "x-content-type-options": "nosniff", "referrer-policy": "no-referrer", ...extra });
  res.end(data);
}
function safe(p) {
  const full = path.resolve(DATA, p || "");
  if (!full.startsWith(DATA + path.sep)) throw new Error("bad path");
  return full;
}
async function list(base, rel = "", out = []) {
  let entries = [];
  try { entries = await fs.readdir(path.join(base, rel), { withFileTypes: true }); }
  catch (e) { if (e.code !== "ENOENT") throw e; }
  for (const e of entries) {
    const relatif = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) { out.push({ relatif, type: "directory" }); await list(base, relatif, out); }
    else {
      const s = await fs.stat(path.join(base, relatif));
      out.push({ relatif, type: "file", taille: s.size, mtimeMs: s.mtimeMs });
    }
  }
  return out;
}
let browser;
async function pdf(html) {
  browser ||= await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await ctx.newPage();
    await page.route("**/*", (r) => (r.request().url().startsWith("data:") ? r.continue() : r.abort()));
    await page.setContent(html, { waitUntil: "load" });
    return await page.pdf({ format: "A4", printBackground: true, preferCSSPageSize: true });
  } finally { await ctx.close(); }
}
const TYPES = { ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".html": "text/html; charset=utf-8" };

http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, "http://x");
    const post = req.method === "POST";
    if (post && req.headers["x-app"] !== "1") return send(res, 403);

    if (post && u.pathname === "/api/play") {
      const guess = normal(await body(req, 100));
      if (guess.length !== SECRET.length) return send(res, 204); // pas encore un essai complet
      // 10 essais rates par heure, au total.
      fails = fails.filter((x) => x > Date.now() - 3600e3);
      if (fails.length >= 10 || !crypto.timingSafeEqual(sha(guess), sha(SECRET))) {
        if (fails.length < 10) fails.push(Date.now());
        return send(res, 204);
      }
      const t = crypto.randomBytes(32).toString("hex");
      sessions.set(t, Date.now() + IDLE);
      const secure = process.env.INSECURE_HTTP ? "" : "; Secure";
      return send(res, 200, "ok", undefined, { "set-cookie": `sid=${t}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${HOURS * 3600}${secure}` });
    }

    if (!authed(req)) {
      if (u.pathname !== "/") return send(res, 401);
      return send(res, 200, await fs.readFile(path.join(__dirname, "public/games.html")), TYPES[".html"]);
    }

    if (post && u.pathname === "/api/ping") { sessions.set(token(req), Date.now() + IDLE); return send(res, 200); }
    if (post && u.pathname === "/api/lock") { sessions.delete(token(req)); return send(res, 200); }
    if (post && u.pathname === "/api/pdf") return send(res, 200, (await pdf(String(await body(req)))).toString("base64"));
    if (u.pathname.startsWith("/api/fs/")) {
      const op = u.pathname.slice(8);
      const file = safe(u.searchParams.get("p"));
      if (op === "list") return send(res, 200, JSON.stringify(await list(file)), "application/json");
      if (op === "read") return send(res, 200, await fs.readFile(file), "application/octet-stream");
      if (!post) return send(res, 405);
      if (op === "write") {
        await fs.mkdir(path.dirname(file), { recursive: true });
        await fs.writeFile(file + ".part", await body(req), { mode: 0o600 });
        await fs.rename(file + ".part", file);
      } else if (op === "mkdir") await fs.mkdir(file, { recursive: true });
      else if (op === "delete") await fs.rm(file, { recursive: true, force: true });
      else return send(res, 404);
      return send(res, 200);
    }
    const name = u.pathname === "/" ? "index.html" : path.basename(u.pathname);
    return send(res, 200, await fs.readFile(path.join(DIST, name)), TYPES[path.extname(name)]);
  } catch (e) {
    console.error(e.message);
    if (!res.headersSent) send(res, e.code === "ENOENT" ? 404 : 500);
  }
}).listen(process.env.PORT || 3000, () => console.log("ready"));
