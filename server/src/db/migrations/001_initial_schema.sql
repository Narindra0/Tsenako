-- =============================================================================
-- Migration 001 : Schéma initial — Bar-Ako
-- =============================================================================
-- Contraintes :
--   - Foreign keys actives via PRAGMA
--   - Montants/quantités en INTEGER (pas de REAL)
--   - CHECK pour valeurs négatives / invalides
--   - UNIQUE(magasin_id, date) pour les journées
--   - created_at / updated_at sur toutes les tables principales
--   - argent_reel_compte et ecart verrouillés tant que statut = 'en_cours'
-- =============================================================================

PRAGMA foreign_keys = ON;

-- =============================================================================
-- 1. MAGASINS
-- =============================================================================
CREATE TABLE IF NOT EXISTS magasins (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    nom        TEXT    NOT NULL UNIQUE,
    created_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at TEXT    NOT NULL DEFAULT (datetime('now', 'localtime'))
);

CREATE TRIGGER IF NOT EXISTS trg_magasins_updated_at
    AFTER UPDATE ON magasins
    FOR EACH ROW
BEGIN
    UPDATE magasins SET updated_at = datetime('now', 'localtime') WHERE id = OLD.id;
END;

-- =============================================================================
-- 2. PRODUITS DE STOCK (permanents)
-- =============================================================================
CREATE TABLE IF NOT EXISTS produits_stock (
    id             INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id     INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom            TEXT    NOT NULL,
    prix_unitaire  INTEGER NOT NULL CHECK(prix_unitaire > 0),
    quantite_stock INTEGER NOT NULL DEFAULT 0 CHECK(quantite_stock >= 0),
    created_at     TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at     TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    UNIQUE(magasin_id, nom)
);

CREATE TRIGGER IF NOT EXISTS trg_produits_stock_updated_at
    AFTER UPDATE ON produits_stock
    FOR EACH ROW
BEGIN
    UPDATE produits_stock SET updated_at = datetime('now', 'localtime') WHERE id = OLD.id;
END;

-- =============================================================================
-- 3. PRODUITS TSAKY (journaliers, reset chaque soir)
-- =============================================================================
CREATE TABLE IF NOT EXISTS produits_tsaky (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id    INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    nom           TEXT    NOT NULL,
    prix_unitaire INTEGER NOT NULL CHECK(prix_unitaire > 0),
    quantite_jour INTEGER NOT NULL DEFAULT 0 CHECK(quantite_jour >= 0),
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    UNIQUE(magasin_id, nom)
);

CREATE TRIGGER IF NOT EXISTS trg_produits_tsaky_updated_at
    AFTER UPDATE ON produits_tsaky
    FOR EACH ROW
BEGIN
    UPDATE produits_tsaky SET updated_at = datetime('now', 'localtime') WHERE id = OLD.id;
END;

-- =============================================================================
-- 4. JOURNÉES (clôtures journalières)
-- =============================================================================
-- Règles :
--   - date au format ISO 'YYYY-MM-DD'
--   - Tant que statut = 'en_cours' : argent_reel_compte ET ecart doivent être NULL
--   - Au passage à 'cloturee' : argent_reel_compte ET ecart doivent être renseignés
--   - ecart peut être négatif (manque) ou positif (bonus) → pas de CHECK signe
--   - Une seule journée par (magasin, date)
-- =============================================================================
CREATE TABLE IF NOT EXISTS journees (
    id                      INTEGER PRIMARY KEY AUTOINCREMENT,
    magasin_id              INTEGER NOT NULL REFERENCES magasins(id) ON DELETE CASCADE,
    date                    TEXT    NOT NULL,
    methode_inventaire      TEXT    NOT NULL CHECK(methode_inventaire IN ('comptage_manuel', 'saisie_directe')),
    recette_brute           INTEGER NOT NULL DEFAULT 0 CHECK(recette_brute >= 0),
    total_depenses          INTEGER NOT NULL DEFAULT 0 CHECK(total_depenses >= 0),
    recette_theorique_nette INTEGER NOT NULL DEFAULT 0,
    argent_reel_compte      INTEGER CHECK(argent_reel_compte IS NULL OR argent_reel_compte >= 0),
    ecart                   INTEGER,
    statut                  TEXT    NOT NULL DEFAULT 'en_cours' CHECK(statut IN ('en_cours', 'cloturee')),
    created_at              TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),
    updated_at              TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    UNIQUE(magasin_id, date),

    -- Une journée en cours ne doit pas avoir d'argent compté ni d'écart
    CHECK(
        (statut = 'en_cours'  AND argent_reel_compte IS NULL AND ecart IS NULL)
        OR
        (statut = 'cloturee'  AND argent_reel_compte IS NOT NULL AND ecart IS NOT NULL)
    )
);

