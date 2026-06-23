import { Router, Request, Response } from "express";
import * as dashboardService from "../services/dashboard";

const router = Router();

// GET /api/magasins/:id/dashboard
router.get("/magasins/:id/dashboard", (req: Request, res: Response) => {
  const magasinId = Number(req.params.id);
  try {
    const stats = dashboardService.getStats(magasinId);
    res.json(stats);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;
