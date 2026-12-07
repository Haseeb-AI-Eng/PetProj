
const express = require("express");
const { authenticate, authorize } = require("../middleware/auth.middleware");
const bcrypt = require("bcryptjs");
const router = express.Router();
const pool = require("../db");
router.use(authenticate, authorize("admin"));

// GET all active staff
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        u.role,
        u.is_active,
        u.created_at,
        sp.id AS staff_profile_id,
        sp.specialization,
        sp.qualification,
        sp.joining_date,
        sp.salary
      FROM users u
      INNER JOIN staff_profiles sp ON u.id = sp.user_id
      WHERE u.is_active = TRUE
      ORDER BY u.id DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      staff: result.rows
    });
  } catch (error) {
    console.error("Get staff error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch staff"
    });
  }
});

// GET staff by ID (users.id)
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        u.id,
        u.full_name,
        u.email,
        u.phone,
        u.role,
        u.is_active,
        u.created_at,
        sp.id AS staff_profile_id,
        sp.specialization,
        sp.qualification,
        sp.joining_date,
        sp.salary
      FROM users u
      INNER JOIN staff_profiles sp ON u.id = sp.user_id
      WHERE u.id = $1 AND u.is_active = TRUE
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found"
      });
    }

    res.json({
      success: true,
      staff: result.rows[0]
    });
  } catch (error) {
    console.error("Get staff error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch staff member"
    });
  }
});

// CREATE staff
router.post("/", async (req, res) => {
  const {
    full_name,
    email,
    password,
    phone,
    role,
    specialization,
    qualification,
    joining_date,
    salary
  } = req.body;

  const client = await pool.connect();

  try {
    if (!full_name || !email || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "full_name, email, password and role are required"
      });
    }

    const allowedRoles = ["veterinarian", "receptionist"];

    if (!allowedRoles.includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Role must be veterinarian or receptionist"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must contain at least 8 characters"
      });
    }

    await client.query("BEGIN");

    const passwordHash = await bcrypt.hash(password, 10);

    const userResult = await client.query(`
      INSERT INTO users
      (full_name, email, password_hash, phone, role)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING id, full_name, email, phone, role, is_active
    `, [
      full_name,
      email,
      passwordHash,
      phone || null,
      role
    ]);

    const user = userResult.rows[0];

    const profileResult = await client.query(`
      INSERT INTO staff_profiles
      (user_id, specialization, qualification, joining_date, salary)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `, [
      user.id,
      specialization || null,
      qualification || null,
      joining_date || null,
      salary || null
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Staff member created successfully",
      staff: {
        ...user,
        staff_profile: profileResult.rows[0]
      }
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create staff error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create staff member"
    });
  } finally {
    client.release();
  }
});

// UPDATE staff
router.put("/:id", async (req, res) => {
  const {
    full_name,
    email,
    password,
    phone,
    role,
    specialization,
    qualification,
    joining_date,
    salary
  } = req.body;

  const client = await pool.connect();

  try {
    const existing = await client.query(`
      SELECT id FROM users
      WHERE id = $1 AND is_active = TRUE
    `, [req.params.id]);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found"
      });
    }

    if (role && !["veterinarian", "receptionist"].includes(role)) {
      return res.status(400).json({
        success: false,
        message: "Invalid staff role"
      });
    }

    await client.query("BEGIN");

    let passwordHash = null;

    if (password) {
      if (password.length < 8) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Password must contain at least 8 characters"
        });
      }

      passwordHash = await bcrypt.hash(password, 10);
    }

    await client.query(`
      UPDATE users
      SET full_name = COALESCE($1, full_name),
          email = COALESCE($2, email),
          phone = COALESCE($3, phone),
          role = COALESCE($4, role),
          password_hash = COALESCE($5, password_hash)
      WHERE id = $6
    `, [
      full_name || null,
      email || null,
      phone || null,
      role || null,
      passwordHash,
      req.params.id
    ]);

    await client.query(`
      UPDATE staff_profiles
      SET specialization = $1,
          qualification = $2,
          joining_date = $3,
          salary = $4
      WHERE user_id = $5
    `, [
      specialization ?? null,
      qualification ?? null,
      joining_date ?? null,
      salary ?? null,
      req.params.id
    ]);

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Staff member updated successfully"
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update staff error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update staff member"
    });
  } finally {
    client.release();
  }
});

// DELETE staff (soft delete)
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      UPDATE users
      SET is_active = FALSE
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Staff member not found"
      });
    }

    res.json({
      success: true,
      message: "Staff member deactivated successfully"
    });
  } catch (error) {
    console.error("Delete staff error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to deactivate staff member"
    });
  }
});

module.exports = router;