CREATE TRIGGER IF NOT EXISTS trg_journees_updated_at
    AFTER UPDATE ON journees
    FOR EACH ROW
BEGIN
    UPDATE journees SET updated_at = datetime('now', 'localtime') WHERE id = OLD.id;
END;

-- =============================================================================
-- 5. LIGNES DE VENTE — STOCK
-- =============================================================================
CREATE TABLE IF NOT EXISTS lignes_vente_stock (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id      INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    produit_id      INTEGER NOT NULL REFERENCES produits_stock(id),
    quantite_vendue INTEGER NOT NULL CHECK(quantite_vendue > 0),
    prix_unitaire   INTEGER NOT NULL CHECK(prix_unitaire > 0),
    montant         INTEGER NOT NULL CHECK(montant >= 0),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    UNIQUE(journee_id, produit_id)
);

-- =============================================================================
-- 6. LIGNES DE VENTE — TSAKY
-- =============================================================================
CREATE TABLE IF NOT EXISTS lignes_vente_tsaky (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id      INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    produit_id      INTEGER NOT NULL REFERENCES produits_tsaky(id),
    quantite_vendue INTEGER NOT NULL CHECK(quantite_vendue > 0),
    prix_unitaire   INTEGER NOT NULL CHECK(prix_unitaire > 0),
    montant         INTEGER NOT NULL CHECK(montant >= 0),
    created_at      TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    UNIQUE(journee_id, produit_id)
);

-- =============================================================================
-- 7. DÉPENSES
-- =============================================================================
-- Note sur les références produit :
--   produit_id pointe vers produits_stock.id OU produits_tsaky.id selon
--   la valeur de produit_cible ('stock' ou 'tsaky'). SQLite ne permet pas
--   une FOREIGN KEY conditionnelle vers deux tables différentes ; la
--   cohérence est garantie par le service layer applicatif.
-- =============================================================================
CREATE TABLE IF NOT EXISTS depenses (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id    INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    type          TEXT    NOT NULL CHECK(type IN ('argent', 'produit')),
    montant       INTEGER NOT NULL CHECK(montant > 0),
    produit_cible TEXT    CHECK(produit_cible IS NULL OR produit_cible IN ('stock', 'tsaky')),
    produit_id    INTEGER,
    quantite      INTEGER CHECK(quantite IS NULL OR quantite > 0),
    hors_jour     INTEGER NOT NULL DEFAULT 0 CHECK(hors_jour IN (0, 1)),
    libelle       TEXT    NOT NULL DEFAULT '',
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

    -- Cohérence selon le type :
    --   'argent'  → montant > 0, pas de référence produit
    --   'produit' → montant > 0, produit_cible/produit_id/quantite obligatoires, quantite > 0
    CHECK(
        (type = 'argent'  AND montant > 0
                           AND produit_cible IS NULL
                           AND produit_id    IS NULL
                           AND quantite      IS NULL)
        OR
        (type = 'produit' AND montant > 0
                           AND produit_cible IS NOT NULL
                           AND produit_id    IS NOT NULL
                           AND quantite      IS NOT NULL
                           AND quantite > 0)
    )
);

-- =============================================================================
-- Index pour les recherches fréquentes
-- =============================================================================
CREATE INDEX IF NOT EXISTS idx_produits_stock_magasin   ON produits_stock(magasin_id);
CREATE INDEX IF NOT EXISTS idx_produits_tsaky_magasin   ON produits_tsaky(magasin_id);
CREATE INDEX IF NOT EXISTS idx_journees_magasin         ON journees(magasin_id);
CREATE INDEX IF NOT EXISTS idx_journees_date            ON journees(date);
CREATE INDEX IF NOT EXISTS idx_journees_statut          ON journees(statut);
CREATE INDEX IF NOT EXISTS idx_lignes_vente_stock_jour  ON lignes_vente_stock(journee_id);
CREATE INDEX IF NOT EXISTS idx_lignes_vente_tsaky_jour  ON lignes_vente_tsaky(journee_id);
CREATE INDEX IF NOT EXISTS idx_depenses_journee         ON depenses(journee_id);
CREATE INDEX IF NOT EXISTS idx_depenses_hors_jour       ON depenses(journee_id, hors_jour);
