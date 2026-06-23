import { getDb } from "../db/connection";

// ── Types ─────────────────────────────────────────────
export interface ProduitTsaky {
  id: number;
  magasin_id: number;
  nom: string;
  type: "normal" | "vrac";
  prix_unitaire: number;
  quantite_jour: number;
}

// ── CRUD ──────────────────────────────────────────────
export function getAll(magasinId: number): ProduitTsaky[] {
  return getDb()
    .prepare(
      "SELECT id, magasin_id, nom, type, prix_unitaire, quantite_jour FROM produits_tsaky WHERE magasin_id = ? ORDER BY type, nom"
    )
    .all(magasinId) as ProduitTsaky[];
}

export function getById(id: number): ProduitTsaky | undefined {
  return getDb()
    .prepare(
      "SELECT id, magasin_id, nom, type, prix_unitaire, quantite_jour FROM produits_tsaky WHERE id = ?"
    )
    .get(id) as ProduitTsaky | undefined;
}

export function create(
  magasinId: number,
  nom: string,
  prixUnitaire: number,
  quantiteJour = 0,
  type: "normal" | "vrac" = "normal"
): ProduitTsaky {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO produits_tsaky (magasin_id, nom, type, prix_unitaire, quantite_jour) VALUES (?, ?, ?, ?, ?)"
    )
    .run(magasinId, nom, type, prixUnitaire, quantiteJour);
  return getById(info.lastInsertRowid as number)!;
}

export function update(
  id: number,
  nom?: string,
  prixUnitaire?: number
): ProduitTsaky {
  const db = getDb();
  const produit = getById(id);
  if (!produit) throw new Error("Produit tsaky introuvable");

  const newNom = nom ?? produit.nom;
  const newPrix = prixUnitaire ?? produit.prix_unitaire;
  db.prepare(
    "UPDATE produits_tsaky SET nom = ?, prix_unitaire = ? WHERE id = ?"
  ).run(newNom, newPrix, id);
  return getById(id)!;
}

/**
 * Ajoute une quantité au tsaky du jour (achat / entrée).
 */
export function ajouterEntree(id: number, quantite: number): ProduitTsaky {
  const db = getDb();
  const produit = getById(id);
  if (!produit) throw new Error("Produit tsaky introuvable");
  if (quantite <= 0) throw new Error("La quantité doit être > 0");

  db.prepare(
    "UPDATE produits_tsaky SET quantite_jour = quantite_jour + ? WHERE id = ?"
  ).run(quantite, id);
  return getById(id)!;
}

/**
 * Remet à zéro tous les tsaky d'un magasin (après clôture).
 */
export function resetQuantiteJour(magasinId: number): void {
  getDb()
    .prepare("UPDATE produits_tsaky SET quantite_jour = 0 WHERE magasin_id = ?")
    .run(magasinId);
}
