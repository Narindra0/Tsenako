import { Router, Request, Response } from "express";
import * as magasinsService from "../services/magasins";

const router = Router();

// GET /api/magasins
router.get("/magasins", (_req: Request, res: Response) => {
  res.json(magasinsService.getAll());
});

// GET /api/magasins/:id
router.get("/magasins/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const magasin = magasinsService.getById(id);
  if (!magasin) {
    res.status(404).json({ error: "Magasin introuvable" });
    return;
  }
  res.json(magasin);
});

// POST /api/magasins
router.post("/magasins", (req: Request, res: Response) => {
  const { nom } = req.body;
  if (!nom || typeof nom !== "string" || nom.trim().length === 0) {
    res.status(400).json({ error: "Le nom du magasin est requis" });
    return;
  }
  try {
    const magasin = magasinsService.create(nom.trim());
    res.status(201).json(magasin);
  } catch (err: any) {
    if (err.message?.includes("UNIQUE")) {
      res.status(409).json({ error: "Ce nom de magasin existe déjà" });
      return;
    }
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/magasins/:id
router.put("/magasins/:id", (req: Request, res: Response) => {
  const id = Number(req.params.id);
  const { nom } = req.body;
  if (!nom || typeof nom !== "string" || nom.trim().length === 0) {
    res.status(400).json({ error: "Le nom du magasin est requis" });
    return;
  }
  try {
    const magasin = magasinsService.update(id, nom.trim());
    res.json(magasin);
  } catch (err: any) {
    res.status(404).json({ error: err.message });
  }
});

export default router;
