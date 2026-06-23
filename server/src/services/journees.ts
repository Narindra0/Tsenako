import { getDb } from "../db/connection";

// ── Types ─────────────────────────────────────────────

export interface Journee {
  id: number;
  magasin_id: number;
  date: string;
  methode_inventaire: "comptage_manuel" | "saisie_directe";
  recette_brute: number;
  total_depenses: number;
  recette_theorique_nette: number;
  argent_reel_compte: number | null;
  ecart: number | null;
  statut: "en_cours" | "cloturee";
}

export interface LigneVente {
  id: number;
  journee_id: number;
  produit_id: number;
  quantite_vendue: number;
  prix_unitaire: number;
  montant: number;
}

export interface Depense {
  id: number;
  journee_id: number;
  type: "argent" | "produit" | "perte";
  montant: number;
  produit_cible: "stock" | "tsaky" | null;
  produit_id: number | null;
  quantite: number | null;
  hors_jour: boolean;
  libelle: string;
}

// ── Helpers ───────────────────────────────────────────

function getJournee(id: number): Journee {
  const row = getDb()
    .prepare("SELECT * FROM journees WHERE id = ?")
    .get(id) as Journee | undefined;
  if (!row) throw new Error("Journée introuvable");
  return row;
}

function checkEnCours(journee: Journee): void {
  if (journee.statut !== "en_cours") {
    throw new Error("Cette journée est déjà clôturée");
  }
}

// ── Gestion des journées ──────────────────────────────

/**
 * Récupère la journée en cours pour un magasin, ou null.
 */
export function getEnCours(magasinId: number): Journee | null {
  const row = getDb()
    .prepare("SELECT * FROM journees WHERE magasin_id = ? AND statut = 'en_cours' ORDER BY date DESC LIMIT 1")
    .get(magasinId) as Journee | undefined;
  return row ?? null;
}

/**
 * Crée une nouvelle journée.
 */
export function creer(
  magasinId: number,
  date: string,
  methodeInventaire: "comptage_manuel" | "saisie_directe"
): Journee {
  const db = getDb();

  // Vérifier qu'il n'y a pas déjà une journée en cours
  const enCours = getEnCours(magasinId);
  if (enCours) {
    throw new Error(
      `Une journée (${enCours.date}) est déjà en cours. Clôturez-la d'abord.`
    );
  }

  // Vérifier unicité (magasin_id, date)
  const existante = db
    .prepare("SELECT id FROM journees WHERE magasin_id = ? AND date = ?")
    .get(magasinId, date) as { id: number } | undefined;
  if (existante) {
    throw new Error(`Une journée existe déjà pour cette date (${date}).`);
  }

  const info = db
    .prepare(
      "INSERT INTO journees (magasin_id, date, methode_inventaire) VALUES (?, ?, ?)"
    )
    .run(magasinId, date, methodeInventaire);

  return getJournee(info.lastInsertRowid as number);
}

/**
 * Détail complet d'une journée (avec lignes de vente et dépenses).
 */
export function getDetail(id: number) {
  const journee = getJournee(id);

  const lignesStock = getDb()
    .prepare(
      `SELECT lv.*, ps.nom AS produit_nom
       FROM lignes_vente_stock lv
       JOIN produits_stock ps ON ps.id = lv.produit_id
       WHERE lv.journee_id = ?
       ORDER BY ps.nom`
    )
    .all(id);

  const lignesTsaky = getDb()
    .prepare(
      `SELECT lv.*, pt.nom AS produit_nom
       FROM lignes_vente_tsaky lv
       JOIN produits_tsaky pt ON pt.id = lv.produit_id
       WHERE lv.journee_id = ?
       ORDER BY pt.nom`
    )
    .all(id);

  const depenses = getDb()
    .prepare("SELECT * FROM depenses WHERE journee_id = ? ORDER BY id")
    .all(id);

  return { ...journee, lignesStock, lignesTsaky, depenses };
}

// ── Inventaire ────────────────────────────────────────

