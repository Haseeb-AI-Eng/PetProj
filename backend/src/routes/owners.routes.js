
const express = require("express");
const bcrypt = require("bcryptjs");
const router = express.Router();
const pool = require("../db");
const { authenticate, authorize } = require("../middleware/auth.middleware");

// GET owners:
// Admin and receptionist can see all active owners.
// Pet owners can only see their own profile.
router.get(
  "/",
  authenticate,
  async (req, res) => {
    try {
      let query = `
        SELECT
          o.id,
          o.user_id,
          u.full_name,
          u.email,
          u.phone,
          o.address,
          o.city,
          o.emergency_contact,
          o.created_at
        FROM owners o
        LEFT JOIN users u ON u.id = o.user_id
        WHERE o.is_active = TRUE
      `;

      const params = [];

      if (req.user.role === "pet_owner") {
        query += " AND o.user_id = $1";
        params.push(req.user.id);
      } else if (!["admin", "receptionist"].includes(req.user.role)) {
        return res.status(403).json({
          success: false,
          message: "You do not have permission to view owners"
        });
      }

      query += " ORDER BY o.id DESC";

      const result = await pool.query(query, params);

      res.json({
        success: true,
        count: result.rows.length,
        owners: result.rows
      });
    } catch (error) {
      console.error("Get owners error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to fetch owners"
      });
    }
  }
);

// POST: Admin/receptionist can register a new owner.
router.post(
  "/",
  authenticate,
  authorize("admin", "receptionist"),
  async (req, res) => {
    const {
      full_name,
      email,
      password,
      phone,
      address,
      city,
      emergency_contact
    } = req.body;

    if (!full_name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({
        success: false,
        message: "Full name, email and password are required"
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 8 characters"
      });
    }

    let client;

    try {
      client = await pool.connect();
      await client.query("BEGIN");

      const hashedPassword = await bcrypt.hash(password, 10);

      const userResult = await client.query(
        `INSERT INTO users
          (full_name, email, password_hash, phone, role)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, full_name, email, phone, role`,
        [
          full_name.trim(),
          email.trim().toLowerCase(),
          hashedPassword,
          phone || null,
          "pet_owner"
        ]
      );

      const user = userResult.rows[0];

      const ownerResult = await client.query(
        `INSERT INTO owners
          (user_id, address, city, emergency_contact)
         VALUES ($1, $2, $3, $4)
         RETURNING id, user_id, address, city, emergency_contact`,
        [
          user.id,
          address || null,
          city || null,
          emergency_contact || null
        ]
      );

      await client.query("COMMIT");

      res.status(201).json({
        success: true,
        message: "Animal owner registered successfully",
        user,
        owner: ownerResult.rows[0]
      });
    } catch (error) {
      if (client) await client.query("ROLLBACK");

      console.error("Owner registration error:", error.message);

      if (error.code === "23505") {
        return res.status(409).json({
          success: false,
          message: "This email is already registered"
        });
      }

      res.status(500).json({
        success: false,
        message: "Owner registration failed"
      });
    } finally {
      if (client) client.release();
    }
  }
);

// GET one owner:
// Staff with permission can access any owner.
// Pet owners can only access their own profile.
router.get("/:id", authenticate, async (req, res) => {
  try {
    let query = `
      SELECT
        o.id, o.user_id, u.full_name, u.email, u.phone,
        o.address, o.city, o.emergency_contact, o.created_at
      FROM owners o
      LEFT JOIN users u ON u.id = o.user_id
      WHERE o.id = $1 AND o.is_active = TRUE
    `;

    const params = [req.params.id];

    if (req.user.role === "pet_owner") {
      query += " AND o.user_id = $2";
      params.push(req.user.id);
    } else if (!["admin", "receptionist"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view this owner"
      });
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Owner not found"
      });
    }

    res.json({
      success: true,
      owner: result.rows[0]
    });
  } catch (error) {
    console.error("Get owner error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch owner"
    });
  }
});

// PUT: Admin/receptionist can update owner details.
// Pet owners can update their own profile only.
router.put("/:id", authenticate, async (req, res) => {
  const {
    full_name,
    phone,
    address,
    city,
    emergency_contact
  } = req.body;

  let client;

  try {
    client = await pool.connect();
    await client.query("BEGIN");

    let ownerQuery = `
      SELECT user_id
      FROM owners
      WHERE id = $1 AND is_active = TRUE
    `;
    const params = [req.params.id];

    if (req.user.role === "pet_owner") {
      ownerQuery += " AND user_id = $2";
      params.push(req.user.id);
    } else if (!["admin", "receptionist"].includes(req.user.role)) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "You do not have permission to update owners"
      });
    }

    const ownerResult = await client.query(ownerQuery, params);

    if (ownerResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Owner not found"
      });
    }

    const userId = ownerResult.rows[0].user_id;

    if (userId && full_name !== undefined) {
      if (!full_name.trim()) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Full name cannot be empty"
        });
      }

      await client.query(
        "UPDATE users SET full_name = $1 WHERE id = $2",
        [full_name.trim(), userId]
      );
    }

    if (userId && phone !== undefined) {
      await client.query(
        "UPDATE users SET phone = $1 WHERE id = $2",
        [phone || null, userId]
      );
    }

    const result = await client.query(
      `UPDATE owners
       SET address = COALESCE($1, address),
           city = COALESCE($2, city),
           emergency_contact = COALESCE($3, emergency_contact)
       WHERE id = $4
       RETURNING *`,
      [
        address ?? null,
        city ?? null,
        emergency_contact ?? null,
        req.params.id
      ]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Owner updated successfully",
      owner: result.rows[0]
    });
  } catch (error) {
    if (client) await client.query("ROLLBACK");

    console.error("Update owner error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to update owner"
    });
  } finally {
    if (client) client.release();
  }
});

// DELETE: Only admin can deactivate an owner.
router.delete(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res) => {
    let client;

    try {
      client = await pool.connect();
      await client.query("BEGIN");

      const result = await client.query(
        `UPDATE owners
         SET is_active = FALSE
         WHERE id = $1 AND is_active = TRUE
         RETURNING user_id`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({
          success: false,
          message: "Active owner not found"
        });
      }

      const userId = result.rows[0].user_id;

      if (userId) {
        await client.query(
          "UPDATE users SET is_active = FALSE WHERE id = $1",
          [userId]
        );
      }

      await client.query("COMMIT");

      res.json({
        success: true,
        message: "Owner deactivated successfully"
      });
    } catch (error) {
      if (client) await client.query("ROLLBACK");

      console.error("Deactivate owner error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to deactivate owner"
      });
    } finally {
      if (client) client.release();
    }
  }
);

module.exports = router;
