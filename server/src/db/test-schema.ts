/**
 * Test de validation du schéma SQLite.
 * Vérifie que toutes les contraintes sont bien appliquées.
 *
 * Usage : npx tsx src/db/test-schema.ts
 */

import { initDb, closeDb } from "./connection";
import path from "path";
import fs from "fs";

const TEST_DB = path.resolve(__dirname, "..", "..", "data", "test-schema.db");

// Nettoyage d'un éventuel fichier résiduel
if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);

let passed = 0;
let failed = 0;

function assert(label: string, ok: boolean) {
  if (ok) {
    console.log(`  ✓ ${label}`);
    passed++;
  } else {
    console.log(`  ✗ ${label}`);
    failed++;
  }
}

try {
  const db = initDb(TEST_DB);

  // ── 1. Vérifier que les tables existent ──────────────
  console.log("\n📋 Tables créées :");
  const tables = db
    .prepare("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    .all() as { name: string }[];
  const tableNames = tables.map((t) => t.name);
  const expected = [
    "depenses",
    "journees",
    "lignes_vente_stock",
    "lignes_vente_tsaky",
    "magasins",
    "produits_stock",
    "produits_tsaky",
  ];
  for (const name of expected) {
    assert(`table '${name}' existe`, tableNames.includes(name));
  }

  // ── 2. Vérifier la migration trackée ─────────────────
  console.log("\n📋 Migrations :");
  const migs = db
    .prepare("SELECT version FROM _migrations")
    .all() as { version: string }[];
  assert("001_initial_schema trackée", migs.length === 1 && migs[0].version === "001_initial_schema");

  // ── 3. Insérer un magasin ────────────────────────────
  console.log("\n🔧 Tests d'insertion :");
  db.prepare("INSERT INTO magasins (nom) VALUES (?)").run("Magasin A");

  // ── 4. Créer une journée en_cours ────────────────────
  db.prepare(
    "INSERT INTO journees (magasin_id, date, methode_inventaire) VALUES (?, ?, ?)"
  ).run(1, "2026-06-19", "comptage_manuel");
  const j = db
    .prepare("SELECT statut, argent_reel_compte, ecart FROM journees WHERE id = ?")
    .get(1) as any;
  assert("journée créée en_cours", j.statut === "en_cours");
  assert("argent_reel_compte NULL sur en_cours", j.argent_reel_compte === null);
  assert("ecart NULL sur en_cours", j.ecart === null);

  // ── 5. Bloquer argent_reel_compte sur en_cours ───────
  try {
    db.prepare("UPDATE journees SET argent_reel_compte = ? WHERE id = ?").run(50000, 1);
    assert("❌ argent_reel_compte BLOQUÉ sur en_cours", false);
  } catch {
    assert("argent_reel_compte bloqué sur en_cours ✓", true);
  }

  // ── 6. Clôturer la journée ───────────────────────────
  try {
    db.prepare(
      "UPDATE journees SET statut = ?, argent_reel_compte = ?, ecart = ? WHERE id = ?"
    ).run("cloturee", 120000, 5000, 1);
    const j2 = db
      .prepare("SELECT statut, argent_reel_compte, ecart FROM journees WHERE id = ?")
      .get(1) as any;
    assert("journée passée à cloturee", j2.statut === "cloturee");
    assert("argent_reel_compte renseigné", j2.argent_reel_compte === 120000);
    assert("ecart renseigné", j2.ecart === 5000);
  } catch (e: any) {
    assert("clôture échouée : " + e.message, false);
  }

  // ── 7. Dépense type argent ───────────────────────────
  db.prepare(
    "INSERT INTO depenses (journee_id, type, montant, libelle) VALUES (?, ?, ?, ?)"
  ).run(1, "argent", 15000, "Achat vary");
  assert("dépense argent OK", true);

  // ── 8. Bloquer dépense argent avec produit ───────────
  db.prepare(
    "INSERT INTO produits_stock (magasin_id, nom, prix_unitaire, quantite_stock) VALUES (?, ?, ?, ?)"
  ).run(1, "THB GM", 4500, 100);
  try {
    db.prepare(
      "INSERT INTO depenses (journee_id, type, montant, produit_cible, produit_id, quantite, libelle) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(1, "argent", 5000, "stock", 1, 2, "Invalide");
    assert("❌ dépense argent + produit NON BLOQUÉE", false);
  } catch {
    assert("dépense argent + produit bloquée ✓", true);
  }

  // ── 9. Dépense type produit valide ───────────────────
  db.prepare(
    "INSERT INTO depenses (journee_id, type, montant, produit_cible, produit_id, quantite, libelle) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(1, "produit", 9000, "stock", 1, 2, "Prélèvement THB");
  assert("dépense produit OK", true);

  // ── 10. Vérifier l'unicité (magasin_id, nom) produits ──
  try {
    db.prepare(
      "INSERT INTO produits_stock (magasin_id, nom, prix_unitaire, quantite_stock) VALUES (?, ?, ?, ?)"
    ).run(1, "THB GM", 4500, 50);
    assert("❌ doublon (magasin, nom) NON BLOQUÉ", false);
  } catch {
    assert("doublon (magasin_id, nom) bloqué ✓", true);
  }

  // ── 11. Unicité (magasin_id, date) journees ──────────
  try {
    db.prepare(
      "INSERT INTO journees (magasin_id, date, methode_inventaire) VALUES (?, ?, ?)"
    ).run(1, "2026-06-19", "saisie_directe");
    assert("❌ doublon (magasin, date) NON BLOQUÉ", false);
  } catch {
    assert("doublon (magasin_id, date) bloqué ✓", true);
  }

  // ── Bilan ────────────────────────────────────────────
  console.log(`\n${"=".repeat(40)}`);
  console.log(`Résultat : ${passed} succès, ${failed} échecs`);
  if (failed > 0) process.exit(1);
  else console.log("✅ Tous les tests passent !");

  closeDb();
  fs.unlinkSync(TEST_DB);
} catch (err) {
  console.error("❌ ERREUR :", err);
  closeDb();
  if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
  process.exit(1);
}
