import { Router, Request, Response } from "express";
import * as tsakyService from "../services/produits-tsaky";

const router = Router();

// GET /api/magasins/:magasinId/tsaky
router.get("/magasins/:magasinId/tsaky", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  res.json(tsakyService.getAll(magasinId));
});

// POST /api/magasins/:magasinId/tsaky
router.post("/magasins/:magasinId/tsaky", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  const { nom, prix_unitaire, quantite_initiale, type } = req.body;

  if (!nom || typeof nom !== "string" || nom.trim().length === 0) {
    res.status(400).json({ error: "Le nom du produit tsaky est requis" });
    return;
  }

  const typeProduit: "normal" | "vrac" = type === "vrac" ? "vrac" : "normal";

  if (typeProduit === "normal") {
    if (!prix_unitaire || typeof prix_unitaire !== "number" || prix_unitaire <= 0) {
      res.status(400).json({ error: "Le prix unitaire doit être > 0 pour un produit normal" });
      return;
    }
  } else {
    // vrac : pas de prix, pas de stock initial
    if (prix_unitaire != null && (typeof prix_unitaire !== "number" || prix_unitaire < 0)) {
      res.status(400).json({ error: "Le prix unitaire ne doit pas être fourni pour un produit vrac" });
      return;
    }
  }

  try {
    const produit = tsakyService.create(
      magasinId,
      nom.trim(),
      typeProduit === "vrac" ? 0 : prix_unitaire,
      typeProduit === "vrac" ? 0 : (quantite_initiale ?? 0),
      typeProduit
    );
    res.status(201).json(produit);
  } catch (err: any) {
    if (err.message?.includes("UNIQUE")) {
      res.status(409).json({ error: "Ce produit tsaky existe déjà dans ce magasin" });
      return;
    }
    res.status(400).json({ error: err.message });
  }
});

// GET /api/tsaky/:id
router.get("/tsaky/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const produit = tsakyService.getById(id);
  if (!produit) {
    res.status(404).json({ error: "Produit tsaky introuvable" });
    return;
  }
  res.json(produit);
});

// PUT /api/tsaky/:id
router.put("/tsaky/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { nom, prix_unitaire } = req.body;
  try {
    const produit = tsakyService.update(id, nom, prix_unitaire);
    res.json(produit);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

// POST /api/tsaky/:id/entree
router.post("/tsaky/:id/entree", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { quantite } = req.body;

  if (!quantite || typeof quantite !== "number" || quantite <= 0) {
    res.status(400).json({ error: "La quantité doit être > 0" });
    return;
  }
  try {
    const produit = tsakyService.ajouterEntree(id, quantite);
    res.json(produit);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

export default router;
