
const express = require("express");
const router = express.Router();
const pool = require("../db");

const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

// GET: All active medical records
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        mr.*,
        p.name AS pet_name,
        p.species,
        u.full_name AS veterinarian_name
      FROM medical_records mr
      JOIN pets p ON mr.pet_id = p.id
      JOIN users u ON mr.veterinarian_id = u.id
      WHERE mr.is_active = TRUE
      ORDER BY mr.created_at DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      medical_records: result.rows
    });
  } catch (error) {
    console.error("Get medical records error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch medical records"
    });
  }
});

// GET: Medical record by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medical record ID"
      });
    }

    const result = await pool.query(`
      SELECT
        mr.*,
        p.name AS pet_name,
        p.species,
        u.full_name AS veterinarian_name
      FROM medical_records mr
      JOIN pets p ON mr.pet_id = p.id
      JOIN users u ON mr.veterinarian_id = u.id
      WHERE mr.id = $1
        AND mr.is_active = TRUE
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found"
      });
    }

    res.json({
      success: true,
      medical_record: result.rows[0]
    });
  } catch (error) {
    console.error("Get medical record error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch medical record"
    });
  }
});

// POST: Create medical record
router.post("/", async (req, res) => {
  try {
    const {
      pet_id,
      appointment_id,
      veterinarian_id,
      symptoms,
      diagnosis,
      treatment,
      weight,
      notes
    } = req.body;

    if (!pet_id || !veterinarian_id) {
      return res.status(400).json({
        success: false,
        message: "pet_id and veterinarian_id are required"
      });
    }

    if (!isValidId(pet_id) || !isValidId(veterinarian_id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid pet_id or veterinarian_id"
      });
    }

    if (
      appointment_id !== undefined &&
      appointment_id !== null &&
      !isValidId(appointment_id)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment_id"
      });
    }

    if (
      weight !== undefined &&
      weight !== null &&
      (!Number.isFinite(Number(weight)) || Number(weight) <= 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Weight must be a positive number"
      });
    }

    // Check active pet and owner
    const petCheck = await pool.query(`
      SELECT p.id
      FROM pets p
      JOIN owners o ON p.owner_id = o.id
      WHERE p.id = $1
        AND p.is_active = TRUE
        AND o.is_active = TRUE
    `, [pet_id]);

    if (petCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active animal or owner not found"
      });
    }

    // Check active veterinarian
    const vetCheck = await pool.query(`
      SELECT id
      FROM users
      WHERE id = $1
        AND role = 'veterinarian'
        AND is_active = TRUE
    `, [veterinarian_id]);

    if (vetCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active veterinarian not found"
      });
    }

    // Verify that the animal belongs to the appointment.
    // Supports both legacy single-animal and new multi-animal appointments.
    if (appointment_id !== undefined && appointment_id !== null) {
      const appointmentCheck = await pool.query(`
        SELECT a.id
        FROM appointments a
        WHERE a.id = $1
          AND a.veterinarian_id = $3
          AND (
            a.pet_id = $2
            OR EXISTS (
              SELECT 1
              FROM appointment_pets ap
              WHERE ap.appointment_id = a.id
                AND ap.pet_id = $2
            )
          )
      `, [appointment_id, pet_id, veterinarian_id]);

      if (appointmentCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Appointment does not match the animal and veterinarian"
        });
      }
    }

    const result = await pool.query(`
      INSERT INTO medical_records (
        pet_id,
        appointment_id,
        veterinarian_id,
        symptoms,
        diagnosis,
        treatment,
        weight,
        notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *
    `, [
      pet_id,
      appointment_id ?? null,
      veterinarian_id,
      symptoms ?? null,
      diagnosis ?? null,
      treatment ?? null,
      weight ?? null,
      notes ?? null
    ]);

    res.status(201).json({
      success: true,
      message: "Medical record created successfully",
      medical_record: result.rows[0]
    });

  } catch (error) {
    console.error("Create medical record error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create medical record"
    });
  }
});

// PUT: Update medical record
router.put("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medical record ID"
      });
    }

    const existing = await pool.query(`
      SELECT *
      FROM medical_records
      WHERE id = $1
        AND is_active = TRUE
    `, [id]);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Medical record not found"
      });
    }

    const old = existing.rows[0];

    const {
      pet_id,
      appointment_id,
      veterinarian_id,
      symptoms,
      diagnosis,
      treatment,
      weight,
      notes
    } = req.body;

    const newPetId = pet_id ?? old.pet_id;
    const newVetId = veterinarian_id ?? old.veterinarian_id;

    const newAppointmentId =
      appointment_id === undefined
        ? old.appointment_id
        : appointment_id;

    if (!isValidId(newPetId) || !isValidId(newVetId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid pet_id or veterinarian_id"
      });
    }

    if (
      newAppointmentId !== null &&
      !isValidId(newAppointmentId)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid appointment_id"
      });
    }

    const newWeight =
      weight === undefined ? old.weight : weight;

    if (
      newWeight !== null &&
      (!Number.isFinite(Number(newWeight)) || Number(newWeight) <= 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "Weight must be a positive number"
      });
    }

    // Check active pet and owner
    const petCheck = await pool.query(`
      SELECT p.id
      FROM pets p
      JOIN owners o ON p.owner_id = o.id
      WHERE p.id = $1
        AND p.is_active = TRUE
        AND o.is_active = TRUE
    `, [newPetId]);

    if (petCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active animal or owner not found"
      });
    }

    // Check active veterinarian
    const vetCheck = await pool.query(`
      SELECT id
      FROM users
      WHERE id = $1
        AND role = 'veterinarian'
        AND is_active = TRUE
    `, [newVetId]);

    if (vetCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active veterinarian not found"
      });
    }

    // Verify that the animal belongs to the appointment.
    // Supports both legacy single-animal and new multi-animal appointments.
    if (newAppointmentId !== null) {
      const appointmentCheck = await pool.query(`
        SELECT a.id
        FROM appointments a
        WHERE a.id = $1
          AND a.veterinarian_id = $3
          AND (
            a.pet_id = $2
            OR EXISTS (
              SELECT 1
              FROM appointment_pets ap
              WHERE ap.appointment_id = a.id
                AND ap.pet_id = $2
            )
          )
      `, [newAppointmentId, newPetId, newVetId]);

      if (appointmentCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Appointment does not match the animal and veterinarian"
        });
      }
    }

    const result = await pool.query(`
      UPDATE medical_records
      SET
        pet_id = $1,
        appointment_id = $2,
        veterinarian_id = $3,
        symptoms = $4,
        diagnosis = $5,
        treatment = $6,
        weight = $7,
        notes = $8
      WHERE id = $9
        AND is_active = TRUE
      RETURNING *
    `, [
      newPetId,
      newAppointmentId,
      newVetId,
      symptoms === undefined ? old.symptoms : symptoms,
      diagnosis === undefined ? old.diagnosis : diagnosis,
      treatment === undefined ? old.treatment : treatment,
      newWeight,
      notes === undefined ? old.notes : notes,
      id
    ]);

    res.json({
      success: true,
      message: "Medical record updated successfully",
      medical_record: result.rows[0]
    });

  } catch (error) {
    console.error("Update medical record error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update medical record"
    });
  }
});

// DELETE: Soft delete medical record
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medical record ID"
      });
    }

    const result = await pool.query(`
      UPDATE medical_records
      SET is_active = FALSE
      WHERE id = $1
        AND is_active = TRUE
      RETURNING id
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Active medical record not found"
      });
    }

    res.json({
      success: true,
      message: "Medical record archived successfully"
    });

  } catch (error) {
    console.error("Delete medical record error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to archive medical record"
    });
  }
});

module.exports = router;
