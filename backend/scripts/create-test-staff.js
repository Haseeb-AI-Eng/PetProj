
const { Pool } = require("pg");
const bcrypt = require("bcryptjs");
const dotenv = require("dotenv");
const path = require("path");

dotenv.config({
  path: path.join(__dirname, "../.env"),
});

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is missing from backend/.env");
}

if (!process.env.VET_PASSWORD || !process.env.RECEPTION_PASSWORD) {
  throw new Error(
    "Add VET_PASSWORD and RECEPTION_PASSWORD to backend/.env"
  );
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

const staffAccounts = [
  {
    full_name: "Test Veterinarian",
    email: "test.vet@petclinic.local",
    password: process.env.VET_PASSWORD,
    role: "veterinarian",
    specialization: null,
    qualification: null,
  },
  {
    full_name: "Test Receptionist",
    email: "test.receptionist@petclinic.local",
    password: process.env.RECEPTION_PASSWORD,
    role: "receptionist",
    specialization: null,
    qualification: null,
  },
];

async function createStaff() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const staff of staffAccounts) {
      const existing = await client.query(
        "SELECT id, role FROM users WHERE email = $1",
        [staff.email]
      );

      let userId;

      if (existing.rows.length > 0) {
        const user = existing.rows[0];

        if (user.role !== staff.role) {
          throw new Error(
            `Email ${staff.email} already exists with role ${user.role}`
          );
        }

        userId = user.id;
        console.log(`Account already exists: ${staff.email}`);
      } else {
        const passwordHash = await bcrypt.hash(staff.password, 12);

        const result = await client.query(
          `INSERT INTO users
            (full_name, email, password_hash, role, is_active)
           VALUES ($1, $2, $3, $4, TRUE)
           RETURNING id`,
          [
            staff.full_name,
            staff.email,
            passwordHash,
            staff.role,
          ]
        );

        userId = result.rows[0].id;
        console.log(`Created account: ${staff.email}`);
      }

      const profile = await client.query(
        "SELECT id FROM staff_profiles WHERE user_id = $1",
        [userId]
      );

      if (profile.rows.length === 0) {
        await client.query(
          `INSERT INTO staff_profiles
            (user_id, specialization, qualification)
           VALUES ($1, $2, $3)`,
          [
            userId,
            staff.specialization,
            staff.qualification,
          ]
        );

        console.log(`Created staff profile: ${staff.email}`);
      } else {
        console.log(`Profile already exists: ${staff.email}`);
      }
    }

    await client.query("COMMIT");
    console.log("\nStaff accounts setup completed successfully.");
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Staff setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

createStaff();
