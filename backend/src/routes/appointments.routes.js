
const express = require("express");
const router = express.Router();
const pool = require("../db");

const validStatuses = [
  "scheduled",
  "confirmed",
  "completed",
  "cancelled",
  "no_show"
];

const validVisitTypes = ["clinic", "farm", "home"];

const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

const getPetIds = (body) => {
  if (Array.isArray(body.pet_ids)) {
    return body.pet_ids.map(Number);
  }

  if (body.pet_id !== undefined && body.pet_id !== null) {
    return [Number(body.pet_id)];
  }

  return null;
};

const validatePetIds = (ids) =>
  Array.isArray(ids) &&
  ids.length > 0 &&
  ids.every(isValidId) &&
  new Set(ids).size === ids.length;

const appointmentSelect = `
  SELECT
    a.*,
    p.name AS pet_name,
    p.species,
    u.full_name AS veterinarian_name,
    r.full_name AS receptionist_name,
    COALESCE(
      (
        SELECT json_agg(
          json_build_object(
            'id', ap.id,
            'name', ap.name,
            'species', ap.species,
            'animal_count', ap.animal_count
          )
          ORDER BY ap.id
        )
        FROM appointment_pets link
        JOIN pets ap ON ap.id = link.pet_id
        WHERE link.appointment_id = a.id
      ),
      json_build_array(
        json_build_object(
          'id', p.id,
          'name', p.name,
          'species', p.species,
          'animal_count', p.animal_count
        )
      )
    ) AS pets
  FROM appointments a
  JOIN pets p ON p.id = a.pet_id
  LEFT JOIN users u ON u.id = a.veterinarian_id
  LEFT JOIN users r ON r.id = a.receptionist_id
`;

// Validate that all selected animals and their owners are active.
async function checkPets(client, petIds) {
  const result = await client.query(
    `SELECT p.id
     FROM pets p
     JOIN owners o ON o.id = p.owner_id
     WHERE p.id = ANY($1::bigint[])
       AND p.is_active = TRUE
       AND o.is_active = TRUE`,
    [petIds]
  );

  return result.rows.length === petIds.length;
}

async function checkVeterinarian(client, id) {
  const result = await client.query(
    `SELECT id FROM users
     WHERE id = $1
       AND role = 'veterinarian'
       AND is_active = TRUE`,
    [id]
  );

  return result.rows.length > 0;
}

async function checkReceptionist(client, id) {
  const result = await client.query(
    `SELECT id FROM users
     WHERE id = $1
       AND role = 'receptionist'
       AND is_active = TRUE`,
    [id]
  );

  return result.rows.length > 0;
}

// Check overlapping appointments, including visit duration.
async function hasScheduleConflict(
  client,
  veterinarianId,
  date,
  time,
  duration,
  excludeId = null
) {
  const result = await client.query(
    `SELECT id
     FROM appointments
     WHERE veterinarian_id = $1
       AND appointment_date = $2::date
       AND status IN ('scheduled', 'confirmed')
       AND ($5::bigint IS NULL OR id <> $5)
       AND (
         appointment_date + appointment_time
       ) < (
         $2::date + $3::time + ($4 * INTERVAL '1 minute')
       )
       AND (
         appointment_date + appointment_time
         + (estimated_duration_minutes * INTERVAL '1 minute')
       ) > (
         $2::date + $3::time
       )
     LIMIT 1`,
    [
      veterinarianId,
      date,
      time,
      duration,
      excludeId
    ]
  );

  return result.rows.length > 0;
}

