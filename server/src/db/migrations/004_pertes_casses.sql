-- =============================================================================
-- Migration 004 : Pertes et Casses dans les dépenses
-- =============================================================================
-- Ajoute le type 'perte' à la table depenses.
-- Les pertes sont des sorties de stock sans impact financier :
--   - Le stock est déduit (comme une dépense 'produit')
--   - Le montant n'est PAS ajouté au total_depenses (n'affecte pas la recette)
--   - Un libellé/raison est obligatoire pour documenter la perte
-- =============================================================================

PRAGMA foreign_keys = OFF;

-- ── Re-créer depenses avec le type 'perte' ──
CREATE TABLE IF NOT EXISTS depenses_new (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    journee_id    INTEGER NOT NULL REFERENCES journees(id) ON DELETE CASCADE,
    type          TEXT    NOT NULL CHECK(type IN ('argent', 'produit', 'perte')),
    montant       INTEGER NOT NULL CHECK(montant >= 0),
    produit_cible TEXT    CHECK(produit_cible IS NULL OR produit_cible IN ('stock', 'tsaky')),
    produit_id    INTEGER,
    quantite      INTEGER CHECK(quantite IS NULL OR quantite > 0),
    hors_jour     INTEGER NOT NULL DEFAULT 0 CHECK(hors_jour IN (0, 1)),
    libelle       TEXT    NOT NULL DEFAULT '',
    created_at    TEXT    NOT NULL DEFAULT (datetime('now', 'localtime')),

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
        OR
        (type = 'perte'   AND montant >= 0
                           AND produit_cible IS NOT NULL
                           AND produit_id    IS NOT NULL
                           AND quantite      IS NOT NULL
                           AND quantite > 0
                           AND libelle != '')
    )
);

INSERT INTO depenses_new (id, journee_id, type, montant, produit_cible, produit_id, quantite, hors_jour, libelle, created_at)
SELECT id, journee_id, type, montant, produit_cible, produit_id, quantite, hors_jour, libelle, created_at FROM depenses;

DROP TABLE depenses;
ALTER TABLE depenses_new RENAME TO depenses;

-- ── Index ──
CREATE INDEX IF NOT EXISTS idx_depenses_journee   ON depenses(journee_id);
CREATE INDEX IF NOT EXISTS idx_depenses_hors_jour ON depenses(journee_id, hors_jour);

PRAGMA foreign_keys = ON;
