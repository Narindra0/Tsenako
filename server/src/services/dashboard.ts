import { getDb } from "../db/connection";

export interface DashboardStats {
  aujourdHui: {
    statut: "en_cours" | "cloturee" | "pas_encours";
    recette_brute: number;
    total_depenses: number;
    recette_theorique_nette: number;
    argent_reel_compte: number | null;
    ecart: number | null;
  };
  derniereCloture: {
    date: string;
    recette_theorique_nette: number;
    argent_reel_compte: number;
    ecart: number;
  } | null;
  hebdo: {
    jour: string;       // "lun", "mar", etc.
    date: string;       // "2026-06-15"
    recette_nette: number;
    recette_brute: number;
  }[];
  mois: {
    recette_nette: number;
    recette_brute: number;
    total_depenses: number;
    nb_journees: number;
  };
  totalProduits: {
    stock: number;
    tsaky: number;
  };
}

const JOURS = ["dim", "lun", "mar", "mer", "jeu", "ven", "sam"];

function jourSemaine(dateStr: string): string {
  const d = new Date(dateStr + "T12:00:00");
  return JOURS[d.getDay()];
}

/**
 * Retourne les statistiques pour le tableau de bord d'un magasin.
 */
export function getStats(magasinId: number): DashboardStats {
  const db = getDb();

  // ── Aujourd'hui ─────────────────────────────────
  const aujourdHui = db
    .prepare(
      `SELECT statut, recette_brute, total_depenses, recette_theorique_nette,
              argent_reel_compte, ecart
       FROM journees
       WHERE magasin_id = ? AND date = date('now', 'localtime')
       LIMIT 1`
    )
    .get(magasinId) as {
      statut: string;
      recette_brute: number;
      total_depenses: number;
      recette_theorique_nette: number;
      argent_reel_compte: number | null;
      ecart: number | null;
    } | undefined;

  // ── Dernière clôture ────────────────────────────
  const derniereCloture = db
    .prepare(
      `SELECT date, recette_theorique_nette, argent_reel_compte, ecart
       FROM journees
       WHERE magasin_id = ? AND statut = 'cloturee'
       ORDER BY date DESC, id DESC
       LIMIT 1`
    )
    .get(magasinId) as {
      date: string;
      recette_theorique_nette: number;
      argent_reel_compte: number;
      ecart: number;
    } | undefined;

  // ── Hebdo (7 derniers jours) ────────────────────
  const hebdo = db
    .prepare(
      `SELECT date, recette_brute, recette_theorique_nette
       FROM journees
       WHERE magasin_id = ?
         AND date >= date('now', 'localtime', '-6 days')
         AND statut = 'cloturee'
       ORDER BY date ASC`
    )
    .all(magasinId) as {
      date: string;
      recette_brute: number;
      recette_theorique_nette: number;
    }[];

  // Compléter les 7 jours (même ceux sans données)
  const hebdoComplet: DashboardStats["hebdo"] = [];
  const aujourd = new Date();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(aujourd);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().slice(0, 10);
    const trouve = hebdo.find((h) => h.date === dateStr);
    hebdoComplet.push({
      jour: jourSemaine(dateStr),
      date: dateStr,
      recette_nette: trouve?.recette_theorique_nette ?? 0,
      recette_brute: trouve?.recette_brute ?? 0,
    });
  }

  // ── Mois en cours ───────────────────────────────
  const mois = db
    .prepare(
      `SELECT COALESCE(SUM(recette_theorique_nette), 0) AS recette_nette,
              COALESCE(SUM(recette_brute), 0) AS recette_brute,
              COALESCE(SUM(total_depenses), 0) AS total_depenses,
              COUNT(*) AS nb_journees
       FROM journees
       WHERE magasin_id = ?
         AND strftime('%Y-%m', date) = strftime('%Y-%m', 'now', 'localtime')
         AND statut = 'cloturee'`
    )
    .get(magasinId) as {
      recette_nette: number;
      recette_brute: number;
      total_depenses: number;
      nb_journees: number;
    };

  // ── Total produits ──────────────────────────────
  const stockCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM produits_stock WHERE magasin_id = ?")
    .get(magasinId) as { cnt: number };
  const tsakyCount = db
    .prepare("SELECT COUNT(*) AS cnt FROM produits_tsaky WHERE magasin_id = ?")
    .get(magasinId) as { cnt: number };

  return {
    aujourdHui: {
      statut: aujourdHui?.statut === "cloturee" ? "cloturee"
              : aujourdHui ? "en_cours" : "pas_encours",
      recette_brute: aujourdHui?.recette_brute ?? 0,
      total_depenses: aujourdHui?.total_depenses ?? 0,
      recette_theorique_nette: aujourdHui?.recette_theorique_nette ?? 0,
      argent_reel_compte: aujourdHui?.argent_reel_compte ?? null,
      ecart: aujourdHui?.ecart ?? null,
    },
    derniereCloture: derniereCloture
      ? {
          date: derniereCloture.date,
          recette_theorique_nette: derniereCloture.recette_theorique_nette,
          argent_reel_compte: derniereCloture.argent_reel_compte,
          ecart: derniereCloture.ecart,
        }
      : null,
    hebdo: hebdoComplet,
    mois: {
      recette_nette: mois.recette_nette,
      recette_brute: mois.recette_brute,
      total_depenses: mois.total_depenses,
      nb_journees: mois.nb_journees,
    },
    totalProduits: {
      stock: stockCount.cnt,
      tsaky: tsakyCount.cnt,
    },
  };
}
