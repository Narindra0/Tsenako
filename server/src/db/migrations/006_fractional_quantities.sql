-- =============================================================================
-- Migration 006 : Support des quantités fractionnelles (REAL)
-- =============================================================================
-- Changements :
--   - Remplace les INTEGER par REAL pour toutes les colonnes de quantité
--     (quantite_stock, quantite_jour, quantite_vendue, quantite dans depenses)
--   - Les CHECK constraints sont adaptées pour accepter les valeurs décimales > 0
-- =============================================================================

PRAGMA foreign_keys = OFF;

-- ── 1. Modifier produits_stock ──
CREATE TABLE IF NOT EXISTS produits_stock_new (
    id                INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id        INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom               TEXT    NOT NULL,
    prix_unitaire     INTEGER NOT NULL CHECK(prix_unitaire > 0),
    quantite_stock    REAL    NOT NULL DEFAULT 0 CHECK(quantite_stock >= 0),
    vente_fractionnee INTEGER NOT NULL DEFAULT 0 CHECK(vente_fractionnee IN (0, 1)),
    categorie_id      INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    created_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at        TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(magasin_id, nom)
);

INSERT INTO produits_stock_new (id, magasin_id, nom, prix_unitaire, quantite_stock, vente_fractionnee, categorie_id, created_at, updated_at)
SELECT id, magasin_id, nom, prix_unitaire, quantite_stock, vente_fractionnee, categorie_id, created_at, updated_at FROM produits_stock;

DROP TABLE produits_stock;
ALTER TABLE produits_stock_new RENAME TO produits_stock;

CREATE INDEX IF NOT EXISTS idx_produits_stock_magasin ON produits_stock(magasin_id);

CREATE TRIGGER IF NOT EXISTS trg_produits_stock_updated_at
    AFTER UPDATE ON produits_stock
    FOR EACH ROW
BEGIN
    UPDATE produits_stock SET updated_at = datetime('now', 'localtime') WHERE id = OLD.id;
END;

-- ── 2. Modifier produits_tsaky ──
CREATE TABLE IF NOT EXISTS produits_tsaky_new (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id    INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom           TEXT    NOT NULL,
    prix_unitaire INTEGER NOT NULL DEFAULT 0 CHECK(prix_unitaire >= 0),
    quantite_jour REAL    NOT NULL DEFAULT 0 CHECK(quantite_jour >= 0),
    type          TEXT    NOT NULL DEFAULT 'normal' CHECK(type IN ('normal', 'vrac')),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(magasin_id, nom)
);

INSERT INTO produits_tsaky_new (id, magasin_id, nom, prix_unitaire, quantite_jour, type, created_at, updated_at)
SELECT id, magasin_id, nom, prix_unitaire, quantite_jour, type, created_at, updated_at FROM produits_tsaky;

DROP TABLE produits_tsaky;
ALTER TABLE produits_tsaky_new RENAME TO produits_tsaky;

CREATE INDEX IF NOT EXISTS idx_produits_tsaky_magasin ON produits_tsaky(magasin_id);

CREATE TRIGGER IF NOT EXISTS trg_produits_tsaky_updated_at
    AFTER UPDATE ON produits_tsaky
    FOR EACH ROW
BEGIN
    UPDATE produits_tsaky SET updated_at = datetime('now', 'localtime') WHERE id = OLD.id;
END;

-- ── 3. Modifier lignes_vente_stock ──
CREATE TABLE IF NOT EXISTS lignes_vente_stock_new (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id      INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    produit_id      INTEGER NOT NULL REFERENCES produits_stock(id),
    quantite_vendue REAL    NOT NULL CHECK(quantite_vendue > 0),
    prix_unitaire   INTEGER NOT NULL CHECK(prix_unitaire > 0),
    montant         INTEGER NOT NULL CHECK(montant >= 0),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(journee_id, produit_id)
);

INSERT INTO lignes_vente_stock_new (id, journee_id, produit_id, quantite_vendue, prix_unitaire, montant, created_at)
SELECT id, journee_id, produit_id, quantite_vendue, prix_unitaire, montant, created_at FROM lignes_vente_stock;

DROP TABLE lignes_vente_stock;
ALTER TABLE lignes_vente_stock_new RENAME TO lignes_vente_stock;

CREATE INDEX IF NOT EXISTS idx_lignes_vente_stock_jour ON lignes_vente_stock(journee_id);

-- ── 4. Modifier lignes_vente_tsaky ──
CREATE TABLE IF NOT EXISTS lignes_vente_tsaky_new (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id      INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    produit_id      INTEGER NOT NULL REFERENCES produits_tsaky(id),
    quantite_vendue REAL    NOT NULL CHECK(quantite_vendue >= 0),
    prix_unitaire   INTEGER NOT NULL CHECK(prix_unitaire >= 0),
    montant         INTEGER NOT NULL CHECK(montant >= 0),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    UNIQUE(journee_id, produit_id)
);

INSERT INTO lignes_vente_tsaky_new (id, journee_id, produit_id, quantite_vendue, prix_unitaire, montant, created_at)
SELECT id, journee_id, produit_id, quantite_vendue, prix_unitaire, montant, created_at FROM lignes_vente_tsaky;

DROP TABLE lignes_vente_tsaky;
ALTER TABLE lignes_vente_tsaky_new RENAME TO lignes_vente_tsaky;

CREATE INDEX IF NOT EXISTS idx_lignes_vente_tsaky_jour ON lignes_vente_tsaky(journee_id);

-- ── 5. Modifier depenses ──
CREATE TABLE IF NOT EXISTS depenses_new (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id    INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    type          TEXT    NOT NULL CHECK(type IN ('argent', 'produit', 'perte')),
    montant       INTEGER NOT NULL CHECK(montant > 0),
    produit_cible TEXT    CHECK(produit_cible IS NULL OR produit_cible IN ('stock', 'tsaky')),
    produit_id    INTEGER,
    quantite      REAL    CHECK(quantite IS NULL OR quantite > 0),
    hors_jour     INTEGER NOT NULL DEFAULT 0 CHECK(hors_jour IN (0, 1)),
    libelle       TEXT    NOT NULL DEFAULT '',
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    -- Cohérence selon le type
    CHECK(
        (type = 'argent'  AND montant > 0
                           AND produit_cible IS NULL
                           AND produit_id    IS NULL
                           AND quantite      IS NULL)
        OR
        (type IN ('produit', 'perte') AND montant > 0
                           AND produit_cible IS NOT NULL
                           AND produit_id    IS NOT NULL
                           AND quantite      IS NOT NULL
                           AND quantite > 0)
    )
);

INSERT INTO depenses_new (id, journee_id, type, montant, produit_cible, produit_id, quantite, hors_jour, libelle, created_at)
SELECT id, journee_id, type, montant, produit_cible, produit_id, quantite, hors_jour, libelle, created_at FROM depenses;

DROP TABLE depenses;
ALTER TABLE depenses_new RENAME TO depenses;

CREATE INDEX IF NOT EXISTS idx_depenses_journee ON depenses(journee_id);
CREATE INDEX IF NOT EXISTS idx_depenses_hors_jour ON depenses(journee_id, hors_jour);

PRAGMA foreign_keys = ON;
