
const express = require("express");
const router = express.Router();
const pool = require("../db");

const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

const validItems = (items) =>
  Array.isArray(items) &&
  items.length > 0 &&
  items.every(item =>
    item &&
    typeof item.medicine_name === "string" &&
    item.medicine_name.trim().length > 0
  );

// GET: All active prescriptions
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        pr.*,
        mr.pet_id,
        p.name AS pet_name,
        u.full_name AS veterinarian_name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', pi.id,
              'medicine_name', pi.medicine_name,
              'dosage', pi.dosage,
              'frequency', pi.frequency,
              'duration', pi.duration,
              'instructions', pi.instructions
            )
          ) FILTER (WHERE pi.id IS NOT NULL),
          '[]'
        ) AS medicines
      FROM prescriptions pr
      JOIN medical_records mr ON pr.medical_record_id = mr.id
      JOIN pets p ON mr.pet_id = p.id
      JOIN users u ON pr.veterinarian_id = u.id
      LEFT JOIN prescription_items pi
        ON pr.id = pi.prescription_id AND pi.is_active = TRUE
      WHERE pr.is_active = TRUE
      GROUP BY pr.id, mr.pet_id, p.name, u.full_name
      ORDER BY pr.created_at DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      prescriptions: result.rows
    });
  } catch (error) {
    console.error("Get prescriptions error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch prescriptions"
    });
  }
});

