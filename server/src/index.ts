import express from "express";
import cors from "cors";
import { initDb, getDb, closeDb } from "./db/connection";

import magasinsRouter from "./routes/magasins";
import stockRouter from "./routes/stock";
import tsakyRouter from "./routes/tsaky";
import journeesRouter from "./routes/journees";
import dashboardRouter from "./routes/dashboard";
import categoriesRouter from "./routes/categories";

const app = express();
const PORT = process.env.PORT ?? 3001;

// ── Middleware ──────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ── Database init ───────────────────────────────────────
try {
  initDb();
} catch (err) {
  console.error("❌ Impossible d'initialiser la base de données :", err);
  process.exit(1);
}
const db = getDb();

// ── Routes ──────────────────────────────────────────────
app.get("/api/health", (_req, res) => {
  const row = db.prepare("SELECT COUNT(*) AS cnt FROM _migrations").get() as { cnt: number };
  res.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    migrations: row.cnt,
  });
});

app.use("/api", magasinsRouter);
app.use("/api", stockRouter);
app.use("/api", tsakyRouter);
app.use("/api", journeesRouter);
app.use("/api", dashboardRouter);
app.use("/api", categoriesRouter);

// ── 404 fallback ────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: "Route introuvable" });
});

// ── Graceful shutdown ───────────────────────────────────
process.on("SIGINT", () => {
  console.log("\nFermeture du serveur…");
  closeDb();
  process.exit(0);
});

process.on("SIGTERM", () => {
  closeDb();
  process.exit(0);
});

// ── Startup ─────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✓ Serveur démarré sur http://localhost:${PORT}`);
  console.log(`  Health check : http://localhost:${PORT}/api/health`);
});