interface LigneInventaireStock {
  produit_id: number;
  /** Pour comptage_manuel : quantité restante après inventaire.
   *  Non fourni / null = skip (pas de vente). */
  quantite_restante?: number | null;
  /** Pour saisie_directe : quantité vendue. */
  quantite_vendue?: number | null;
  /** Pour les produits tsaky de type 'vrac' : montant encaissé libre. */
  montant_libre?: number | null;
  /** Pour les produits stock avec vente_fractionnee : montant encaissé. */
  montant_encaisse?: number | null;
}

/**
 * Enregistre les lignes d'inventaire pour le stock.
 * Le calcul diffère selon la méthode de la journée.
 */
export function ajouterInventaireStock(
  journeeId: number,
  lignes: LigneInventaireStock[]
): LigneVente[] {
  const db = getDb();
  const journee = getJournee(journeeId);
  checkEnCours(journee);

  const resultats: LigneVente[] = [];

  const insertLigne = db.prepare(
    `INSERT OR REPLACE INTO lignes_vente_stock
     (journee_id, produit_id, quantite_vendue, prix_unitaire, montant)
     VALUES (?, ?, ?, ?, ?)`
  );

  const updateStock = db.prepare(
    "UPDATE produits_stock SET quantite_stock = ? WHERE id = ?"
  );

  const getStock = db.prepare(
    "SELECT id, quantite_stock, prix_unitaire, vente_fractionnee FROM produits_stock WHERE id = ?"
  );

  const transaction = db.transaction(() => {
    for (const ligne of lignes) {
      const produit = getStock.get(ligne.produit_id) as {
        id: number;
        quantite_stock: number;
        prix_unitaire: number;
        vente_fractionnee: number;
      };
      if (!produit) {
        throw new Error(`Produit stock introuvable (id: ${ligne.produit_id})`);
      }

      // ── Produit avec vente fractionnée : saisie du montant encaissé ──
      if (produit.vente_fractionnee) {
        if (ligne.montant_encaisse == null || ligne.montant_encaisse <= 0) {
          continue; // skip si aucun montant fourni
        }
        const montant = ligne.montant_encaisse;
        if (montant < 0) {
          throw new Error(`Montant fractionné négatif pour le produit ${produit.id}`);
        }
        // Unités déduites = montant / prix_unitaire
        const unites = montant / produit.prix_unitaire;
        const nouvelleQuantite = produit.quantite_stock - unites;
        if (nouvelleQuantite < 0) {
          throw new Error(
            `Stock insuffisant pour le produit ${produit.id} : ${produit.quantite_stock} - ${unites} < 0`
          );
        }
        insertLigne.run(journeeId, ligne.produit_id, unites, produit.prix_unitaire, montant);
        updateStock.run(nouvelleQuantite, ligne.produit_id);
        resultats.push({
          id: 0,
          journee_id: journeeId,
          produit_id: ligne.produit_id,
          quantite_vendue: unites,
          prix_unitaire: produit.prix_unitaire,
          montant,
        });
        continue;
      }

      let quantiteVendue: number;
      let nouvelleQuantite: number;

      if (journee.methode_inventaire === "comptage_manuel") {
        // Si l'utilisateur ne fournit pas quantite_restante → skip → pas de vente
        if (ligne.quantite_restante == null) {
          continue; // skip ce produit
        }
        nouvelleQuantite = ligne.quantite_restante;
        quantiteVendue = produit.quantite_stock - nouvelleQuantite;
      } else {
        // saisie_directe
        quantiteVendue = ligne.quantite_vendue ?? 0;
        nouvelleQuantite = produit.quantite_stock - quantiteVendue;
      }

      if (quantiteVendue < 0) {
        throw new Error(
          `Quantité vendue négative pour le produit ${produit.id} : ${quantiteVendue}`
        );
      }
      if (nouvelleQuantite < 0) {
        throw new Error(
          `Stock insuffisant pour le produit ${produit.id} : ${produit.quantite_stock} - ${quantiteVendue} < 0`
        );
      }

      // Rien vendu → pas de ligne de vente, mais le skip est normal (comptage manuel avec restant = stock)
      if (quantiteVendue === 0) {
        continue;
      }

      const montant = quantiteVendue * produit.prix_unitaire;
      if (montant < 0) {
        throw new Error(
          `Montant invalide pour le produit ${produit.id} : ${montant}`
        );
      }
      const montantArr = montant;

      insertLigne.run(
        journeeId,
        ligne.produit_id,
        quantiteVendue,
        produit.prix_unitaire,
        montantArr
      );
      updateStock.run(nouvelleQuantite, ligne.produit_id);

      resultats.push({
        id: 0, // sera écrasé
        journee_id: journeeId,
        produit_id: ligne.produit_id,
        quantite_vendue: quantiteVendue,
        prix_unitaire: produit.prix_unitaire,
        montant: montantArr,
      });
    }
  });

  transaction();
  return resultats;
}