// GET: Prescription by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid prescription ID"
      });
    }

    const result = await pool.query(`
      SELECT
        pr.*,
        mr.pet_id,
        p.name AS pet_name,
        u.full_name AS veterinarian_name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', pi.id,
              'medicine_name', pi.medicine_name,
              'dosage', pi.dosage,
              'frequency', pi.frequency,
              'duration', pi.duration,
              'instructions', pi.instructions
            )
          ) FILTER (WHERE pi.id IS NOT NULL),
          '[]'
        ) AS medicines
      FROM prescriptions pr
      JOIN medical_records mr ON pr.medical_record_id = mr.id
      JOIN pets p ON mr.pet_id = p.id
      JOIN users u ON pr.veterinarian_id = u.id
      LEFT JOIN prescription_items pi
        ON pr.id = pi.prescription_id AND pi.is_active = TRUE
      WHERE pr.id = $1 AND pr.is_active = TRUE
      GROUP BY pr.id, mr.pet_id, p.name, u.full_name
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Prescription not found"
      });
    }

    res.json({
      success: true,
      prescription: result.rows[0]
    });
  } catch (error) {
    console.error("Get prescription error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch prescription"
    });
  }
});

// POST: Create prescription with multiple medicines
router.post("/", async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      medical_record_id,
      veterinarian_id,
      prescribed_date,
      instructions,
      medicines
    } = req.body;

    if (!medical_record_id || !veterinarian_id) {
      return res.status(400).json({
        success: false,
        message: "medical_record_id and veterinarian_id are required"
      });
    }

    if (!isValidId(medical_record_id) ||
        !isValidId(veterinarian_id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid medical_record_id or veterinarian_id"
      });
    }

    if (!validItems(medicines)) {
      return res.status(400).json({
        success: false,
        message: "At least one medicine with medicine_name is required"
      });
    }

    await client.query("BEGIN");

    const recordCheck = await client.query(`
      SELECT id
      FROM medical_records
      WHERE id = $1 AND is_active = TRUE
    `, [medical_record_id]);

    if (recordCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Active medical record not found"
      });
    }

    const vetCheck = await client.query(`
      SELECT id
      FROM users
      WHERE id = $1
        AND role = 'veterinarian'
        AND is_active = TRUE
    `, [veterinarian_id]);

    if (vetCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Active veterinarian not found"
      });
    }

    const prescriptionResult = await client.query(`
      INSERT INTO prescriptions (
        medical_record_id,
        veterinarian_id,
        prescribed_date,
        instructions
      )
      VALUES ($1, $2, COALESCE($3::date, CURRENT_DATE), $4)
      RETURNING *
    `, [
      medical_record_id,
      veterinarian_id,
      prescribed_date ?? null,
      instructions ?? null
    ]);

    const prescription = prescriptionResult.rows[0];
    const savedMedicines = [];

    for (const medicine of medicines) {
      const itemResult = await client.query(`
        INSERT INTO prescription_items (
          prescription_id,
          medicine_name,
          dosage,
          frequency,
          duration,
          instructions
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `, [
        prescription.id,
        medicine.medicine_name.trim(),
        medicine.dosage ?? null,
        medicine.frequency ?? null,
        medicine.duration ?? null,
        medicine.instructions ?? null
      ]);

      savedMedicines.push(itemResult.rows[0]);
    }

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Prescription created successfully",
      prescription,
      medicines: savedMedicines
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create prescription error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create prescription"
    });
  } finally {
    client.release();
  }
});

// PUT: Update prescription and replace its medicines
router.put("/:id", async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid prescription ID"
      });
    }

    const {
      medical_record_id,
      veterinarian_id,
      prescribed_date,
      instructions,
      medicines
    } = req.body;

    if (medicines !== undefined && !validItems(medicines)) {
      return res.status(400).json({
        success: false,
        message: "Medicines must contain at least one valid medicine"
      });
    }

    await client.query("BEGIN");

    const existing = await client.query(`
      SELECT *
      FROM prescriptions
      WHERE id = $1 AND is_active = TRUE
    `, [id]);

    if (existing.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Active prescription not found"
      });
    }

    const old = existing.rows[0];
    const newRecordId = medical_record_id ?? old.medical_record_id;
    const newVetId = veterinarian_id ?? old.veterinarian_id;

    if (!isValidId(newRecordId) || !isValidId(newVetId)) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Invalid medical record or veterinarian ID"
      });
    }

    const recordCheck = await client.query(`
      SELECT id
      FROM medical_records
      WHERE id = $1 AND is_active = TRUE
    `, [newRecordId]);

    const vetCheck = await client.query(`
      SELECT id
      FROM users
      WHERE id = $1 AND role = 'veterinarian' AND is_active = TRUE
    `, [newVetId]);

    if (recordCheck.rows.length === 0 || vetCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Active medical record or veterinarian not found"
      });
    }

    const updated = await client.query(`
      UPDATE prescriptions
      SET
        medical_record_id = $1,
        veterinarian_id = $2,
        prescribed_date = $3,
        instructions = $4
      WHERE id = $5
      RETURNING *
    `, [
      newRecordId,
      newVetId,
      prescribed_date === undefined ? old.prescribed_date : prescribed_date,
      instructions === undefined ? old.instructions : instructions,
      id
    ]);

    let savedMedicines;

    if (medicines !== undefined) {
      await client.query(`
        UPDATE prescription_items
        SET is_active = FALSE
        WHERE prescription_id = $1 AND is_active = TRUE
      `, [id]);

      savedMedicines = [];

      for (const medicine of medicines) {
        const item = await client.query(`
          INSERT INTO prescription_items (
            prescription_id,
            medicine_name,
            dosage,
            frequency,
            duration,
            instructions
          )
          VALUES ($1, $2, $3, $4, $5, $6)
          RETURNING *
        `, [
          id,
          medicine.medicine_name.trim(),
          medicine.dosage ?? null,
          medicine.frequency ?? null,
          medicine.duration ?? null,
          medicine.instructions ?? null
        ]);

        savedMedicines.push(item.rows[0]);
      }
    } else {
      const items = await client.query(`
        SELECT *
        FROM prescription_items
        WHERE prescription_id = $1 AND is_active = TRUE
        ORDER BY id
      `, [id]);

      savedMedicines = items.rows;
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Prescription updated successfully",
      prescription: updated.rows[0],
      medicines: savedMedicines
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update prescription error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update prescription"
    });
  } finally {
    client.release();
  }
});

// DELETE: Soft delete prescription and its medicines
router.delete("/:id", async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid prescription ID"
      });
    }

    await client.query("BEGIN");

    const result = await client.query(`
      UPDATE prescriptions
      SET is_active = FALSE
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [id]);

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Active prescription not found"
      });
    }

    await client.query(`
      UPDATE prescription_items
      SET is_active = FALSE
      WHERE prescription_id = $1 AND is_active = TRUE
    `, [id]);

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Prescription archived successfully"
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Delete prescription error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to archive prescription"
    });
  } finally {
    client.release();
  }
});

module.exports = router;
