-- =============================================================================
-- Migration 002 : Type 'vrac' pour les produits tsaky
-- =============================================================================
-- Ajoute une colonne 'type' à produits_tsaky (normal / vrac).
-- Les produits 'vrac' n'ont pas de stock ni de prix unitaire fixe.
-- Lors de l'inventaire, on saisit directement le montant encaissé.
-- =============================================================================

PRAGMA foreign_keys = OFF;

-- ── Re-créer produits_tsaky avec type + CHECK assoupli ──
CREATE TABLE IF NOT EXISTS produits_tsaky_new (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id    INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom           TEXT    NOT NULL,
    type          TEXT    NOT NULL DEFAULT 'normal' CHECK(type IN ('normal', 'vrac')),
    prix_unitaire INTEGER NOT NULL DEFAULT 0 CHECK(prix_unitaire >= 0),
    quantite_jour INTEGER NOT NULL DEFAULT 0 CHECK(quantite_jour >= 0),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(magasin_id, nom)
);

INSERT INTO produits_tsaky_new (id, magasin_id, nom, type, prix_unitaire, quantite_jour, created_at, updated_at)
SELECT id, magasin_id, nom, 'normal', prix_unitaire, quantite_jour, created_at, updated_at FROM produits_tsaky;

DROP TABLE produits_tsaky;
ALTER TABLE produits_tsaky_new RENAME TO produits_tsaky;

-- ── Re-créer lignes_vente_tsaky avec CHECK assoupli (quantite_vendue >= 0) ──
CREATE TABLE IF NOT EXISTS lignes_vente_tsaky_new (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id      INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    produit_id      INTEGER NOT NULL REFERENCES produits_tsaky(id),
    quantite_vendue INTEGER NOT NULL CHECK(quantite_vendue >= 0),
    prix_unitaire   INTEGER NOT NULL CHECK(prix_unitaire >= 0),
    montant         INTEGER NOT NULL CHECK(montant >= 0),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(journee_id, produit_id)
);

INSERT INTO lignes_vente_tsaky_new (id, journee_id, produit_id, quantite_vendue, prix_unitaire, montant, created_at)
SELECT id, journee_id, produit_id, quantite_vendue, prix_unitaire, montant, created_at FROM lignes_vente_tsaky;

DROP TABLE lignes_vente_tsaky;
ALTER TABLE lignes_vente_tsaky_new RENAME TO lignes_vente_tsaky;

-- ── Index ──
CREATE INDEX IF NOT EXISTS idx_produits_tsaky_magasin ON produits_tsaky(magasin_id);
CREATE INDEX IF NOT EXISTS idx_lignes_vente_tsaky_jour ON lignes_vente_tsaky(journee_id);

PRAGMA foreign_keys = ON;
