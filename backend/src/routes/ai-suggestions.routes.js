
const express = require("express");
const router = express.Router();
const pool = require("../db");

// GET: All active AI suggestions
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        a.*,
        m.pet_id,
        m.veterinarian_id,
        u.full_name AS veterinarian_name
      FROM ai_suggestions a
      JOIN medical_records m ON a.medical_record_id = m.id
      LEFT JOIN users u ON m.veterinarian_id = u.id
      WHERE a.is_active = TRUE
      ORDER BY a.id DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Get AI suggestions error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// GET: AI suggestion by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      SELECT
        a.*,
        m.pet_id,
        m.veterinarian_id,
        u.full_name AS veterinarian_name
      FROM ai_suggestions a
      JOIN medical_records m ON a.medical_record_id = m.id
      LEFT JOIN users u ON m.veterinarian_id = u.id
      WHERE a.id = $1 AND a.is_active = TRUE
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "AI suggestion not found"
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Get AI suggestion error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// POST: Create AI suggestion
router.post("/", async (req, res) => {
  try {
    const {
      medical_record_id,
      suggested_conditions,
      suggested_treatments,
      suggested_medicines,
      ai_model,
      veterinarian_decision,
      veterinarian_notes
    } = req.body;

    if (!medical_record_id) {
      return res.status(400).json({
        message: "medical_record_id is required"
      });
    }

    // Check medical record
    const medicalRecord = await pool.query(
      `SELECT id FROM medical_records
       WHERE id = $1 AND is_active = TRUE`,
      [medical_record_id]
    );

    if (medicalRecord.rows.length === 0) {
      return res.status(404).json({
        message: "Active medical record not found"
      });
    }

    const result = await pool.query(`
      INSERT INTO ai_suggestions (
        medical_record_id,
        suggested_conditions,
        suggested_treatments,
        suggested_medicines,
        ai_model,
        veterinarian_decision,
        veterinarian_notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `, [
      medical_record_id,
      suggested_conditions || null,
      suggested_treatments || null,
      suggested_medicines || null,
      ai_model || null,
      veterinarian_decision || null,
      veterinarian_notes || null
    ]);

    res.status(201).json({
      message: "AI suggestion created successfully",
      suggestion: result.rows[0]
    });

  } catch (error) {
    console.error("Create AI suggestion error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// PUT: Update AI suggestion
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const {
      suggested_conditions,
      suggested_treatments,
      suggested_medicines,
      ai_model,
      veterinarian_decision,
      veterinarian_notes
    } = req.body;

    const result = await pool.query(`
      UPDATE ai_suggestions
      SET
        suggested_conditions = COALESCE($1, suggested_conditions),
        suggested_treatments = COALESCE($2, suggested_treatments),
        suggested_medicines = COALESCE($3, suggested_medicines),
        ai_model = COALESCE($4, ai_model),
        veterinarian_decision = COALESCE($5, veterinarian_decision),
        veterinarian_notes = COALESCE($6, veterinarian_notes)
      WHERE id = $7 AND is_active = TRUE
      RETURNING *
    `, [
      suggested_conditions ?? null,
      suggested_treatments ?? null,
      suggested_medicines ?? null,
      ai_model ?? null,
      veterinarian_decision ?? null,
      veterinarian_notes ?? null,
      id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "AI suggestion not found"
      });
    }

    res.json({
      message: "AI suggestion updated successfully",
      suggestion: result.rows[0]
    });

  } catch (error) {
    console.error("Update AI suggestion error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

// DELETE: Soft delete AI suggestion
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(`
      UPDATE ai_suggestions
      SET is_active = FALSE
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "AI suggestion not found"
      });
    }

    res.json({
      message: "AI suggestion archived successfully"
    });

  } catch (error) {
    console.error("Delete AI suggestion error:", error);
    res.status(500).json({ message: "Server error" });
  }
});

module.exports = router;
