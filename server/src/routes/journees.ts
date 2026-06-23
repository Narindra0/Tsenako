import { Router, Request, Response } from "express";
import * as journeesService from "../services/journees";

const router = Router();

// ── Journées ───────────────────────────────────────────

// GET /api/magasins/:magasinId/journees
router.get("/magasins/:magasinId/journees", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  res.json(journeesService.getAll(magasinId));
});

// GET /api/magasins/:magasinId/journees/en-cours
router.get(
  "/magasins/:magasinId/journees/en-cours",
  (req: Request, res: Response) => {
    const magasinId = Number(req.params.magasinId);
    const journee = journeesService.getEnCours(magasinId);
    if (!journee) {
      res.json(null);
      return;
    }
    // Renvoyer le détail complet
    res.json(journeesService.getDetail(journee.id));
  }
);

// POST /api/magasins/:magasinId/journees
router.post("/magasins/:magasinId/journees", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  const { date, methode_inventaire } = req.body;

  if (!date) {
    res.status(400).json({ error: "La date est requise (format YYYY-MM-DD)" });
    return;
  }
  if (!["comptage_manuel", "saisie_directe"].includes(methode_inventaire)) {
    res
      .status(400)
      .json({
        error:
          "La méthode d'inventaire doit être 'comptage_manuel' ou 'saisie_directe'",
      });
    return;
  }
  try {
    const journee = journeesService.creer(magasinId, date, methode_inventaire);
    res.status(201).json(journeesService.getDetail(journee.id));
  } catch (err: any) {
    res.status(409).json({ error: err.message });
  }
});

// GET /api/journees/:id
router.get("/journees/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  try {
    res.json(journeesService.getDetail(id));
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

// ── Inventaire ─────────────────────────────────────────

// POST /api/journees/:id/inventaire/stock
router.post("/journees/:id/inventaire/stock", (req: Request, res: Response) => {
  const journeeId = Number(req.params.id);
  const { lignes } = req.body;

  if (!Array.isArray(lignes)) {
    res.status(400).json({ error: "Le champ 'lignes' doit être un tableau" });
    return;
  }
  try {
    const resultat = journeesService.ajouterInventaireStock(journeeId, lignes);
    res.json(resultat);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/journees/:id/inventaire/tsaky
router.post(
  "/journees/:id/inventaire/tsaky",
  (req: Request, res: Response) => {
    const journeeId = Number(req.params.id);
    const { lignes } = req.body;

    if (!Array.isArray(lignes)) {
      res
        .status(400)
        .json({ error: "Le champ 'lignes' doit être un tableau" });
      return;
    }
    try {
      const resultat = journeesService.ajouterInventaireTsaky(
        journeeId,
        lignes
      );
      res.json(resultat);
    } catch (err: any) {
      res.status(400).json({ error: err.message });
    }
  }
);

// ── Dépenses ───────────────────────────────────────────

// POST /api/journees/:id/depenses
router.post("/journees/:id/depenses", (req: Request, res: Response) => {
  const journeeId = Number(req.params.id);
  const body = req.body;

  try {
    const depense = journeesService.ajouterDepense(journeeId, body);
    res.status(201).json(depense);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/journees/:id/depenses/:depId
router.delete("/journees/:id/depenses/:depId", (req: Request, res: Response) => {
  const journeeId = Number(req.params.id);
  const depId = Number(req.params.depId);

  try {
    const resultat = journeesService.supprimerDepense(journeeId, depId);
    res.json(resultat);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// ── Calcul et clôture ─────────────────────────────────

// POST /api/journees/:id/calculer
router.post("/journees/:id/calculer", (req: Request, res: Response) => {
  const journeeId = Number(req.params.id);
  try {
    const journee = journeesService.calculerRecette(journeeId);
    res.json(journee);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// POST /api/journees/:id/cloturer
router.post("/journees/:id/cloturer", (req: Request, res: Response) => {
  const journeeId = Number(req.params.id);
  const { argent_reel_compte } = req.body;

  if (
    argent_reel_compte === undefined ||
    typeof argent_reel_compte !== "number"
  ) {
    res
      .status(400)
      .json({ error: "Le champ 'argent_reel_compte' est requis (nombre)" });
    return;
  }
  try {
    const journee = journeesService.cloturer(journeeId, argent_reel_compte);
    res.json(journee);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
