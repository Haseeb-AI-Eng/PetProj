
const express = require("express");
const router = express.Router();
const pool = require("../db");

// GET all active vaccinations
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        v.*,
        p.name AS pet_name,
        u.full_name AS veterinarian_name
      FROM vaccinations v
      JOIN pets p ON v.pet_id = p.id
      LEFT JOIN users u ON v.veterinarian_id = u.id
      WHERE v.is_active = TRUE
      ORDER BY v.vaccination_date DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      vaccinations: result.rows
    });
  } catch (error) {
    console.error("Get vaccinations error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch vaccinations"
    });
  }
});

// GET vaccination by ID
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        v.*,
        p.name AS pet_name,
        u.full_name AS veterinarian_name
      FROM vaccinations v
      JOIN pets p ON v.pet_id = p.id
      LEFT JOIN users u ON v.veterinarian_id = u.id
      WHERE v.id = $1 AND v.is_active = TRUE
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vaccination not found"
      });
    }

    res.json({
      success: true,
      vaccination: result.rows[0]
    });
  } catch (error) {
    console.error("Get vaccination error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch vaccination"
    });
  }
});

// CREATE vaccination
router.post("/", async (req, res) => {
  const {
    pet_id,
    veterinarian_id,
    vaccine_name,
    vaccination_date,
    next_due_date,
    notes
  } = req.body;

  try {
    if (!pet_id || !vaccine_name || !vaccination_date) {
      return res.status(400).json({
        success: false,
        message: "pet_id, vaccine_name and vaccination_date are required"
      });
    }

    const pet = await pool.query(
      "SELECT id FROM pets WHERE id = $1 AND is_active = TRUE",
      [pet_id]
    );

    if (pet.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Active animal not found"
      });
    }

    if (veterinarian_id) {
      const vet = await pool.query(
        `SELECT id FROM users
         WHERE id = $1 AND role = 'veterinarian' AND is_active = TRUE`,
        [veterinarian_id]
      );

      if (vet.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Active veterinarian not found"
        });
      }
    }

    const result = await pool.query(`
      INSERT INTO vaccinations
      (pet_id, veterinarian_id, vaccine_name,
       vaccination_date, next_due_date, notes)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `, [
      pet_id,
      veterinarian_id || null,
      vaccine_name,
      vaccination_date,
      next_due_date || null,
      notes || null
    ]);

    res.status(201).json({
      success: true,
      message: "Vaccination created successfully",
      vaccination: result.rows[0]
    });
  } catch (error) {
    console.error("Create vaccination error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create vaccination"
    });
  }
});

// UPDATE vaccination
router.put("/:id", async (req, res) => {
  const {
    pet_id,
    veterinarian_id,
    vaccine_name,
    vaccination_date,
    next_due_date,
    notes
  } = req.body;

  try {
    const existing = await pool.query(
      "SELECT id FROM vaccinations WHERE id = $1 AND is_active = TRUE",
      [req.params.id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vaccination not found"
      });
    }

    if (!pet_id || !vaccine_name || !vaccination_date) {
      return res.status(400).json({
        success: false,
        message: "pet_id, vaccine_name and vaccination_date are required"
      });
    }

    const pet = await pool.query(
      "SELECT id FROM pets WHERE id = $1 AND is_active = TRUE",
      [pet_id]
    );

    if (pet.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Active animal not found"
      });
    }

    if (veterinarian_id) {
      const vet = await pool.query(
        `SELECT id FROM users
         WHERE id = $1 AND role = 'veterinarian' AND is_active = TRUE`,
        [veterinarian_id]
      );

      if (vet.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Active veterinarian not found"
        });
      }
    }

    const result = await pool.query(`
      UPDATE vaccinations
      SET pet_id = $1,
          veterinarian_id = $2,
          vaccine_name = $3,
          vaccination_date = $4,
          next_due_date = $5,
          notes = $6
      WHERE id = $7 AND is_active = TRUE
      RETURNING *
    `, [
      pet_id,
      veterinarian_id || null,
      vaccine_name,
      vaccination_date,
      next_due_date || null,
      notes || null,
      req.params.id
    ]);

    res.json({
      success: true,
      message: "Vaccination updated successfully",
      vaccination: result.rows[0]
    });
  } catch (error) {
    console.error("Update vaccination error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update vaccination"
    });
  }
});

// DELETE vaccination (soft delete)
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      UPDATE vaccinations
      SET is_active = FALSE
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Vaccination not found"
      });
    }

    res.json({
      success: true,
      message: "Vaccination deleted successfully"
    });
  } catch (error) {
    console.error("Delete vaccination error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete vaccination"
    });
  }
});

module.exports = router;