/**
 * Enregistre les lignes d'inventaire pour le tsaky.
 * Même logique que pour le stock, avec support des produits 'vrac'
 * (saisie directe du montant encaissé).
 */
export function ajouterInventaireTsaky(
  journeeId: number,
  lignes: LigneInventaireStock[]
): LigneVente[] {
  const db = getDb();
  const journee = getJournee(journeeId);
  checkEnCours(journee);

  const resultats: LigneVente[] = [];

  const insertLigne = db.prepare(
    `INSERT OR REPLACE INTO lignes_vente_tsaky
     (journee_id, produit_id, quantite_vendue, prix_unitaire, montant)
     VALUES (?, ?, ?, ?, ?)`
  );

  const updateTsaky = db.prepare(
    "UPDATE produits_tsaky SET quantite_jour = ? WHERE id = ?"
  );

  const getTsaky = db.prepare(
    "SELECT id, type, quantite_jour, prix_unitaire FROM produits_tsaky WHERE id = ?"
  );

  const transaction = db.transaction(() => {
    for (const ligne of lignes) {
      const produit = getTsaky.get(ligne.produit_id) as {
        id: number;
        type: string;
        quantite_jour: number;
        prix_unitaire: number;
      };
      if (!produit) {
        throw new Error(`Produit tsaky introuvable (id: ${ligne.produit_id})`);
      }

      // ── Produit de type 'vrac' : montant libre ──
      if (produit.type === "vrac") {
        if (ligne.montant_libre == null || ligne.montant_libre <= 0) {
          continue; // skip si aucun montant fourni
        }
        const montant = ligne.montant_libre;
        if (montant < 0) {
          throw new Error(`Montant vrac négatif pour le produit ${produit.id}`);
        }
        // quantite_vendue = 0, prix_unitaire = 0, montant = montant_libre
        insertLigne.run(journeeId, ligne.produit_id, 0, 0, montant);
        // Pas de mise à jour de stock pour le vrac
        resultats.push({
          id: 0,
          journee_id: journeeId,
          produit_id: ligne.produit_id,
          quantite_vendue: 0,
          prix_unitaire: 0,
          montant,
        });
        continue;
      }

      // ── Produit normal (avec prix et stock) ──
      let quantiteVendue: number;
      let nouvelleQuantite: number;

      if (journee.methode_inventaire === "comptage_manuel") {
        if (ligne.quantite_restante == null) {
          continue;
        }
        nouvelleQuantite = ligne.quantite_restante;
        quantiteVendue = produit.quantite_jour - nouvelleQuantite;
      } else {
        quantiteVendue = ligne.quantite_vendue ?? 0;
        nouvelleQuantite = produit.quantite_jour - quantiteVendue;
      }

      if (quantiteVendue < 0) {
        throw new Error(
          `Quantité vendue négative pour le tsaky ${produit.id} : ${quantiteVendue}`
        );
      }
      if (nouvelleQuantite < 0) {
        throw new Error(
          `Tsaky insuffisant pour le produit ${produit.id} : ${produit.quantite_jour} - ${quantiteVendue} < 0`
        );
      }

      // Rien vendu → skip
      if (quantiteVendue === 0) {
        continue;
      }

      const montant = quantiteVendue * produit.prix_unitaire;
      if (montant < 0) {
        throw new Error(
          `Montant invalide pour le tsaky ${produit.id} : ${montant}`
        );
      }
      const montantArr = montant;

      insertLigne.run(
        journeeId,
        ligne.produit_id,
        quantiteVendue,
        produit.prix_unitaire,
        montantArr
      );
      updateTsaky.run(nouvelleQuantite, ligne.produit_id);

      resultats.push({
        id: 0,
        journee_id: journeeId,
        produit_id: ligne.produit_id,
        quantite_vendue: quantiteVendue,
        prix_unitaire: produit.prix_unitaire,
        montant: montantArr,
      });
    }
  });

  transaction();
  return resultats;
}

