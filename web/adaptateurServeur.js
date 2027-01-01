// Les fichiers vivent sur le serveur (DATA_DIR), plus sur l'appareil.
export async function api(url, options = {}) {
  const r = await fetch(url, { ...options, credentials: "same-origin", headers: { "x-app": "1" } });
  if (r.status === 401) { location.reload(); await new Promise(() => {}); } // session expiree : retour aux jeux
  if (!r.ok) throw new Error(`Erreur serveur ${r.status}`);
  return r;
}
const url = (op, racine, relatif = "") =>
  `/api/fs/${op}?p=${encodeURIComponent(racine.sousDossier + (relatif ? "/" + relatif : ""))}`;

// Une lecture ou ecriture ratee ne doit jamais passer inapercue (sinon
// l'application croirait les donnees vides et pourrait les ecraser).
async function strict(promesse) {
  try { return await promesse; } catch (e) {
    alert("Connexion au serveur perdue : la derniere operation n'est pas enregistree. La page va se recharger.");
    location.reload();
    await new Promise(() => {});
  }
}
const lire = (racine, rel) => strict(api(url("read", racine, rel)).then((r) => r.arrayBuffer()));
const ecrire = (racine, rel, body) => strict(api(url("write", racine, rel), { method: "POST", body }));

export const adaptateurServeur = {
  lister: (racine) => strict(api(url("list", racine)).then((r) => r.json())),
  lireTexte: async (racine, rel) => new TextDecoder().decode(await lire(racine, rel)),
  lireBinaire: async (racine, rel) => new Uint8Array(await lire(racine, rel)),
  ecrireTexte: ecrire,
  ecrireBinaire: ecrire,
  supprimer: (racine, rel) => strict(api(url("delete", racine, rel), { method: "POST" })),
  creerDossier: (racine, rel) => strict(api(url("mkdir", racine, rel), { method: "POST" })),
  supprimerDossier: (racine) => api(url("delete", racine), { method: "POST" }),
  uri: async (racine, rel) => rel,
};
