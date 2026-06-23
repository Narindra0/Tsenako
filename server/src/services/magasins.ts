import { getDb } from "../db/connection";

// ── Types ─────────────────────────────────────────────
export interface Magasin {
  id: number;
  nom: string;
}

// ── CRUD ──────────────────────────────────────────────
export function getAll(): Magasin[] {
  return getDb()
    .prepare("SELECT id, nom FROM magasins ORDER BY nom")
    .all() as Magasin[];
}

export function getById(id: number): Magasin | undefined {
  return getDb()
    .prepare("SELECT id, nom FROM magasins WHERE id = ?")
    .get(id) as Magasin | undefined;
}

export function create(nom: string): Magasin {
  const db = getDb();
  const info = db.prepare("INSERT INTO magasins (nom) VALUES (?)").run(nom);
  return getById(info.lastInsertRowid as number)!;
}

export function update(id: number, nom: string): Magasin {
  const db = getDb();
  db.prepare("UPDATE magasins SET nom = ? WHERE id = ?").run(nom, id);
  const magasin = getById(id);
  if (!magasin) throw new Error("Magasin introuvable");
  return magasin;
}
