-- =============================================================================
-- Migration 005 : Catégories pour les produits de stock
-- =============================================================================
-- Crée la table 'categories' liée à un magasin.
-- Ajoute une colonne 'categorie_id' optionnelle à produits_stock.
-- Insère les catégories par défaut : "Taoka" et "Entana".
--
-- Note : la contrainte FK sur categorie_id n'est pas définie en SQL
-- car PRAGMA foreign_keys ne peut pas être modifié en milieu de transaction.
-- L'intégrité référentielle est garantie par le service layer (categories.ts).
-- =============================================================================

-- ── 1. Créer la table categories ──────────────────────
CREATE TABLE IF NOT EXISTS categories (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom        TEXT    NOT NULL,
    created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    UNIQUE(magasin_id, nom)
);

CREATE INDEX IF NOT EXISTS idx_categories_magasin ON categories(magasin_id);

-- ── 2. Ajouter categorie_id à produits_stock ──────────
CREATE TABLE IF NOT EXISTS produits_stock_new (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id        INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom               TEXT    NOT NULL,
    prix_unitaire     INTEGER NOT NULL CHECK(prix_unitaire > 0),
    quantite_stock    INTEGER NOT NULL DEFAULT 0 CHECK(quantite_stock >= 0),
    vente_fractionnee INTEGER NOT NULL DEFAULT 0 CHECK(vente_fractionnee IN (0, 1)),
    categorie_id      INTEGER,
    created_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(magasin_id, nom)
);

INSERT INTO produits_stock_new (id, magasin_id, nom, prix_unitaire, quantite_stock, vente_fractionnee, categorie_id, created_at, updated_at)
SELECT id, magasin_id, nom, prix_unitaire, quantite_stock, vente_fractionnee, NULL, created_at, updated_at FROM produits_stock;

DROP TABLE produits_stock;
ALTER TABLE produits_stock_new RENAME TO produits_stock;

CREATE INDEX IF NOT EXISTS idx_produits_stock_magasin ON produits_stock(magasin_id);

-- ── 3. Insérer les catégories par défaut ──────────────
INSERT OR IGNORE INTO categories (magasin_id, nom)
SELECT id, 'Taoka' FROM magasins;

INSERT OR IGNORE INTO categories (magasin_id, nom)
SELECT id, 'Entana' FROM magasins;
