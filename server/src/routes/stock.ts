import { Router, Request, Response } from "express";
import * as stockService from "../services/produits-stock";

const router = Router();

// GET /api/magasins/:magasinId/stock
router.get("/magasins/:magasinId/stock", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  res.json(stockService.getAll(magasinId));
});

// POST /api/magasins/:magasinId/stock
router.post("/magasins/:magasinId/stock", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  const { nom, prix_unitaire, quantite_initiale, vente_fractionnee, categorie_id } = req.body;

  if (!nom || typeof nom !== "string" || nom.trim().length === 0) {
    res.status(400).json({ error: "Le nom du produit est requis" });
    return;
  }
  if (!prix_unitaire || typeof prix_unitaire !== "number" || prix_unitaire <= 0) {
    res.status(400).json({ error: "Le prix unitaire doit être > 0" });
    return;
  }
  try {
    const vf = vente_fractionnee === true ? 1 : 0;
    const catId = categorie_id != null ? Number(categorie_id) : null;
    const produit = stockService.create(
      magasinId,
      nom.trim(),
      prix_unitaire,
      quantite_initiale ?? 0,
      vf,
      catId
    );
    res.status(201).json(produit);
  } catch (err: any) {
    if (err.message?.includes("UNIQUE")) {
      res.status(409).json({ error: "Ce produit existe déjà dans ce magasin" });
      return;
    }
    res.status(400).json({ error: err.message });
  }
});

// GET /api/stock/:id
router.get("/stock/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const produit = stockService.getById(id);
  if (!produit) {
    res.status(404).json({ error: "Produit stock introuvable" });
    return;
  }
  res.json(produit);
});

// PUT /api/stock/:id
router.put("/stock/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { nom, prix_unitaire, vente_fractionnee, categorie_id } = req.body;
  try {
    const vf = vente_fractionnee !== undefined ? (vente_fractionnee === true ? 1 : 0) : undefined;
    const catId = categorie_id !== undefined ? (categorie_id != null ? Number(categorie_id) : null) : undefined;
    const produit = stockService.update(id, nom, prix_unitaire, vf, catId);
    res.json(produit);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

// POST /api/stock/:id/entree
router.post("/stock/:id/entree", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { quantite } = req.body;

  if (!quantite || typeof quantite !== "number" || quantite <= 0) {
    res.status(400).json({ error: "La quantité doit être > 0" });
    return;
  }
  try {
    const produit = stockService.ajouterEntree(id, quantite);
    res.json(produit);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

export default router;
