
const express = require("express");
const router = express.Router();
const pool = require("../db");

// Database ke mutabiq allowed statuses
const validStatuses = [
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
  "no_show"
];

// Helper: Validate positive integer IDs
const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

// GET: All appointments
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        a.*,
        p.name AS pet_name,
        p.species,
        u.full_name AS veterinarian_name,
        r.full_name AS receptionist_name
      FROM appointments a
      JOIN pets p ON p.id = a.pet_id
      LEFT JOIN users u ON u.id = a.veterinarian_id
      LEFT JOIN users r ON r.id = a.receptionist_id
      ORDER BY a.appointment_date DESC, a.appointment_time DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      appointments: result.rows
    });

  } catch (error) {
    console.error("Get appointments error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch appointments"
    });
  }
});

// GET: Single appointment
router.get("/:id", async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment ID"
    });
  }

  try {
    const result = await pool.query(`
      SELECT
        a.*,
        p.name AS pet_name,
        p.species,
        u.full_name AS veterinarian_name,
        r.full_name AS receptionist_name
      FROM appointments a
      JOIN pets p ON p.id = a.pet_id
      LEFT JOIN users u ON u.id = a.veterinarian_id
      LEFT JOIN users r ON r.id = a.receptionist_id
      WHERE a.id = $1
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    res.json({
      success: true,
      appointment: result.rows[0]
    });

  } catch (error) {
    console.error("Get appointment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to fetch appointment"
    });
  }
});

// POST: Create appointment
router.post("/", async (req, res) => {
  const {
    pet_id,
    veterinarian_id,
    receptionist_id,
    appointment_date,
    appointment_time,
    reason
  } = req.body;

  if (
    !pet_id ||
    !veterinarian_id ||
    !appointment_date ||
    !appointment_time
  ) {
    return res.status(400).json({
      success: false,
      message: "Animal, veterinarian, date and time are required"
    });
  }

  if (
    !isValidId(pet_id) ||
    !isValidId(veterinarian_id) ||
    (receptionist_id && !isValidId(receptionist_id))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid animal or staff ID"
    });
  }

  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(appointment_date) ||
    !/^\d{2}:\d{2}(:\d{2})?$/.test(appointment_time)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment date or time format"
    });
  }

  try {
    // Check active animal and owner
    const petResult = await pool.query(
      `SELECT p.id
       FROM pets p
       JOIN owners o ON o.id = p.owner_id
       WHERE p.id = $1
         AND p.is_active = TRUE
         AND o.is_active = TRUE`,
      [pet_id]
    );

    if (petResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active animal or owner not found"
      });
    }

    // Check veterinarian
    const vetResult = await pool.query(
      `SELECT id FROM users
       WHERE id = $1
         AND role = 'veterinarian'
         AND is_active = TRUE`,
      [veterinarian_id]
    );

    if (vetResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active veterinarian not found"
      });
    }

    // Check receptionist if provided
    if (receptionist_id) {
      const receptionistResult = await pool.query(
        `SELECT id FROM users
         WHERE id = $1
           AND role = 'receptionist'
           AND is_active = TRUE`,
        [receptionist_id]
      );

      if (receptionistResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active receptionist not found"
        });
      }
    }

    // Check if veterinarian already has an appointment
    const conflictResult = await pool.query(
      `SELECT id FROM appointments
       WHERE veterinarian_id = $1
         AND appointment_date = $2
         AND appointment_time = $3
         AND status IN ('scheduled', 'confirmed')
       LIMIT 1`,
      [veterinarian_id, appointment_date, appointment_time]
    );

    if (conflictResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Veterinarian already has an appointment at this date and time"
      });
    }

    // Create appointment with scheduled status
    const result = await pool.query(
      `INSERT INTO appointments
       (
         pet_id,
         veterinarian_id,
         receptionist_id,
         appointment_date,
         appointment_time,
         reason,
         status
       )
       VALUES ($1, $2, $3, $4, $5, $6, 'scheduled')
       RETURNING *`,
      [
        pet_id,
        veterinarian_id,
        receptionist_id || null,
        appointment_date,
        appointment_time,
        reason || null
      ]
    );

    res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointment: result.rows[0]
    });

  } catch (error) {
    console.error("Create appointment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to book appointment"
    });
  }
});

// PUT: Update appointment
router.put("/:id", async (req, res) => {
  const { id } = req.params;

  const {
    pet_id,
    veterinarian_id,
    receptionist_id,
    appointment_date,
    appointment_time,
    reason,
    status
  } = req.body;

  if (!isValidId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment ID"
    });
  }

  if (status !== undefined && !validStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment status"
    });
  }

  if (
    pet_id !== undefined && !isValidId(pet_id) ||
    veterinarian_id !== undefined && !isValidId(veterinarian_id) ||
    receptionist_id !== undefined &&
      receptionist_id !== null &&
      !isValidId(receptionist_id)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid animal or staff ID"
    });
  }

  if (
    appointment_date !== undefined &&
    !/^\d{4}-\d{2}-\d{2}$/.test(appointment_date)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment date format"
    });
  }

  if (
    appointment_time !== undefined &&
    !/^\d{2}:\d{2}(:\d{2})?$/.test(appointment_time)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment time format"
    });
  }

  try {
    const existingResult = await pool.query(
      "SELECT * FROM appointments WHERE id = $1",
      [id]
    );

    if (existingResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const existing = existingResult.rows[0];

    const newPetId = pet_id ?? existing.pet_id;
    const newVetId = veterinarian_id ?? existing.veterinarian_id;
    const newReceptionistId =
      receptionist_id === undefined
        ? existing.receptionist_id
        : receptionist_id;

    const newDate = appointment_date ?? existing.appointment_date;
    const newTime = appointment_time ?? existing.appointment_time;

    // Validate pet
    if (pet_id !== undefined) {
      const petResult = await pool.query(
        `SELECT p.id
         FROM pets p
         JOIN owners o ON o.id = p.owner_id
         WHERE p.id = $1
           AND p.is_active = TRUE
           AND o.is_active = TRUE`,
        [newPetId]
      );

      if (petResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active animal or owner not found"
        });
      }
    }

    // Validate veterinarian
    if (veterinarian_id !== undefined) {
      const vetResult = await pool.query(
        `SELECT id FROM users
         WHERE id = $1
           AND role = 'veterinarian'
           AND is_active = TRUE`,
        [newVetId]
      );

      if (vetResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active veterinarian not found"
        });
      }
    }

    // Validate receptionist
    if (receptionist_id !== undefined && receptionist_id !== null) {
      const receptionistResult = await pool.query(
        `SELECT id FROM users
         WHERE id = $1
           AND role = 'receptionist'
           AND is_active = TRUE`,
        [newReceptionistId]
      );

      if (receptionistResult.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: "Active receptionist not found"
        });
      }
    }

    // Check schedule conflict if date, time or veterinarian changes
    if (
      appointment_date !== undefined ||
      appointment_time !== undefined ||
      veterinarian_id !== undefined
    ) {
      const conflictResult = await pool.query(
        `SELECT id FROM appointments
         WHERE veterinarian_id = $1
           AND appointment_date = $2
           AND appointment_time = $3
           AND id <> $4
           AND status IN ('scheduled', 'confirmed')
         LIMIT 1`,
        [newVetId, newDate, newTime, id]
      );

      if (conflictResult.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: "Veterinarian already has an appointment at this date and time"
        });
      }
    }

    const result = await pool.query(
      `UPDATE appointments SET
        pet_id = $1,
        veterinarian_id = $2,
        receptionist_id = $3,
        appointment_date = $4,
        appointment_time = $5,
        reason = $6,
        status = $7,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [
        newPetId,
        newVetId,
        newReceptionistId,
        newDate,
        newTime,
        reason === undefined ? existing.reason : reason,
        status ?? existing.status,
        id
      ]
    );

    res.json({
      success: true,
      message: "Appointment updated successfully",
      appointment: result.rows[0]
    });

  } catch (error) {
    console.error("Update appointment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update appointment"
    });
  }
});

// DELETE: Cancel appointment (preserve record)
router.delete("/:id", async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment ID"
    });
  }

  try {
    const result = await pool.query(
      `UPDATE appointments
       SET status = 'cancelled',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1
         AND status NOT IN ('cancelled', 'completed', 'no_show')
       RETURNING id`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found or cannot be cancelled"
      });
    }

    res.json({
      success: true,
      message: "Appointment cancelled successfully"
    });

  } catch (error) {
    console.error("Cancel appointment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to cancel appointment"
    });
  }
});

module.exports = router;
