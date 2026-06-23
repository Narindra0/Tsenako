import { Router, Request, Response } from "express";
import * as categoriesService from "../services/categories";

const router = Router();

// GET /api/magasins/:magasinId/categories
router.get("/magasins/:magasinId/categories", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  res.json(categoriesService.getAll(magasinId));
});

// POST /api/magasins/:magasinId/categories
router.post("/magasins/:magasinId/categories", (req: Request, res: Response) => {
  const magasinId = Number(req.params.magasinId);
  const { nom } = req.body;

  if (!nom || typeof nom !== "string" || nom.trim().length === 0) {
    res.status(400).json({ error: "Le nom de la catégorie est requis" });
    return;
  }

  try {
    const cat = categoriesService.create(magasinId, nom.trim());
    res.status(201).json(cat);
  } catch (err: any) {
    if (err.message?.includes("UNIQUE")) {
      res.status(409).json({ error: "Cette catégorie existe déjà" });
      return;
    }
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/categories/:id
router.put("/categories/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { nom } = req.body;

  if (!nom || typeof nom !== "string" || nom.trim().length === 0) {
    res.status(400).json({ error: "Le nom de la catégorie est requis" });
    return;
  }

  try {
    const cat = categoriesService.update(id, nom.trim());
    res.json(cat);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

// DELETE /api/categories/:id
router.delete("/categories/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);

  try {
    categoriesService.remove(id);
    res.json({ success: true });
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

export default router;
