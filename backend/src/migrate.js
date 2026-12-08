const fs = require("node:fs");
const path = require("node:path");
const pool = require("./db");

const migrationFiles = [
  "2026-12-07-animal-groups.sql",
  "2026-12-07-registration-exam-fields.sql",
  "2026-12-08-farm-visits.sql"
];
const requiredTables = [
  "physician_visit_settings",
  "physician_availability",
  "visit_requests"
];
const requiredColumns = [
  "species_details",
  "animal_count",
  "health_history",
  "registration_symptoms",
  "registration_diagnosis",
  "registration_treatment"
];

async function applyMigrations() {
  let client;
  let transactionStarted = false;

  try {
    client = await pool.connect();
    const table = await client.query("SELECT to_regclass('pets') AS pets_table");
    if (!table.rows[0].pets_table) {
      throw new Error("The configured database search path does not contain a pets table.");
    }

    await client.query("BEGIN");
    transactionStarted = true;

    for (const migrationFile of migrationFiles) {
      const migrationPath = path.resolve(
        __dirname,
        "..",
        "..",
        "database",
        "migrations",
        migrationFile
      );
      await client.query(fs.readFileSync(migrationPath, "utf8"));
    }

    await client.query("COMMIT");
    transactionStarted = false;

    const result = await client.query(
      `SELECT column_name
         FROM information_schema.columns
        WHERE table_schema = current_schema()
          AND table_name = 'pets'
          AND column_name = ANY($1::text[])`,
      [requiredColumns]
    );
    const foundColumns = new Set(result.rows.map((row) => row.column_name));
    const missingColumns = requiredColumns.filter(
      (column) => !foundColumns.has(column)
    );

    const tableResult = await client.query(
      `SELECT table_name
         FROM information_schema.tables
        WHERE table_schema = current_schema()
          AND table_name = ANY($1::text[])`,
      [requiredTables]
    );
    const foundTables = new Set(tableResult.rows.map((row) => row.table_name));
    const missingTables = requiredTables.filter((table) => !foundTables.has(table));

    if (missingTables.length) {
      throw new Error(
        `Migration verification failed; missing tables: ${missingTables.join(", ")}`
      );
    }

    if (missingColumns.length) {
      throw new Error(
        `Migration verification failed; missing columns: ${missingColumns.join(", ")}`
      );
    }

    console.log("Animal registration and farm visit migrations applied and verified.");
  } catch (error) {
    if (transactionStarted && client) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Migration rollback failed:", rollbackError.message);
      }
    }
    console.error("Animal registration migration failed:", error.message);
    process.exitCode = 1;
  } finally {
    if (client) client.release();
    await pool.end();
  }
}

applyMigrations();