/**
 * Test d'intégration — cycle complet du workflow journalier.
 *
 * Scénario :
 *   1. Créer un magasin
 *   2. Ajouter des produits stock + tsaky
 *   3. Ouvrir une journée (comptage_manuel)
 *   4. Ajouter des achats (entrées stock et tsaky)
 *   5. Inventaire stock (comptage manuel)
 *   6. Inventaire tsaky (comptage manuel)
 *   7. Ajouter dépenses (argent + produit)
 *   8. Calculer la recette
 *   9. Clôturer avec argent réel
 *  10. Vérifier que le tsaky est remis à zéro
 *  11. Vérifier qu'on ne peut pas rouvrir la journée
 *
 * Usage : npx tsx src/test-integration.ts
 */

import { initDb, closeDb } from "./db/connection";
import * as magasinsService from "./services/magasins";
import * as stockService from "./services/produits-stock";
import * as tsakyService from "./services/produits-tsaky";
import * as journeesService from "./services/journees";
import path from "path";
import fs from "fs";

const TEST_DB = path.resolve(__dirname, "..", "..", "data", "test-intg.db");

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
  initDb(TEST_DB);

  // ── 1. Magasin ─────────────────────────────────────
  console.log("\n🏪 1. Création du magasin");
  const magasin = magasinsService.create("Magasin Test");
  assert("magasin créé", magasin.id > 0 && magasin.nom === "Magasin Test");

  // ── 2. Produits ─────────────────────────────────────
  console.log("\n📦 2. Création des produits");
  const thb = stockService.create(magasin.id, "THB GM", 4500, 0);
  const presto = stockService.create(magasin.id, "Presto", 1000, 0);
  assert("THB GM créé", thb.id > 0);

  const akoho = tsakyService.create(magasin.id, "Akoho", 3000, 0);
  const catless = tsakyService.create(magasin.id, "Catless", 2000, 0);
  assert("Akoho créé", akoho.id > 0);

  // ── 3. Ouvrir une journée ───────────────────────────
  console.log("\n📅 3. Ouverture de la journée");
  const journee = journeesService.creer(magasin.id, "2026-06-19", "comptage_manuel");
  assert("journée créée", journee.id > 0);
  assert("statut en_cours", journee.statut === "en_cours");

  // Vérifier qu'on ne peut pas en ouvrir une seconde
  try {
    journeesService.creer(magasin.id, "2026-06-19", "saisie_directe");
    assert("❌ doublon (magasin, date) NON BLOQUÉ", false);
  } catch {
    assert("doublon (magasin, date) bloqué ✓", true);
  }

  // ── 4. Achats (entrées) ─────────────────────────────
  console.log("\n📥 4. Achats du jour");
  const thbAchat = stockService.ajouterEntree(thb.id, 25);
  assert("THB +25", thbAchat.quantite_stock === 25);
  stockService.ajouterEntree(presto.id, 10);

  const akohoAchat = tsakyService.ajouterEntree(akoho.id, 40);
  assert("Akoho +40", akohoAchat.quantite_jour === 40);
  tsakyService.ajouterEntree(catless.id, 13);

  // ── 5. Inventaire stock (comptage manuel) ───────────
  console.log("\n🔢 5. Inventaire stock");
  const stockLines = [
    { produit_id: thb.id, quantite_restante: 3 },  // vendu = 25 - 3 = 22
    { produit_id: presto.id, quantite_restante: 5 }, // vendu = 10 - 5 = 5
  ];
  const ventesStock = journeesService.ajouterInventaireStock(journee.id, stockLines);
  assert("22 THB vendus", ventesStock[0].quantite_vendue === 22);
  assert("montant THB = 22×4500", ventesStock[0].montant === 99000);
  assert("5 Presto vendus", ventesStock[1].quantite_vendue === 5);
  assert("montant Presto = 5×1000", ventesStock[1].montant === 5000);
  // Vérifier le stock restant
  const thbApres = stockService.getById(thb.id)!;
  assert("stock THB restant = 3", thbApres.quantite_stock === 3);

  // ── 6. Inventaire tsaky ─────────────────────────────
  console.log("\n🍳 6. Inventaire tsaky");
  const tsakyLines = [
    { produit_id: akoho.id, quantite_restante: 18 }, // vendu = 40 - 18 = 22
    { produit_id: catless.id, quantite_restante: 3 }, // vendu = 13 - 3 = 10
  ];
  const ventesTsaky = journeesService.ajouterInventaireTsaky(journee.id, tsakyLines);
  assert("22 Akoho vendus", ventesTsaky[0].quantite_vendue === 22);
  assert("montant Akoho = 22×3000", ventesTsaky[0].montant === 66000);
  assert("10 Catless vendus", ventesTsaky[1].quantite_vendue === 10);
  assert("montant Catless = 10×2000", ventesTsaky[1].montant === 20000);

  // ── 7. Dépenses ─────────────────────────────────────
  console.log("\n💰 7. Dépenses");
  // Dépense argent
  const dep1 = journeesService.ajouterDepense(journee.id, {
    type: "argent",
    montant: 15000,
    libelle: "Achat vary",
  });
  assert("dépense argent 15000", dep1.montant === 15000);

  // Dépense produit (valide — prélèvement du stock)
  const dep2 = journeesService.ajouterDepense(journee.id, {
    type: "produit",
    produit_cible: "stock",
    produit_id: thb.id,
    quantite: 2,
    libelle: "Prélèvement THB personnel",
  });
  assert("dépense produit = 2×4500", dep2.montant === 9000);
  const thbApresDep = stockService.getById(thb.id)!;
  assert("stock THB = 3-2 = 1", thbApresDep.quantite_stock === 1);

  // Dépense produit invalide (produit_id qui n'existe pas)
  try {
    journeesService.ajouterDepense(journee.id, {
      type: "produit",
      produit_cible: "stock",
      produit_id: 99999, // n'existe pas
      quantite: 1,
      libelle: "Produit inexistant",
    });
    assert("❌ produit_id invalide NON BLOQUÉ", false);
  } catch (e: any) {
    assert("produit_id invalide bloqué ✓", e.message.includes("introuvable"));
  }

  // ── 8. Calcul recette ──────────────────────────────
  console.log("\n🧮 8. Calcul de la recette");
  const recette = journeesService.calculerRecette(journee.id);
  const recetteBruteAttendue = 99000 + 5000 + 66000 + 20000; // 190 000
  const depensesAttendues = 15000 + 9000; // 24 000
  const recetteNetteAttendue = recetteBruteAttendue - depensesAttendues; // 166 000
  assert(
    `recette brute = ${recetteBruteAttendue}`,
    recette.recette_brute === recetteBruteAttendue
  );
  assert(
    `total dépenses = ${depensesAttendues}`,
    recette.total_depenses === depensesAttendues
  );
  assert(
    `recette nette = ${recetteNetteAttendue}`,
    recette.recette_theorique_nette === recetteNetteAttendue
  );

  // ── 9. Clôture ─────────────────────────────────────
  console.log("\n🔒 9. Clôture");
  const cloturee = journeesService.cloturer(journee.id, 170000);
  assert("statut = cloturee", cloturee.statut === "cloturee");
  assert("argent_reel = 170000", cloturee.argent_reel_compte === 170000);
  const ecartAttendu = 170000 - recetteNetteAttendue; // 170000 - 166000 = 4000
  assert(`écart = ${ecartAttendu} (bonus)`, cloturee.ecart === ecartAttendu);

  // ── 10. Tsaky remis à zéro ─────────────────────────
  console.log("\n🔄 10. Vérification reset tsaky");
  const tsakyApres = tsakyService.getAll(magasin.id);
  assert("Akoho quantite_jour = 0", tsakyApres[0].quantite_jour === 0);
  assert("Catless quantite_jour = 0", tsakyApres[1].quantite_jour === 0);

  // ── 11. Stock conservé ──────────────────────────────
  console.log("\n💾 11. Vérification stock conservé");
  const stockApres = stockService.getAll(magasin.id);
  const thbFinal = stockApres.find(s => s.id === thb.id)!;
  assert("stock THB conservé = 1", thbFinal.quantite_stock === 1);

  // ── 12. Impossible de modifier une journée clôturée ─
  console.log("\n🚫 12. Protection clôture");
  try {
    journeesService.ajouterDepense(journee.id, {
      type: "argent",
      montant: 1000,
      libelle: "Test after close",
    });
    assert("❌ dépense après clôture NON BLOQUÉE", false);
  } catch (e: any) {
    assert("dépense après clôture bloquée ✓", true);
  }

  // ── Bilan ──────────────────────────────────────────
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