// GET: All appointments
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      ${appointmentSelect}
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
    const result = await pool.query(
      `${appointmentSelect} WHERE a.id = $1`,
      [id]
    );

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
    veterinarian_id,
    receptionist_id,
    appointment_date,
    appointment_time,
    reason
  } = req.body;

  const petIds = getPetIds(req.body);
  const visitType = req.body.visit_type || "clinic";
  const visitAddress = req.body.visit_address || null;
  const visitCity = req.body.visit_city || null;
  const contactPerson = req.body.contact_person || null;
  const contactPhone = req.body.contact_phone || null;
  const duration = Number(
    req.body.estimated_duration_minutes || 30
  );

  if (
    !validatePetIds(petIds) ||
    !veterinarian_id ||
    !appointment_date ||
    !appointment_time
  ) {
    return res.status(400).json({
      success: false,
      message: "Animal(s), veterinarian, date and time are required"
    });
  }

  if (
    !isValidId(veterinarian_id) ||
    (receptionist_id && !isValidId(receptionist_id))
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid staff ID"
    });
  }

  if (
    !validVisitTypes.includes(visitType) ||
    !Number.isInteger(duration) ||
    duration < 15 ||
    duration > 1440
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid visit type or appointment duration"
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

  if (visitType !== "clinic" && !visitAddress) {
    return res.status(400).json({
      success: false,
      message: "Address is required for farm and home visits"
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (!(await checkPets(client, petIds))) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "One or more active animals or owners were not found"
      });
    }

    if (!(await checkVeterinarian(client, veterinarian_id))) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Active veterinarian not found"
      });
    }

    if (
      receptionist_id &&
      !(await checkReceptionist(client, receptionist_id))
    ) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Active receptionist not found"
      });
    }

    const conflict = await hasScheduleConflict(
      client,
      veterinarian_id,
      appointment_date,
      appointment_time,
      duration
    );

    if (conflict) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Veterinarian already has an overlapping appointment"
      });
    }

    // Keep the first animal in the legacy pet_id column.
    const appointmentResult = await client.query(
      `INSERT INTO appointments (
        pet_id,
        veterinarian_id,
        receptionist_id,
        appointment_date,
        appointment_time,
        reason,
        status,
        visit_type,
        visit_address,
        visit_city,
        contact_person,
        contact_phone,
        estimated_duration_minutes
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, 'scheduled',
        $7, $8, $9, $10, $11, $12
      )
      RETURNING *`,
      [
        petIds[0],
        veterinarian_id,
        receptionist_id || null,
        appointment_date,
        appointment_time,
        reason || null,
        visitType,
        visitAddress,
        visitCity,
        contactPerson,
        contactPhone,
        duration
      ]
    );

    const appointment = appointmentResult.rows[0];

    // Link every selected animal to this appointment.
    for (const petId of petIds) {
      await client.query(
        `INSERT INTO appointment_pets (appointment_id, pet_id)
         VALUES ($1, $2)
         ON CONFLICT (appointment_id, pet_id) DO NOTHING`,
        [appointment.id, petId]
      );
    }

    await client.query("COMMIT");

    const response = await pool.query(
      `${appointmentSelect} WHERE a.id = $1`,
      [appointment.id]
    );

    res.status(201).json({
      success: true,
      message: "Appointment booked successfully",
      appointment: response.rows[0]
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Create appointment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to book appointment"
    });
  } finally {
    client.release();
  }
});

