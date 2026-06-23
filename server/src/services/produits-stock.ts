import { getDb } from "../db/connection";

// ── Types ─────────────────────────────────────────────
export interface ProduitStock {
  id: number;
  magasin_id: number;
  nom: string;
  prix_unitaire: number;
  quantite_stock: number;
  vente_fractionnee: 0 | 1;
  categorie_id: number | null;
  categorie_nom?: string | null; // nom de la catégorie via JOIN
}

// ── CRUD ──────────────────────────────────────────────
export function getAll(magasinId: number): ProduitStock[] {
  return getDb()
    .prepare(
      `SELECT ps.id, ps.magasin_id, ps.nom, ps.prix_unitaire, ps.quantite_stock,
              ps.vente_fractionnee, ps.categorie_id, c.nom AS categorie_nom
       FROM produits_stock ps
       LEFT JOIN categories c ON c.id = ps.categorie_id
       WHERE ps.magasin_id = ?
       ORDER BY ps.nom`
    )
    .all(magasinId) as ProduitStock[];
}

export function getById(id: number): ProduitStock | undefined {
  return getDb()
    .prepare(
      `SELECT ps.id, ps.magasin_id, ps.nom, ps.prix_unitaire, ps.quantite_stock,
              ps.vente_fractionnee, ps.categorie_id, c.nom AS categorie_nom
       FROM produits_stock ps
       LEFT JOIN categories c ON c.id = ps.categorie_id
       WHERE ps.id = ?`
    )
    .get(id) as ProduitStock | undefined;
}

export function create(
  magasinId: number,
  nom: string,
  prixUnitaire: number,
  quantiteInitiale = 0,
  venteFractionnee: 0 | 1 = 0,
  categorieId: number | null = null
): ProduitStock {
  const db = getDb();
  const info = db
    .prepare(
      "INSERT INTO produits_stock (magasin_id, nom, prix_unitaire, quantite_stock, vente_fractionnee, categorie_id) VALUES (?, ?, ?, ?, ?, ?)"
    )
    .run(magasinId, nom, prixUnitaire, quantiteInitiale, venteFractionnee, categorieId);
  return getById(info.lastInsertRowid as number)!;
}

export function update(
  id: number,
  nom?: string,
  prixUnitaire?: number,
  venteFractionnee?: 0 | 1,
  categorieId?: number | null
): ProduitStock {
  const db = getDb();
  const produit = getById(id);
  if (!produit) throw new Error("Produit stock introuvable");

  const newNom = nom ?? produit.nom;
  const newPrix = prixUnitaire ?? produit.prix_unitaire;
  const newVf = venteFractionnee !== undefined ? venteFractionnee : produit.vente_fractionnee;
  const newCat = categorieId !== undefined ? categorieId : produit.categorie_id;

  db.prepare(
    "UPDATE produits_stock SET nom = ?, prix_unitaire = ?, vente_fractionnee = ?, categorie_id = ? WHERE id = ?"
  ).run(newNom, newPrix, newVf, newCat, id);
  return getById(id)!;
}

/**
 * Ajoute une quantité au stock (achat / entrée).
 */
export function ajouterEntree(id: number, quantite: number): ProduitStock {
  const db = getDb();
  const produit = getById(id);
  if (!produit) throw new Error("Produit stock introuvable");
  if (quantite <= 0) throw new Error("La quantité doit être > 0");

  db.prepare(
    "UPDATE produits_stock SET quantite_stock = quantite_stock + ? WHERE id = ?"
  ).run(quantite, id);
  return getById(id)!;
}
