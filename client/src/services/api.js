// ── Centralised API helper ─────────────────────────
// Tous les appels au serveur passent par ici.
// En dev, le proxy Vite redirige /api → localhost:3001.
// En prod, le serveur Express sert aussi le build (à configurer).

const BASE = "/api";

async function request(path, options = {}) {
  const url = `${BASE}${path}`;
  const config = {
    headers: { "Content-Type": "application/json" },
    ...options,
  };
  if (config.body && typeof config.body === "object") {
    config.body = JSON.stringify(config.body);
  }
  const res = await fetch(url, config);
  let data;
  try {
    data = await res.json();
  } catch {
    // Réponse vide ou non-JSON → créer un objet vide
    data = {};
  }
  if (!res.ok) {
    throw new Error(data.error || `Erreur ${res.status}`);
  }
  return data;
}

// ── Magasins ────────────────────────────────────────
export const magasins = {
  getAll: () => request("/magasins"),
  getById: (id) => request(`/magasins/${id}`),
  create: (nom) =>
    request("/magasins", { method: "POST", body: { nom } }),
  update: (id, nom) =>
    request(`/magasins/${id}`, { method: "PUT", body: { nom } }),
};

// ── Stock ───────────────────────────────────────────
export const stock = {
  getAll: (magasinId) =>
    request(`/magasins/${magasinId}/stock`),
  getById: (id) => request(`/stock/${id}`),
  create: (magasinId, nom, prix_unitaire, quantite_initiale = 0, vente_fractionnee = false, categorie_id = null) =>
    request(`/magasins/${magasinId}/stock`, {
      method: "POST",
      body: { nom, prix_unitaire, quantite_initiale, vente_fractionnee, categorie_id },
    }),
  update: (id, nom, prix_unitaire, vente_fractionnee, categorie_id) =>
    request(`/stock/${id}`, { method: "PUT", body: { nom, prix_unitaire, vente_fractionnee, categorie_id } }),
  entree: (id, quantite) =>
    request(`/stock/${id}/entree`, {
      method: "POST",
      body: { quantite },
    }),
};

// ── Tsaky ───────────────────────────────────────────
export const tsaky = {
  getAll: (magasinId) =>
    request(`/magasins/${magasinId}/tsaky`),
  getById: (id) => request(`/tsaky/${id}`),
  create: (magasinId, nom, prix_unitaire, quantite_initiale = 0, type = "normal") =>
    request(`/magasins/${magasinId}/tsaky`, {
      method: "POST",
      body: { nom, prix_unitaire, quantite_initiale, type },
    }),
  update: (id, nom, prix_unitaire) =>
    request(`/tsaky/${id}`, { method: "PUT", body: { nom, prix_unitaire } }),
  entree: (id, quantite) =>
    request(`/tsaky/${id}/entree`, {
      method: "POST",
      body: { quantite },
    }),
};

// ── Journées ────────────────────────────────────────
export const journees = {
  getAll: (magasinId) =>
    request(`/magasins/${magasinId}/journees`),
  getEnCours: (magasinId) =>
    request(`/magasins/${magasinId}/journees/en-cours`),
  creer: (magasinId, date, methode_inventaire) =>
    request(`/magasins/${magasinId}/journees`, {
      method: "POST",
      body: { date, methode_inventaire },
    }),
  getDetail: (id) => request(`/journees/${id}`),
  inventaireStock: (journeeId, lignes) =>
    request(`/journees/${journeeId}/inventaire/stock`, {
      method: "POST",
      body: { lignes },
    }),
  inventaireTsaky: (journeeId, lignes) =>
    request(`/journees/${journeeId}/inventaire/tsaky`, {
      method: "POST",
      body: { lignes },
    }),
  ajouterDepense: (journeeId, depense) =>
    request(`/journees/${journeeId}/depenses`, {
      method: "POST",
      body: depense,
    }),
  supprimerDepense: (journeeId, depenseId) =>
    request(`/journees/${journeeId}/depenses/${depenseId}`, { method: "DELETE" }),
  calculer: (journeeId) =>
    request(`/journees/${journeeId}/calculer`, { method: "POST" }),
  cloturer: (journeeId, argent_reel_compte) =>
    request(`/journees/${journeeId}/cloturer`, {
      method: "POST",
      body: { argent_reel_compte },
    }),
};

// ── Catégories ─────────────────────────────────────
export const categories = {
  getAll: (magasinId) =>
    request(`/magasins/${magasinId}/categories`),
  create: (magasinId, nom) =>
    request(`/magasins/${magasinId}/categories`, {
      method: "POST",
      body: { nom },
    }),
  update: (id, nom) =>
    request(`/categories/${id}`, { method: "PUT", body: { nom } }),
  remove: (id) =>
    request(`/categories/${id}`, { method: "DELETE" }),
};

// ── Dashboard ───────────────────────────────────────
export const dashboard = {
  getStats: (magasinId) =>
    request(`/magasins/${magasinId}/dashboard`),
};

export default { magasins, stock, tsaky, journees, categories, dashboard };
