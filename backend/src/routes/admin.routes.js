
const express = require("express");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const pool = require("../db");
const { authenticate, authorize } = require("../middleware/auth.middleware");

const router = express.Router();

const roleMap = {
  admin: "admin",
  veterinarian: "doctor",
  receptionist: "receptionist",
  pet_owner: "owner",
};

function validSetupKey(providedKey) {
  const configuredKey = process.env.ADMIN_SETUP_KEY;

  if (!configuredKey || !providedKey) return false;

  const provided = Buffer.from(String(providedKey));
  const expected = Buffer.from(configuredKey);

  return (
    provided.length === expected.length &&
    crypto.timingSafeEqual(provided, expected)
  );
}

// Public: check whether first-admin setup is still available.
router.get("/setup/status", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT EXISTS (SELECT 1 FROM users WHERE role = 'admin') AS admin_exists"
    );

    res.json({
      success: true,
      setupAvailable:
        !result.rows[0].admin_exists &&
        Boolean(process.env.ADMIN_SETUP_KEY),
    });
  } catch (error) {
    console.error("Admin setup status error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not check admin setup status",
    });
  }
});

// Public, one-time: create the first administrator.
router.post("/setup/register", async (req, res) => {
  const { full_name, email, password, setup_key } = req.body;

  if (!full_name?.trim() || !email?.trim() || !password || !setup_key) {
    return res.status(400).json({
      success: false,
      message: "Name, email, password and setup key are required",
    });
  }

  if (full_name.trim().length > 100) {
    return res.status(400).json({
      success: false,
      message: "Name must be 100 characters or fewer",
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters",
    });
  }

  if (!validSetupKey(setup_key)) {
    return res.status(403).json({
      success: false,
      message: "Invalid admin setup key",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Serialize simultaneous first-admin registration attempts.
    await client.query("SELECT pg_advisory_xact_lock(734921, 1)");

    const existingAdmin = await client.query(
      "SELECT id FROM users WHERE role = 'admin' LIMIT 1"
    );

    if (existingAdmin.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Initial admin setup has already been completed",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await client.query(
      "SELECT id FROM users WHERE email = $1",
      [normalizedEmail]
    );

    if (existingUser.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "This email is already registered",
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await client.query(
      `INSERT INTO users
       (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'admin', TRUE)
       RETURNING id, full_name, email, role, created_at`,
      [full_name.trim(), normalizedEmail, passwordHash]
    );

    const admin = result.rows[0];

    await client.query(
      `INSERT INTO admin_activity_logs
       (admin_user_id, action, details)
       VALUES ($1, $2, $3)`,
      [
        admin.id,
        "FIRST_ADMIN_CREATED",
        JSON.stringify({ email: admin.email }),
      ]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Initial administrator created successfully. Please sign in.",
      user: {
        id: admin.id,
        name: admin.full_name,
        email: admin.email,
        role: "admin",
        dbRole: "admin",
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("First admin registration error:", error.message);

    res.status(500).json({
      success: false,
      message: "Could not create the initial administrator",
    });
  } finally {
    client.release();
  }
});

// All routes below require an authenticated administrator.
router.use(authenticate, authorize("admin"));

// Create additional administrators.
router.post("/users", async (req, res) => {
  const { full_name, email, password } = req.body;

  if (!full_name?.trim() || !email?.trim() || !password) {
    return res.status(400).json({
      success: false,
      message: "Name, email and password are required",
    });
  }

  if (password.length < 8 || full_name.trim().length > 100) {
    return res.status(400).json({
      success: false,
      message: "Use a name up to 100 characters and password of at least 8 characters",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const normalizedEmail = email.trim().toLowerCase();

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await client.query(
      `INSERT INTO users
       (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'admin', TRUE)
       RETURNING id, full_name, email, role, is_active, created_at`,
      [full_name.trim(), normalizedEmail, passwordHash]
    );

    const newAdmin = result.rows[0];

    await client.query(
      `INSERT INTO admin_activity_logs
       (admin_user_id, action, details)
       VALUES ($1, $2, $3)`,
      [
        req.user.id,
        "ADMIN_ACCOUNT_CREATED",
        JSON.stringify({
          createdUserId: newAdmin.id,
          email: newAdmin.email,
        }),
      ]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Admin account created successfully",
      user: {
        ...newAdmin,
        role: "admin",
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This email is already registered",
      });
    }

    console.error("Create admin error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not create admin account",
    });
  } finally {
    client.release();
  }
});

// Admin dashboard: live database counts.
router.get("/overview", async (req, res) => {
  try {
    const queries = await Promise.all([
      pool.query("SELECT COUNT(*)::int AS total FROM users"),
      pool.query("SELECT COUNT(*)::int AS total FROM users WHERE role = 'admin'"),
      pool.query("SELECT COUNT(*)::int AS total FROM users WHERE role IN ('veterinarian', 'receptionist')"),
      pool.query("SELECT COUNT(*)::int AS total FROM owners"),
      pool.query("SELECT COUNT(*)::int AS total FROM pets"),
      pool.query("SELECT COUNT(*)::int AS total FROM appointments"),
      pool.query("SELECT COUNT(*)::int AS total FROM invoices"),
    ]);

    res.json({
      success: true,
      overview: {
        totalUsers: queries[0].rows[0].total,
        administrators: queries[1].rows[0].total,
        clinicStaff: queries[2].rows[0].total,
        owners: queries[3].rows[0].total,
        pets: queries[4].rows[0].total,
        appointments: queries[5].rows[0].total,
        invoices: queries[6].rows[0].total,
      },
    });
  } catch (error) {
    console.error("Admin overview error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not load admin overview",
    });
  }
});

// Recent admin activity.
router.get("/activity", async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         logs.id,
         logs.action,
         logs.details,
         logs.created_at,
         users.full_name AS admin_name,
         users.email AS admin_email
       FROM admin_activity_logs logs
       LEFT JOIN users ON users.id = logs.admin_user_id
       ORDER BY logs.created_at DESC
       LIMIT 20`
    );

    res.json({
      success: true,
      activities: result.rows,
    });
  } catch (error) {
    console.error("Admin activity error:", error.message);
    res.status(500).json({
      success: false,
      message: "Could not load admin activity",
    });
  }
});

module.exports = router;
