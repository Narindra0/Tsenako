// =============================================================================
// Database connection — SQLite + migration runner
// =============================================================================

import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

let db: Database.Database | null = null;

/**
 * Returns the current database instance.
 * Must be called after `initDb()`.
 */
export function getDb(): Database.Database {
  if (!db) {
    throw new Error(
      "Base de données non initialisée. Appelez initDb() avant getDb()."
    );
  }
  return db;
}

/**
 * Initialise la base de données :
 *   1. Crée le dossier data/ si nécessaire
 *   2. Ouvre / crée le fichier SQLite
 *   3. Active WAL mode + foreign keys
 *   4. Exécute les migrations non encore appliquées
 */
export function initDb(dbPath?: string): Database.Database {
  const resolvedPath =
    dbPath ?? path.resolve(__dirname, "..", "..", "data", "bar-ako.db");

  // ── S'assurer que le dossier data/ existe ───────────
  const dataDir = path.dirname(resolvedPath);
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }

  // ── Ouvrir la base ──────────────────────────────────
  db = new Database(resolvedPath);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");

  // ── Appliquer les migrations ────────────────────────
  runMigrations(db);

  console.log(`✓ Base de données prête : ${resolvedPath}`);
  return db;
}

/**
 * Applique les migrations SQL non encore exécutées.
 * Lit les fichiers .sql du dossier migrations/ dans l'ordre alphabétique
 * (numérotés : 001_xxx.sql, 002_xxx.sql, …).
 */
function runMigrations(database: Database.Database): void {
  // Désactiver temporairement les FK pendant les migrations
  // (les PRAGMA ne peuvent pas être modifiés DANS une transaction)
  database.pragma("foreign_keys = OFF");

  // Créer la table de tracking si elle n'existe pas
  database.exec(`
    CREATE TABLE IF NOT EXISTS _migrations (
      version      TEXT PRIMARY KEY,
      appliquee_le TEXT NOT NULL DEFAULT (datetime('now', 'localtime'))
    )
  `);

  // Récupérer la liste des migrations déjà appliquées
  const applied = new Set(
    database
      .prepare("SELECT version FROM _migrations ORDER BY version")
      .all()
      .map((row: unknown) => (row as { version: string }).version)
  );

  // Lire les fichiers du dossier migrations/
  const migrationsDir = path.join(__dirname, "migrations");
  if (!fs.existsSync(migrationsDir)) {
    console.warn("  ⚠ Aucun dossier migrations/ trouvé.");
    database.pragma("foreign_keys = ON");
    return;
  }

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const insertStmt = database.prepare(
    "INSERT INTO _migrations (version) VALUES (?)"
  );

  for (const file of files) {
    const version = file.replace(/\.sql$/, "");
    if (applied.has(version)) {
      continue; // déjà appliquée
    }

    const sql = fs.readFileSync(path.join(migrationsDir, file), "utf-8");

    // Chaque migration est exécutée dans une transaction atomique
    const runOnce = database.transaction(() => {
      database.exec(sql);
      insertStmt.run(version);
    });

    runOnce();
    console.log(`  ✓ Migration appliquée : ${file}`);
  }

  // Réactiver les FK après toutes les migrations
  database.pragma("foreign_keys = ON");
}

/**
 * Ferme proprement la connexion à la base de données.
 */
export function closeDb(): void {
  if (db) {
    db.close();
    db = null;
    console.log("✓ Connexion à la base fermée.");
  }
}