// ── Dépenses ──────────────────────────────────────────

interface DepenseInput {
  type: "argent" | "produit" | "perte";
  montant?: number;           // pour type='argent' uniquement
  produit_cible?: "stock" | "tsaky"; // pour type='produit' ou 'perte'
  produit_id?: number;        // pour type='produit' ou 'perte'
  quantite?: number;          // pour type='produit' ou 'perte'
  hors_jour?: boolean;
  libelle?: string;
}

/**
 * Ajoute une dépense à une journée.
 *
 * Validation produit_id :
 *   Si type = 'produit' et produit_cible = 'stock'  → vérifie que l'id existe dans produits_stock
 *   Si type = 'produit' et produit_cible = 'tsaky'   → vérifie que l'id existe dans produits_tsaky
 *
 * Pour une dépense 'produit', le montant est calculé automatiquement
 * (quantité × prix_unitaire du produit) et la quantité est déduite du stock/tsaky.
 */
export function ajouterDepense(
  journeeId: number,
  input: DepenseInput
): Depense {
  const db = getDb();
  const journee = getJournee(journeeId);
  checkEnCours(journee);

  let montant: number;

  if (input.type === "argent") {
    if (input.montant == null || input.montant <= 0) {
      throw new Error("Le montant doit être > 0 pour une dépense 'argent'");
    }
    montant = input.montant;
  } else if (input.type === "produit") {
    // Validation obligatoire : produit_cible, produit_id, quantite doivent être fournis
    if (!input.produit_cible || !input.produit_id || !input.quantite) {
      throw new Error(
        "Une dépense 'produit' nécessite produit_cible, produit_id et quantite"
      );
    }
    if (input.quantite <= 0) {
      throw new Error("La quantité doit être > 0");
    }

    // Vérifier que le produit existe dans la bonne table (même magasin)
    if (input.produit_cible === "stock") {
      const produit = db
        .prepare(
          "SELECT id, prix_unitaire, quantite_stock FROM produits_stock WHERE id = ? AND magasin_id = ?"
        )
        .get(input.produit_id, journee.magasin_id) as
        | { id: number; prix_unitaire: number; quantite_stock: number }
        | undefined;
      if (!produit) {
        throw new Error(
          `Produit stock introuvable (id: ${input.produit_id})`
        );
      }
      if (produit.quantite_stock < input.quantite) {
        throw new Error(
          `Stock insuffisant pour le produit ${produit.id} : ${produit.quantite_stock} - ${input.quantite} < 0`
        );
      }

      montant = input.quantite * produit.prix_unitaire;

      // Déduire du stock
      db.prepare(
        "UPDATE produits_stock SET quantite_stock = quantite_stock - ? WHERE id = ?"
      ).run(input.quantite, input.produit_id);
    } else {
      // tsaky
      const produit = db
        .prepare(
          "SELECT id, prix_unitaire, quantite_jour FROM produits_tsaky WHERE id = ? AND magasin_id = ?"
        )
        .get(input.produit_id, journee.magasin_id) as
        | { id: number; prix_unitaire: number; quantite_jour: number }
        | undefined;
      if (!produit) {
        throw new Error(
          `Produit tsaky introuvable (id: ${input.produit_id})`
        );
      }
      if (produit.quantite_jour < input.quantite) {
        throw new Error(
          `Tsaky insuffisant pour le produit ${produit.id} : ${produit.quantite_jour} - ${input.quantite} < 0`
        );
      }

      montant = input.quantite * produit.prix_unitaire;

      // Déduire du tsaky
      db.prepare(
        "UPDATE produits_tsaky SET quantite_jour = quantite_jour - ? WHERE id = ?"
      ).run(input.quantite, input.produit_id);
    }

  } else if (input.type === "perte") {
    // Validation : produit_cible, produit_id, quantite, libelle requis
    if (!input.produit_cible || !input.produit_id || !input.quantite) {
      throw new Error(
        "Une perte nécessite produit_cible, produit_id et quantite"
      );
    }
    if (input.quantite <= 0) {
      throw new Error("La quantité doit être > 0");
    }
    if (!input.libelle || input.libelle.trim().length === 0) {
      throw new Error("Un libellé/raison est obligatoire pour une perte");
    }

    // Vérifier que le produit existe et déduire du stock
    if (input.produit_cible === "stock") {
      const produit = db
        .prepare(
          "SELECT id, prix_unitaire, quantite_stock FROM produits_stock WHERE id = ? AND magasin_id = ?"
        )
        .get(input.produit_id, journee.magasin_id) as
        | { id: number; prix_unitaire: number; quantite_stock: number }
        | undefined;
      if (!produit) {
        throw new Error(`Produit stock introuvable (id: ${input.produit_id})`);
      }
      if (produit.quantite_stock < input.quantite) {
        throw new Error(
          `Stock insuffisant pour le produit ${produit.id} : ${produit.quantite_stock} - ${input.quantite} < 0`
        );
      }

      montant = input.quantite * produit.prix_unitaire;

      // Déduire du stock
      db.prepare(
        "UPDATE produits_stock SET quantite_stock = quantite_stock - ? WHERE id = ?"
      ).run(input.quantite, input.produit_id);
    } else {
      // tsaky
      const produit = db
        .prepare(
          "SELECT id, prix_unitaire, quantite_jour FROM produits_tsaky WHERE id = ? AND magasin_id = ?"
        )
        .get(input.produit_id, journee.magasin_id) as
        | { id: number; prix_unitaire: number; quantite_jour: number }
        | undefined;
      if (!produit) {
        throw new Error(`Produit tsaky introuvable (id: ${input.produit_id})`);
      }
      if (produit.quantite_jour < input.quantite) {
        throw new Error(
          `Tsaky insuffisant pour le produit ${produit.id} : ${produit.quantite_jour} - ${input.quantite} < 0`
        );
      }

      montant = input.quantite * produit.prix_unitaire;

      // Déduire du tsaky
      db.prepare(
        "UPDATE produits_tsaky SET quantite_jour = quantite_jour - ? WHERE id = ?"
      ).run(input.quantite, input.produit_id);
    }
  } else {
    throw new Error(`Type de dépense invalide : ${input.type}`);
  }

  const info = db
    .prepare(
      `INSERT INTO depenses
       (journee_id, type, montant, produit_cible, produit_id, quantite, hors_jour, libelle)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      journeeId,
      input.type,
      montant,
      input.produit_cible ?? null,
      input.produit_id ?? null,
      input.quantite ?? null,
      input.hors_jour ? 1 : 0,
      input.libelle ?? ""
    );

  return db
    .prepare("SELECT * FROM depenses WHERE id = ?")
    .get(info.lastInsertRowid) as Depense;
}

// ── Calcul et clôture ─────────────────────────────────

/**
 * Calcule la recette brute, le total des dépenses et la recette théorique nette,
 * puis met à jour la journée.
 */
export function calculerRecette(journeeId: number) {
  const db = getDb();
  const journee = getJournee(journeeId);
  checkEnCours(journee);

  const recetteBruteRow = db
    .prepare(
      `SELECT COALESCE(SUM(lvs.montant), 0) + COALESCE(SUM(lvt.montant), 0) AS total
       FROM (SELECT COALESCE(SUM(montant), 0) AS montant FROM lignes_vente_stock WHERE journee_id = ?) lvs,
            (SELECT COALESCE(SUM(montant), 0) AS montant FROM lignes_vente_tsaky WHERE journee_id = ?) lvt`
    )
    .get(journeeId, journeeId) as { total: number };

  // Exclure les pertes du calcul des dépenses (elles n'affectent pas la recette)
  const totalDepensesRow = db
    .prepare(
      "SELECT COALESCE(SUM(montant), 0) AS total FROM depenses WHERE journee_id = ? AND type != 'perte'"
    )
    .get(journeeId) as { total: number };

  const recetteBrute = recetteBruteRow.total;
  const totalDepenses = totalDepensesRow.total;
  const recetteNette = recetteBrute - totalDepenses;

  db.prepare(
    `UPDATE journees
     SET recette_brute = ?, total_depenses = ?, recette_theorique_nette = ?
     WHERE id = ?`
  ).run(recetteBrute, totalDepenses, recetteNette, journeeId);

  // Retourner le détail complet avec les lignes de vente
  return getDetail(journeeId);
}

/**
 * Clôture une journée :
 *   1. Calcule la recette si pas déjà fait
 *   2. Calcule l'écart de caisse
 *   3. Déclenche la vérification CHECK du schéma (argent_reel_compte & ecart doivent être non NULL)
 *   4. Remet le tsaky à zéro
 *   5. Passe le statut à 'cloturee'
 */
export function cloturer(
  journeeId: number,
  argentReel: number
) {
  const db = getDb();
  const journee = getJournee(journeeId);
  checkEnCours(journee);

  if (argentReel < 0) {
    throw new Error("L'argent réel compté ne peut pas être négatif");
  }

  // Recalculer la recette au cas où
  const aRecalculer = getJournee(journeeId);
  if (aRecalculer.recette_brute === 0 && aRecalculer.total_depenses === 0) {
    calculerRecette(journeeId);
  }
  const fraiche = getJournee(journeeId);

  const ecart = argentReel - fraiche.recette_theorique_nette;

  const transaction = db.transaction(() => {
    // Mettre à jour les champs de clôture
    db.prepare(
      `UPDATE journees
       SET argent_reel_compte = ?, ecart = ?, statut = 'cloturee'
       WHERE id = ?`
    ).run(argentReel, ecart, journeeId);

    // Remettre le tsaky à zéro
    db.prepare(
      "UPDATE produits_tsaky SET quantite_jour = 0 WHERE magasin_id = ?"
    ).run(journee.magasin_id);
  });

  transaction();

  // Retourner le détail complet avec les lignes de vente
  return getDetail(journeeId);
}

// ── Listing ───────────────────────────────────────────

/**
 * Supprime une dépense et rembourse le stock/tsaky si c'était une dépense produit.
 */
export function supprimerDepense(journeeId: number, depenseId: number): { ok: true } {
  const db = getDb();
  const journee = getJournee(journeeId);
  checkEnCours(journee);

  const depense = db
    .prepare("SELECT * FROM depenses WHERE id = ? AND journee_id = ?")
    .get(depenseId, journeeId) as Depense | undefined;
  if (!depense) {
    throw new Error("Dépense introuvable");
  }

  const transaction = db.transaction(() => {
    // Si dépense produit ou perte, rembourser le stock/tsaky
    if ((depense.type === "produit" || depense.type === "perte") && depense.produit_id && depense.quantite) {
      if (depense.produit_cible === "stock") {
        db.prepare(
          "UPDATE produits_stock SET quantite_stock = quantite_stock + ? WHERE id = ?"
        ).run(depense.quantite, depense.produit_id);
      } else if (depense.produit_cible === "tsaky") {
        db.prepare(
          "UPDATE produits_tsaky SET quantite_jour = quantite_jour + ? WHERE id = ?"
        ).run(depense.quantite, depense.produit_id);
      }
    }
    // Supprimer la dépense
    db.prepare("DELETE FROM depenses WHERE id = ?").run(depenseId);
  });

  transaction();
  return { ok: true };
}

/**
 * Liste les journées d'un magasin (les plus récentes en premier).
 */
export function getAll(magasinId: number): Journee[] {
  return getDb()
    .prepare(
      "SELECT * FROM journees WHERE magasin_id = ? ORDER BY date DESC, id DESC"
    )
    .all(magasinId) as Journee[];
}
