-- =============================================================================
-- Migration 003 : Vente fractionnée pour les produits de stock
-- =============================================================================
-- Ajoute une colonne 'vente_fractionnee' à produits_stock (BOOL, défaut 0).
-- Quand activé, l'inventaire du produit se fait par montant encaissé (Ar)
-- plutôt que par quantité. Le montant est converti en unités entières
-- déduites du stock à la clôture (floor(montant / prix_unitaire)).
-- =============================================================================

PRAGMA foreign_keys = OFF;

-- ── Re-créer produits_stock avec vente_fractionnee ──
CREATE TABLE IF NOT EXISTS produits_stock_new (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id        INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom               TEXT    NOT NULL,
    prix_unitaire     INTEGER NOT NULL CHECK(prix_unitaire > 0),
    quantite_stock    INTEGER NOT NULL DEFAULT 0 CHECK(quantite_stock >= 0),
    vente_fractionnee INTEGER NOT NULL DEFAULT 0 CHECK(vente_fractionnee IN (0, 1)),
    created_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(magasin_id, nom)
);

INSERT INTO produits_stock_new (id, magasin_id, nom, prix_unitaire, quantite_stock, vente_fractionnee, created_at, updated_at)
SELECT id, magasin_id, nom, prix_unitaire, quantite_stock, 0, created_at, updated_at FROM produits_stock;

DROP TABLE produits_stock;
ALTER TABLE produits_stock_new RENAME TO produits_stock;

-- ── Index ──
CREATE INDEX IF NOT EXISTS idx_produits_stock_magasin ON produits_stock(magasin_id);

PRAGMA foreign_keys = ON;
