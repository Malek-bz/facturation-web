import "../src/styles.css";
import "../mobile/src/mobile.css";
import * as stockage from "../mobile/src/plateforme/stockage.js";
import { installerDansPage } from "../mobile/src/plateforme/polices.js";
import { installerCoque } from "../mobile/src/plateforme/coque.js";
import { app } from "../mobile/shims/electron.js";
import { adaptateurServeur, api } from "./adaptateurServeur.js";

// Generation des PDF par le Chromium du serveur.
window.__genererPdfTest = async (html) => (await api("/api/pdf", { method: "POST", body: html })).text();

// Retour aux jeux apres 4 minutes sans activite. L'heure est comparee (et pas
// un simple minuteur) pour que la mise en veille de l'ordinateur compte aussi.
function verrouAuto() {
  const LIMITE = 4 * 60e3;
  let dernier = Date.now(), dernierPing = Date.now(), fini = false;
  async function verrouiller() {
    if (fini) return;
    fini = true;
    try {
      await Promise.race([stockage.vider(), new Promise((r) => setTimeout(r, 5000))]);
      await api("/api/lock", { method: "POST" });
    } finally { location.reload(); }
  }
  const verifier = () => { if (Date.now() - dernier >= LIMITE) verrouiller(); };
  const activite = () => {
    verifier();
    if (fini) return;
    dernier = Date.now();
    if (dernier - dernierPing > 20e3) { dernierPing = dernier; api("/api/ping", { method: "POST" }).catch(() => {}); }
  };
  for (const e of ["pointerdown", "pointermove", "keydown", "wheel", "touchstart"]) addEventListener(e, activite, { capture: true, passive: true });
  setInterval(verifier, 5000);
  document.addEventListener("visibilitychange", verifier);
}

function boutonVerrou() {
  const b = document.createElement("button");
  b.textContent = "🎮";
  b.title = "Verrouiller";
  b.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:9999;font-size:20px;padding:6px 10px;border-radius:8px;cursor:pointer";
  b.onclick = async () => { await stockage.vider(); await api("/api/lock", { method: "POST" }); location.reload(); };
  document.body.append(b);
  addEventListener("beforeunload", (e) => { if (stockage._etat().enAttente.size) e.preventDefault(); });
}

async function demarrer() {
  installerDansPage();
  await stockage.initialiser(adaptateurServeur);
  await import("../electron/main.js");
  await app.__demarrer();
  await new Promise((r) => setTimeout(r, 0));
  await import("../electron/preload.js");
  installerCoque();
  await import("../src/main.jsx");
  boutonVerrou();
  verrouAuto();
}
demarrer().catch((e) => { console.error(e); document.body.textContent = "Erreur de demarrage : " + e.message; });