// PUT: Update appointment
router.put("/:id", async (req, res) => {
  const { id } = req.params;

  if (!isValidId(id)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment ID"
    });
  }

  const {
    veterinarian_id,
    receptionist_id,
    appointment_date,
    appointment_time,
    reason,
    status,
    visit_type,
    visit_address,
    visit_city,
    contact_person,
    contact_phone,
    estimated_duration_minutes
  } = req.body;

  if (status !== undefined && !validStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid appointment status"
    });
  }

  if (
    visit_type !== undefined &&
    !validVisitTypes.includes(visit_type)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid visit type"
    });
  }

  if (
    veterinarian_id !== undefined &&
    !isValidId(veterinarian_id)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid veterinarian ID"
    });
  }

  if (
    receptionist_id !== undefined &&
    receptionist_id !== null &&
    !isValidId(receptionist_id)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid receptionist ID"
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

  if (
    estimated_duration_minutes !== undefined &&
    (
      !Number.isInteger(Number(estimated_duration_minutes)) ||
      Number(estimated_duration_minutes) < 15 ||
      Number(estimated_duration_minutes) > 1440
    )
  ) {
    return res.status(400).json({
      success: false,
      message: "Duration must be between 15 and 1440 minutes"
    });
  }

  const suppliedPetIds = getPetIds(req.body);

  if (
    suppliedPetIds !== null &&
    !validatePetIds(suppliedPetIds)
  ) {
    return res.status(400).json({
      success: false,
      message: "Invalid animal IDs"
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      "SELECT * FROM appointments WHERE id = $1 FOR UPDATE",
      [id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    const existing = existingResult.rows[0];

    const currentLinkResult = await client.query(
      `SELECT pet_id FROM appointment_pets
       WHERE appointment_id = $1`,
      [id]
    );

    const existingPetIds = currentLinkResult.rows.length
      ? currentLinkResult.rows.map((row) => Number(row.pet_id))
      : [Number(existing.pet_id)];

    const newPetIds = suppliedPetIds || existingPetIds;
    const newVetId = veterinarian_id ?? existing.veterinarian_id;
    const newDate = appointment_date ?? existing.appointment_date;
    const newTime = appointment_time ?? existing.appointment_time;
    const newDuration =
      Number(estimated_duration_minutes ?? existing.estimated_duration_minutes);
    const newVisitType = visit_type ?? existing.visit_type ?? "clinic";
    const newAddress = visit_address ?? existing.visit_address;

    const newReceptionistId =
      receptionist_id === undefined
        ? existing.receptionist_id
        : receptionist_id;

    if (!(await checkPets(client, newPetIds))) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "One or more active animals or owners were not found"
      });
    }

    if (!(await checkVeterinarian(client, newVetId))) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Active veterinarian not found"
      });
    }

    if (
      newReceptionistId &&
      !(await checkReceptionist(client, newReceptionistId))
    ) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        success: false,
        message: "Active receptionist not found"
      });
    }

    if (
      newVisitType !== "clinic" &&
      !newAddress
    ) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        success: false,
        message: "Address is required for farm and home visits"
      });
    }

    const conflict = await hasScheduleConflict(
      client,
      newVetId,
      newDate,
      newTime,
      newDuration,
      id
    );

    if (conflict) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Veterinarian already has an overlapping appointment"
      });
    }

    await client.query(
      `UPDATE appointments SET
        pet_id = $1,
        veterinarian_id = $2,
        receptionist_id = $3,
        appointment_date = $4,
        appointment_time = $5,
        reason = $6,
        status = $7,
        visit_type = $8,
        visit_address = $9,
        visit_city = $10,
        contact_person = $11,
        contact_phone = $12,
        estimated_duration_minutes = $13,
        updated_at = CURRENT_TIMESTAMP
       WHERE id = $14`,
      [
        newPetIds[0],
        newVetId,
        newReceptionistId,
        newDate,
        newTime,
        reason === undefined ? existing.reason : reason,
        status ?? existing.status,
        newVisitType,
        visit_address === undefined ? existing.visit_address : visit_address,
        visit_city === undefined ? existing.visit_city : visit_city,
        contact_person === undefined ? existing.contact_person : contact_person,
        contact_phone === undefined ? existing.contact_phone : contact_phone,
        newDuration,
        id
      ]
    );

    // Replace animal links only when the request includes pet_id or pet_ids.
    if (suppliedPetIds !== null) {
      await client.query(
        "DELETE FROM appointment_pets WHERE appointment_id = $1",
        [id]
      );

      for (const petId of newPetIds) {
        await client.query(
          `INSERT INTO appointment_pets (appointment_id, pet_id)
           VALUES ($1, $2)`,
          [id, petId]
        );
      }
    }

    await client.query("COMMIT");

    const response = await pool.query(
      `${appointmentSelect} WHERE a.id = $1`,
      [id]
    );

    res.json({
      success: true,
      message: "Appointment updated successfully",
      appointment: response.rows[0]
    });
  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Update appointment error:", error.message);

    res.status(500).json({
      success: false,
      message: "Failed to update appointment"
    });
  } finally {
    client.release();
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
