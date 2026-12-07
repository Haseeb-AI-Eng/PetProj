
const express = require("express");
const router = express.Router();
const pool = require("../db");

// GET all active reminders
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        vr.*,
        v.vaccine_name,
        v.pet_id,
        p.name AS pet_name
      FROM vaccination_reminders vr
      JOIN vaccinations v ON vr.vaccination_id = v.id
      JOIN pets p ON v.pet_id = p.id
      WHERE vr.is_active = TRUE
      ORDER BY vr.reminder_date ASC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      reminders: result.rows
    });
  } catch (error) {
    console.error("Get reminders error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch reminders"
    });
  }
});

// GET reminder by ID
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        vr.*,
        v.vaccine_name,
        v.pet_id,
        p.name AS pet_name
      FROM vaccination_reminders vr
      JOIN vaccinations v ON vr.vaccination_id = v.id
      JOIN pets p ON v.pet_id = p.id
      WHERE vr.id = $1 AND vr.is_active = TRUE
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Reminder not found"
      });
    }

    res.json({
      success: true,
      reminder: result.rows[0]
    });
  } catch (error) {
    console.error("Get reminder error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch reminder"
    });
  }
});

// CREATE reminder
router.post("/", async (req, res) => {
  const { vaccination_id, reminder_date, status } = req.body;

  try {
    if (!vaccination_id || !reminder_date) {
      return res.status(400).json({
        success: false,
        message: "vaccination_id and reminder_date are required"
      });
    }

    const vaccination = await pool.query(
      `SELECT id FROM vaccinations
       WHERE id = $1 AND is_active = TRUE`,
      [vaccination_id]
    );

    if (vaccination.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Active vaccination not found"
      });
    }

    const result = await pool.query(`
      INSERT INTO vaccination_reminders
      (vaccination_id, reminder_date, status)
      VALUES ($1, $2, $3)
      RETURNING *
    `, [
      vaccination_id,
      reminder_date,
      status || "pending"
    ]);

    res.status(201).json({
      success: true,
      message: "Vaccination reminder created successfully",
      reminder: result.rows[0]
    });
  } catch (error) {
    console.error("Create reminder error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create reminder"
    });
  }
});

// UPDATE reminder
router.put("/:id", async (req, res) => {
  const { vaccination_id, reminder_date, status } = req.body;

  try {
    const existing = await pool.query(
      `SELECT id FROM vaccination_reminders
       WHERE id = $1 AND is_active = TRUE`,
      [req.params.id]
    );

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Reminder not found"
      });
    }

    if (!vaccination_id || !reminder_date) {
      return res.status(400).json({
        success: false,
        message: "vaccination_id and reminder_date are required"
      });
    }

    const vaccination = await pool.query(
      `SELECT id FROM vaccinations
       WHERE id = $1 AND is_active = TRUE`,
      [vaccination_id]
    );

    if (vaccination.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Active vaccination not found"
      });
    }

    const result = await pool.query(`
      UPDATE vaccination_reminders
      SET vaccination_id = $1,
          reminder_date = $2,
          status = $3
      WHERE id = $4 AND is_active = TRUE
      RETURNING *
    `, [
      vaccination_id,
      reminder_date,
      status || "pending",
      req.params.id
    ]);

    res.json({
      success: true,
      message: "Reminder updated successfully",
      reminder: result.rows[0]
    });
  } catch (error) {
    console.error("Update reminder error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update reminder"
    });
  }
});

// DELETE reminder (soft delete)
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      UPDATE vaccination_reminders
      SET is_active = FALSE
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Reminder not found"
      });
    }

    res.json({
      success: true,
      message: "Reminder deleted successfully"
    });
  } catch (error) {
    console.error("Delete reminder error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete reminder"
    });
  }
});

module.exports = router;
