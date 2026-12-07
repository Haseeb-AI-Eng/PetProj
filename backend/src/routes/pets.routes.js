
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
        message: "You do not have permission to view animals"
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
      message: "Failed to fetch animals"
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
        message: "You do not have permission to view this animal"
      });
    }

    const result = await pool.query(query, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Animal not found"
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
      message: "Failed to fetch animal"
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
    notes,
    species_details,
    animal_count = 1,
    health_history,
    registration_symptoms,
    registration_diagnosis,
    registration_treatment
  } = req.body;

  if (!owner_id || !name?.trim() || !species?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Owner ID, animal name and species are required"
    });
  }

  const parsedAnimalCount = Number(animal_count);
  if (
    !Number.isInteger(parsedAnimalCount) ||
    parsedAnimalCount < 1 ||
    parsedAnimalCount > 2147483647
  ) {
    return res.status(400).json({
      success: false,
      message: "Number of animals must be a positive whole number"
    });
  }

  if (species.trim() === "Other" && !species_details?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Describe the other animal or group"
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
        message: "You do not have permission to register animals"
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
         weight, color, microchip_number, notes, species_details,
         animal_count, health_history, registration_symptoms,
         registration_diagnosis, registration_treatment)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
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
        notes || null,
        species_details?.trim() || null,
        parsedAnimalCount,
        health_history?.trim() || null,
        registration_symptoms?.trim() || null,
        registration_diagnosis?.trim() || null,
        registration_treatment?.trim() || null
      ]
    );

    res.status(201).json({
      success: true,
      message: "Animal registered successfully",
      pet: result.rows[0]
    });
  } catch (error) {
    console.error("Register pet error:", error.message);

    if (
      error.code === "42703" &&
      /(species_details|animal_count|health_history|registration_(symptoms|diagnosis|treatment))/.test(
        error.message
      )
    ) {
      return res.status(503).json({
        success: false,
        message:
          "Animal registration database fields are missing. Run database/migrations/2026-12-07-animal-groups.sql and database/migrations/2026-12-07-registration-exam-fields.sql, then try again."
      });
    }

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Microchip number already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to register animal"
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
      notes,
      species_details,
      animal_count,
      health_history,
      registration_symptoms,
      registration_diagnosis,
      registration_treatment
    } = req.body;

    const parsedAnimalCount =
      animal_count === undefined ? null : Number(animal_count);
    if (
      parsedAnimalCount !== null &&
      (
        !Number.isInteger(parsedAnimalCount) ||
        parsedAnimalCount < 1 ||
        parsedAnimalCount > 2147483647
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Number of animals must be a positive whole number"
      });
    }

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
          notes = COALESCE($9, notes),
          species_details = COALESCE($10, species_details),
          animal_count = COALESCE($11, animal_count),
          health_history = COALESCE($12, health_history),
          registration_symptoms = COALESCE($13, registration_symptoms),
          registration_diagnosis = COALESCE($14, registration_diagnosis),
          registration_treatment = COALESCE($15, registration_treatment)
         WHERE id = $16 AND is_active = TRUE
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
          species_details ?? null,
          parsedAnimalCount,
          health_history ?? null,
          registration_symptoms ?? null,
          registration_diagnosis ?? null,
          registration_treatment ?? null,
          req.params.id
        ]
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active animal not found"
        });
      }

      res.json({
        success: true,
        message: "Animal updated successfully",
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
        message: "Failed to update animal"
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
          message: "Active animal not found"
        });
      }

      res.json({
        success: true,
        message: "Animal deactivated successfully"
      });
    } catch (error) {
      console.error("Deactivate pet error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to deactivate animal"
      });
    }
  }
);

module.exports = router;
