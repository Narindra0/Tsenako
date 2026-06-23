import { getDb } from "../db/connection";

// ── Types ─────────────────────────────────────────────
export interface Categorie {
  id: number;
  magasin_id: number;
  nom: string;
  created_at: string;
}

// ── CRUD ──────────────────────────────────────────────
export function getAll(magasinId: number): Categorie[] {
  return getDb()
    .prepare(
      "SELECT id, magasin_id, nom, created_at FROM categories WHERE magasin_id = ? ORDER BY nom"
    )
    .all(magasinId) as Categorie[];
}

export function getById(id: number): Categorie | undefined {
  return getDb()
    .prepare(
      "SELECT id, magasin_id, nom, created_at FROM categories WHERE id = ?"
    )
    .get(id) as Categorie | undefined;
}

export function create(magasinId: number, nom: string): Categorie {
  const db = getDb();
  const info = db
    .prepare("INSERT INTO categories (magasin_id, nom) VALUES (?, ?)")
    .run(magasinId, nom.trim());
  return getById(info.lastInsertRowid as number)!;
}

export function update(id: number, nom: string): Categorie {
  const db = getDb();
  const cat = getById(id);
  if (!cat) throw new Error("Catégorie introuvable");
  db.prepare("UPDATE categories SET nom = ? WHERE id = ?").run(nom.trim(), id);
  return getById(id)!;
}

export function remove(id: number): void {
  const db = getDb();
  const cat = getById(id);
  if (!cat) throw new Error("Catégorie introuvable");
  // Mettre à NULL les produits qui référencent cette catégorie
  db.prepare("UPDATE produits_stock SET categorie_id = NULL WHERE categorie_id = ?").run(id);
  db.prepare("DELETE FROM categories WHERE id = ?").run(id);
}
