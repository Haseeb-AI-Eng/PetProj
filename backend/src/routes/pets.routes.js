
const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate, authorize } = require("../middleware/auth.middleware");

// GET all active pets.
// Pet owners receive only their own pets.
router.get("/", authenticate, async (req, res) => {
  try {
    let query = `
      SELECT
        p.*,
        o.id AS owner_id,
        u.full_name AS owner_name,
        u.phone AS owner_phone
      FROM pets p
      JOIN owners o ON o.id = p.owner_id
      LEFT JOIN users u ON u.id = o.user_id
      WHERE p.is_active = TRUE
        AND o.is_active = TRUE
    `;

    const params = [];

    if (req.user.role === "pet_owner") {
      query += " AND o.user_id = $1";
      params.push(req.user.id);
    } else if (!["admin", "receptionist", "veterinarian"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view pets"
      });
    }

    query += " ORDER BY p.id DESC";

    const result = await pool.query(query, params);

    res.json({
      success: true,
      count: result.rows.length,
      pets: result.rows
    });
  } catch (error) {
    console.error("Get pets error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pets"
    });
  }
});

// GET single pet.
// Pet owners can only access their own pets.
router.get("/:id", authenticate, async (req, res) => {
  try {
    let query = `
      SELECT
        p.*,
        o.id AS owner_id,
        u.full_name AS owner_name,
        u.phone AS owner_phone
      FROM pets p
      JOIN owners o ON o.id = p.owner_id
      LEFT JOIN users u ON u.id = o.user_id
      WHERE p.id = $1
        AND p.is_active = TRUE
        AND o.is_active = TRUE
    `;

    const params = [req.params.id];

    if (req.user.role === "pet_owner") {
      query += " AND o.user_id = $2";
      params.push(req.user.id);
    } else if (!["admin", "receptionist", "veterinarian"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to view this pet"
      });
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Pet not found"
      });
    }

    res.json({
      success: true,
      pet: result.rows[0]
    });
  } catch (error) {
    console.error("Get pet error:", error.message);
    res.status(500).json({
      success: false,
      message: "Failed to fetch pet"
    });
  }
});

// POST register pet.
// Staff can register pets for any active owner.
// Pet owners can register pets only under their own account.
router.post("/", authenticate, async (req, res) => {
  const {
    owner_id,
    name,
    species,
    breed,
    gender,
    date_of_birth,
    weight,
    color,
    microchip_number,
    notes
  } = req.body;

  if (!owner_id || !name?.trim() || !species?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Owner ID, pet name and species are required"
    });
  }

  try {
    let ownerQuery = `
      SELECT id
      FROM owners
      WHERE id = $1 AND is_active = TRUE
    `;

    const params = [owner_id];

    if (req.user.role === "pet_owner") {
      ownerQuery += " AND user_id = $2";
      params.push(req.user.id);
    } else if (!["admin", "receptionist"].includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "You do not have permission to register pets"
      });
    }

    const owner = await pool.query(ownerQuery, params);

    if (owner.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active owner not found or access denied"
      });
    }

    const result = await pool.query(
      `INSERT INTO pets
        (owner_id, name, species, breed, gender, date_of_birth,
         weight, color, microchip_number, notes)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        owner_id,
        name.trim(),
        species.trim(),
        breed || null,
        gender || null,
        date_of_birth || null,
        weight || null,
        color || null,
        microchip_number || null,
        notes || null
      ]
    );

    res.status(201).json({
      success: true,
      message: "Pet registered successfully",
      pet: result.rows[0]
    });
  } catch (error) {
    console.error("Register pet error:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Microchip number already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to register pet"
    });
  }
});

// PUT update pet.
// Admin/receptionist can update any pet.
// Doctor can update pet details only.
router.put(
  "/:id",
  authenticate,
  authorize("admin", "receptionist", "veterinarian"),
  async (req, res) => {
    const {
      name,
      species,
      breed,
      gender,
      date_of_birth,
      weight,
      color,
      microchip_number,
      notes
    } = req.body;

    try {
      const result = await pool.query(
        `UPDATE pets SET
          name = COALESCE($1, name),
          species = COALESCE($2, species),
          breed = COALESCE($3, breed),
          gender = COALESCE($4, gender),
          date_of_birth = COALESCE($5, date_of_birth),
          weight = COALESCE($6, weight),
          color = COALESCE($7, color),
          microchip_number = COALESCE($8, microchip_number),
          notes = COALESCE($9, notes)
         WHERE id = $10 AND is_active = TRUE
         RETURNING *`,
        [
          name ?? null,
          species ?? null,
          breed ?? null,
          gender ?? null,
          date_of_birth ?? null,
          weight ?? null,
          color ?? null,
          microchip_number ?? null,
          notes ?? null,
          req.params.id
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active pet not found"
        });
      }

      res.json({
        success: true,
        message: "Pet updated successfully",
        pet: result.rows[0]
      });
    } catch (error) {
      console.error("Update pet error:", error.message);

      if (error.code === "23505") {
        return res.status(409).json({
          success: false,
          message: "Microchip number already exists"
        });
      }

      res.status(500).json({
        success: false,
        message: "Failed to update pet"
      });
    }
  }
);

// DELETE: Only admin can deactivate a pet.
router.delete(
  "/:id",
  authenticate,
  authorize("admin"),
  async (req, res) => {
    try {
      const result = await pool.query(
        `UPDATE pets
         SET is_active = FALSE
         WHERE id = $1 AND is_active = TRUE
         RETURNING id`,
        [req.params.id]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active pet not found"
        });
      }

      res.json({
        success: true,
        message: "Pet deactivated successfully"
      });
    } catch (error) {
      console.error("Deactivate pet error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to deactivate pet"
      });
    }
  }
);

module.exports = router;
