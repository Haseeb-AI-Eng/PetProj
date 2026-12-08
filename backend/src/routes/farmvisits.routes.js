const express = require("express");
const pool = require("../db");
const { authenticate, authorize } = require("../middleware/auth.middleware");

const router = express.Router();
router.use(authenticate);

/* -------------------------------------------------------------------------- */
/*  Constants and helpers                                                      */
/* -------------------------------------------------------------------------- */

const CLINIC_TIMEZONE = process.env.CLINIC_TIMEZONE || "Asia/Karachi";
const CLINIC_APPOINTMENT_MINUTES = 30; // length assumed for normal clinic appointments
const DEFAULT_VISIT_MINUTES = 60;
const MAX_AVAILABLE_NOW_HOURS = 12;

const URGENCY_LEVELS = ["routine", "urgent", "emergency"];

const isValidId = (id) => Number.isInteger(Number(id)) && Number(id) > 0;
const isDate = (value) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
const isTime = (value) =>
  typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value);

const normalizeTime = (value) => value.slice(0, 5); // "09:30:00" -> "09:30"

function addMinutes(time, minutes) {
  const [h, m] = time.split(":").map(Number);
  const total = h * 60 + m + minutes;
  if (total > 23 * 60 + 59) return null; // visit would run past midnight
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function nowInClinicTimezone() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23"
  }).formatToParts(new Date());

  const get = (type) => parts.find((p) => p.type === type).value;
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    time: `${get("hour")}:${get("minute")}`
  };
}

// Day of week (0 = Sunday) for a YYYY-MM-DD string, independent of server timezone.
const dayOfWeek = (dateString) => new Date(`${dateString}T00:00:00Z`).getUTCDay();

const isPast = (date, time) => {
  const now = nowInClinicTimezone();
  return date < now.date || (date === now.date && time < now.time);
};

const parseOptionalNumber = (value, min, max) => {
  if (value === undefined || value === null || value === "") return { value: null };
  const number = Number(value);
  if (!Number.isFinite(number) || number < min || number > max) return { error: true };
  return { value: number };
};

async function getOwnerIdForUser(userId) {
  const result = await pool.query(
    "SELECT id FROM owners WHERE user_id = $1 AND is_active = TRUE",
    [userId]
  );
  return result.rows[0]?.id || null;
}

/**
 * True if the physician already has an accepted visit or a clinic appointment
 * that overlaps [startTime, endTime) on that date.
 */
async function hasConflict(db, vetId, date, startTime, endTime, excludeVisitId = 0) {
  const result = await db.query(
    `SELECT 1
       FROM visit_requests vr
      WHERE vr.veterinarian_id = $1
        AND vr.scheduled_date = $2::date
        AND vr.status IN ('accepted', 'on_the_way')
        AND vr.id <> $5::int
        AND vr.scheduled_time < $4::time
        AND (vr.scheduled_time + (vr.estimated_duration_min * INTERVAL '1 minute')) > $3::time
      UNION ALL
     SELECT 1
       FROM appointments a
      WHERE a.veterinarian_id = $1
        AND a.appointment_date = $2::date
        AND a.status IN ('scheduled', 'confirmed')
        AND a.appointment_time::time < $4::time
        AND (a.appointment_time::time + ($6::int * INTERVAL '1 minute')) > $3::time
      LIMIT 1`,
    [vetId, date, startTime, endTime, excludeVisitId, CLINIC_APPOINTMENT_MINUTES]
  );
  return result.rows.length > 0;
}

/**
 * Physicians who offer farm visits AND are physically available for the whole
 * requested window AND have nothing else booked in it.
 *  - Normal mode: the weekly schedule must cover the window.
 *  - "now" mode: the schedule OR the physician's "available now" switch counts.
 */
async function findAvailablePhysicians({ date, time, durationMin, nowMode, onlyVetId = null }) {
  const endTime = addMinutes(time, durationMin);
  if (!endTime) return [];

  const result = await pool.query(
    `SELECT
        u.id,
        u.full_name,
        u.phone,
        sp.specialization,
        sp.qualification,
        s.service_area,
        s.max_distance_km,
        s.visit_fee,
        (s.available_now AND (s.available_now_until IS NULL OR s.available_now_until > NOW())) AS available_now
       FROM users u
       JOIN physician_visit_settings s
         ON s.veterinarian_id = u.id AND s.offers_farm_visits = TRUE
       LEFT JOIN staff_profiles sp ON sp.user_id = u.id
      WHERE u.role = 'veterinarian'
        AND u.is_active = TRUE
        AND ($5::int IS NULL OR u.id = $5::int)
        AND (
          EXISTS (
            SELECT 1 FROM physician_availability pa
             WHERE pa.veterinarian_id = u.id
               AND pa.is_active = TRUE
               AND pa.day_of_week = $1::int
               AND pa.start_time <= $2::time
               AND pa.end_time >= $3::time
          )
          OR (
            $4::boolean = TRUE
            AND s.available_now = TRUE
            AND (s.available_now_until IS NULL OR s.available_now_until > NOW())
          )
        )
      ORDER BY u.full_name ASC`,
    [dayOfWeek(date), time, endTime, nowMode, onlyVetId]
  );

  const free = [];
  for (const row of result.rows) {
    if (!(await hasConflict(pool, row.id, date, time, endTime))) free.push(row);
  }
  return free;
}

const VISIT_SELECT = `
  SELECT
    vr.*,
    to_char(vr.scheduled_date, 'YYYY-MM-DD') AS scheduled_date,
    to_char(vr.scheduled_time, 'HH24:MI') AS scheduled_time,
    p.name AS pet_name,
    p.species,
    p.species_details,
    p.animal_count,
    ou.full_name AS owner_name,
    ou.phone AS owner_phone,
    vu.full_name AS veterinarian_name,
    vu.phone AS veterinarian_phone
  FROM visit_requests vr
  JOIN pets p ON p.id = vr.pet_id
  JOIN owners o ON o.id = vr.owner_id
  LEFT JOIN users ou ON ou.id = o.user_id
  JOIN users vu ON vu.id = vr.veterinarian_id
`;

// Adds the "who may see this" condition for the logged-in role.
async function scopeFor(user, params) {
  if (user.role === "pet_owner") {
    const ownerId = await getOwnerIdForUser(user.id);
    if (!ownerId) return { clause: "FALSE" };
    params.push(ownerId);
    return { clause: `vr.owner_id = $${params.length}` };
  }
  if (user.role === "veterinarian") {
    params.push(user.id);
    return { clause: `vr.veterinarian_id = $${params.length}` };
  }
  return { clause: "TRUE" }; // admin / receptionist
}

/* -------------------------------------------------------------------------- */
/*  Owner side: find a physician who is free                                   */
/* -------------------------------------------------------------------------- */

// GET /api/farm-visits/available-physicians?date=2026-12-10&time=14:00&duration=90
// GET /api/farm-visits/available-physicians?now=true&duration=60
router.get(
  "/available-physicians",
  authorize("pet_owner", "admin", "receptionist"),
  async (req, res) => {
    try {
      const nowMode = req.query.now === "true";
      const durationMin = Number(req.query.duration || DEFAULT_VISIT_MINUTES);

      if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 480) {
        return res.status(400).json({
          success: false,
          message: "Duration must be between 15 and 480 minutes"
        });
      }

      let date;
      let time;

      if (nowMode) {
        ({ date, time } = nowInClinicTimezone());
      } else {
        date = req.query.date;
        time = req.query.time;

        if (!isDate(date) || !isTime(time)) {
          return res.status(400).json({
            success: false,
            message: "Provide date (YYYY-MM-DD) and time (HH:MM), or use now=true"
          });
        }

        time = normalizeTime(time);

        if (isPast(date, time)) {
          return res.status(400).json({
            success: false,
            message: "The requested time is in the past"
          });
        }
      }

      const physicians = await findAvailablePhysicians({
        date,
        time,
        durationMin,
        nowMode
      });

      res.json({
        success: true,
        date,
        time,
        duration_minutes: durationMin,
        count: physicians.length,
        physicians
      });
    } catch (error) {
      console.error("Find available physicians error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to find available physicians"
      });
    }
  }
);

/* -------------------------------------------------------------------------- */
/*  Physician side: availability settings                                      */
/* -------------------------------------------------------------------------- */

// GET my settings + weekly schedule
router.get("/availability/me", authorize("veterinarian"), async (req, res) => {
  try {
    const [settings, windows] = await Promise.all([
      pool.query("SELECT * FROM physician_visit_settings WHERE veterinarian_id = $1", [
        req.user.id
      ]),
      pool.query(
        `SELECT id, day_of_week,
                to_char(start_time, 'HH24:MI') AS start_time,
                to_char(end_time, 'HH24:MI') AS end_time
           FROM physician_availability
          WHERE veterinarian_id = $1 AND is_active = TRUE
          ORDER BY day_of_week, start_time`,
        [req.user.id]
      )
    ]);

    res.json({
      success: true,
      settings: settings.rows[0] || null,
      windows: windows.rows
    });
  } catch (error) {
    console.error("Get availability error:", error.message);
    res.status(500).json({ success: false, message: "Failed to load availability" });
  }
});

// PUT my settings + weekly schedule (the schedule is replaced as a whole)
router.put("/availability/me", authorize("veterinarian"), async (req, res) => {
  const { offers_farm_visits, service_area, max_distance_km, visit_fee, windows } = req.body;

  const distance = parseOptionalNumber(max_distance_km, 0, 5000);
  const fee = parseOptionalNumber(visit_fee, 0, 100000000);

  if (distance.error || fee.error) {
    return res.status(400).json({
      success: false,
      message: "Distance and fee must be valid positive numbers"
    });
  }

  if (offers_farm_visits !== undefined && typeof offers_farm_visits !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "offers_farm_visits must be true or false"
    });
  }

  let cleanWindows = null;
  if (windows !== undefined) {
    if (!Array.isArray(windows) || windows.length > 50) {
      return res.status(400).json({ success: false, message: "Invalid schedule" });
    }

    cleanWindows = [];
    for (const w of windows) {
      const day = Number(w.day_of_week);
      if (
        !Number.isInteger(day) ||
        day < 0 ||
        day > 6 ||
        !isTime(w.start_time) ||
        !isTime(w.end_time) ||
        normalizeTime(w.end_time) <= normalizeTime(w.start_time)
      ) {
        return res.status(400).json({
          success: false,
          message:
            "Each schedule entry needs day_of_week (0=Sunday..6=Saturday), start_time and a later end_time (HH:MM)"
        });
      }
      cleanWindows.push({
        day,
        start: normalizeTime(w.start_time),
        end: normalizeTime(w.end_time)
      });
    }
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `INSERT INTO physician_visit_settings
         (veterinarian_id, offers_farm_visits, service_area, max_distance_km, visit_fee)
       VALUES ($1, COALESCE($2::boolean, TRUE), $3, $4, $5)
       ON CONFLICT (veterinarian_id) DO UPDATE SET
         offers_farm_visits = COALESCE($2::boolean, physician_visit_settings.offers_farm_visits),
         service_area = COALESCE($3, physician_visit_settings.service_area),
         max_distance_km = COALESCE($4, physician_visit_settings.max_distance_km),
         visit_fee = COALESCE($5, physician_visit_settings.visit_fee),
         updated_at = CURRENT_TIMESTAMP`,
      [
        req.user.id,
        offers_farm_visits ?? null,
        service_area?.trim() || null,
        distance.value,
        fee.value
      ]
    );

    if (cleanWindows) {
      await client.query(
        "UPDATE physician_availability SET is_active = FALSE WHERE veterinarian_id = $1",
        [req.user.id]
      );
      for (const w of cleanWindows) {
        await client.query(
          `INSERT INTO physician_availability
             (veterinarian_id, day_of_week, start_time, end_time)
           VALUES ($1, $2, $3, $4)`,
          [req.user.id, w.day, w.start, w.end]
        );
      }
    }

    await client.query("COMMIT");

    res.json({ success: true, message: "Availability saved" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Save availability error:", error.message);
    res.status(500).json({ success: false, message: "Failed to save availability" });
  } finally {
    client.release();
  }
});

// POST turn "available right now" on or off. It switches itself off after `hours`.
router.post("/availability/available-now", authorize("veterinarian"), async (req, res) => {
  const { available, hours = 4 } = req.body;

  if (typeof available !== "boolean") {
    return res.status(400).json({
      success: false,
      message: "available must be true or false"
    });
  }

  const duration = Number(hours);
  if (!Number.isFinite(duration) || duration <= 0 || duration > MAX_AVAILABLE_NOW_HOURS) {
    return res.status(400).json({
      success: false,
      message: `hours must be between 1 and ${MAX_AVAILABLE_NOW_HOURS}`
    });
  }

  try {
    const result = await pool.query(
      `INSERT INTO physician_visit_settings
         (veterinarian_id, available_now, available_now_until)
       VALUES ($1, $2::boolean, CASE WHEN $2::boolean THEN NOW() + ($3::numeric * INTERVAL '1 hour') END)
       ON CONFLICT (veterinarian_id) DO UPDATE SET
         available_now = $2::boolean,
         available_now_until = CASE WHEN $2::boolean THEN NOW() + ($3::numeric * INTERVAL '1 hour') END,
         updated_at = CURRENT_TIMESTAMP
       RETURNING available_now, available_now_until`,
      [req.user.id, available, duration]
    );

    res.json({
      success: true,
      message: available ? "You are now visible for immediate visits" : "Immediate visits turned off",
      ...result.rows[0]
    });
  } catch (error) {
    console.error("Available-now error:", error.message);
    res.status(500).json({ success: false, message: "Failed to update availability" });
  }
});

/* -------------------------------------------------------------------------- */
/*  Visit requests                                                             */
/* -------------------------------------------------------------------------- */

// POST: owner requests a physician to come to a farm or any address
router.post("/", authorize("pet_owner", "admin", "receptionist"), async (req, res) => {
  const {
    pet_id,
    veterinarian_id,
    visit_address,
    location_notes,
    latitude,
    longitude,
    contact_phone,
    scheduled_date,
    scheduled_time,
    estimated_duration_min = DEFAULT_VISIT_MINUTES,
    reason,
    urgency = "routine",
    request_now = false
  } = req.body;

  if (!isValidId(pet_id) || !isValidId(veterinarian_id) || !visit_address?.trim()) {
    return res.status(400).json({
      success: false,
      message: "Animal, physician and the visit address are required"
    });
  }

  if (!URGENCY_LEVELS.includes(urgency)) {
    return res.status(400).json({
      success: false,
      message: "Urgency must be routine, urgent or emergency"
    });
  }

  const duration = Number(estimated_duration_min);
  if (!Number.isInteger(duration) || duration < 15 || duration > 480) {
    return res.status(400).json({
      success: false,
      message: "Estimated duration must be between 15 and 480 minutes"
    });
  }

  const lat = parseOptionalNumber(latitude, -90, 90);
  const lng = parseOptionalNumber(longitude, -180, 180);
  if (lat.error || lng.error) {
    return res.status(400).json({
      success: false,
      message: "Invalid map location"
    });
  }

  let date = scheduled_date;
  let time = scheduled_time;
  const nowMode = request_now === true;

  if (nowMode) {
    ({ date, time } = nowInClinicTimezone());
  } else {
    if (!isDate(date) || !isTime(time)) {
      return res.status(400).json({
        success: false,
        message: "Provide scheduled_date (YYYY-MM-DD) and scheduled_time (HH:MM)"
      });
    }
    time = normalizeTime(time);
    if (isPast(date, time)) {
      return res.status(400).json({
        success: false,
        message: "The requested time is in the past"
      });
    }
  }

  if (!addMinutes(time, duration)) {
    return res.status(400).json({
      success: false,
      message: "The visit must finish before midnight"
    });
  }

  try {
    // The animal must exist; owners may only book for their own animals.
    const petParams = [pet_id];
    let ownerFilter = "";
    if (req.user.role === "pet_owner") {
      ownerFilter = "AND o.user_id = $2";
      petParams.push(req.user.id);
    }

    const pet = await pool.query(
      `SELECT p.id, p.owner_id, o.user_id AS owner_user_id
         FROM pets p
         JOIN owners o ON o.id = p.owner_id
        WHERE p.id = $1
          AND p.is_active = TRUE
          AND o.is_active = TRUE
          ${ownerFilter}`,
      petParams
    );

    if (pet.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Animal not found or access denied"
      });
    }

    // The physician must really be free at that time.
    const available = await findAvailablePhysicians({
      date,
      time,
      durationMin: duration,
      nowMode,
      onlyVetId: Number(veterinarian_id)
    });

    if (available.length === 0) {
      return res.status(409).json({
        success: false,
        message:
          "This physician is not available for a farm visit at that time. Please pick another time or physician."
      });
    }

    const phone =
      contact_phone?.trim() ||
      (
        await pool.query("SELECT phone FROM users WHERE id = $1", [
          pet.rows[0].owner_user_id
        ])
      ).rows[0]?.phone ||
      null;

    const result = await pool.query(
      `INSERT INTO visit_requests
         (owner_id, pet_id, veterinarian_id, visit_address, location_notes,
          latitude, longitude, contact_phone, scheduled_date, scheduled_time,
          estimated_duration_min, reason, urgency, fee_estimate)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING id`,
      [
        pet.rows[0].owner_id,
        pet_id,
        veterinarian_id,
        visit_address.trim(),
        location_notes?.trim() || null,
        lat.value,
        lng.value,
        phone,
        date,
        time,
        duration,
        reason?.trim() || null,
        urgency,
        available[0].visit_fee
      ]
    );

    const created = await pool.query(`${VISIT_SELECT} WHERE vr.id = $1`, [result.rows[0].id]);

    res.status(201).json({
      success: true,
      message: "Visit request sent. The physician will confirm shortly.",
      visit: created.rows[0]
    });
  } catch (error) {
    console.error("Create visit request error:", error.message);

    if (error.code === "42P01") {
      return res.status(503).json({
        success: false,
        message:
          "Farm visit tables are missing. Run database/migrations/2026-12-08-farm-visits.sql first."
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create visit request"
    });
  }
});

// GET: visit requests (owners see theirs, physicians see theirs, staff see all)
router.get(
  "/",
  authorize("pet_owner", "veterinarian", "admin", "receptionist"),
  async (req, res) => {
    try {
      const params = [];
      const scope = await scopeFor(req.user, params);
      const conditions = [scope.clause];

      if (req.query.status) {
        const statuses = String(req.query.status).split(",");
        params.push(statuses);
        conditions.push(`vr.status = ANY($${params.length}::text[])`);
      }

      const result = await pool.query(
        `${VISIT_SELECT}
          WHERE ${conditions.join(" AND ")}
          ORDER BY vr.scheduled_date DESC, vr.scheduled_time DESC`,
        params
      );

      res.json({
        success: true,
        count: result.rows.length,
        visits: result.rows
      });
    } catch (error) {
      console.error("Get visit requests error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to fetch visit requests"
      });
    }
  }
);

// GET: one visit request
router.get(
  "/:id",
  authorize("pet_owner", "veterinarian", "admin", "receptionist"),
  async (req, res) => {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid visit ID" });
    }

    try {
      const params = [req.params.id];
      const scope = await scopeFor(req.user, params);

      const result = await pool.query(
        `${VISIT_SELECT} WHERE vr.id = $1 AND ${scope.clause}`,
        params
      );

      if (result.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Visit request not found" });
      }

      res.json({ success: true, visit: result.rows[0] });
    } catch (error) {
      console.error("Get visit request error:", error.message);
      res.status(500).json({ success: false, message: "Failed to fetch visit request" });
    }
  }
);

// PATCH: change status
//   physician: pending -> accepted | declined,  accepted -> on_the_way | completed | cancelled,
//              on_the_way -> completed
//   owner:     pending | accepted -> cancelled
//   admin / receptionist: pending | accepted -> cancelled
const TRANSITIONS = {
  veterinarian: {
    accepted: ["pending"],
    declined: ["pending"],
    on_the_way: ["accepted"],
    completed: ["accepted", "on_the_way"],
    cancelled: ["accepted"]
  },
  pet_owner: { cancelled: ["pending", "accepted"] },
  admin: { cancelled: ["pending", "accepted"] },
  receptionist: { cancelled: ["pending", "accepted"] }
};

router.patch(
  "/:id/status",
  authorize("pet_owner", "veterinarian", "admin", "receptionist"),
  async (req, res) => {
    const { status, reason, physician_notes } = req.body;

    if (!isValidId(req.params.id)) {
      return res.status(400).json({ success: false, message: "Invalid visit ID" });
    }

    const allowedFrom = TRANSITIONS[req.user.role]?.[status];
    if (!allowedFrom) {
      return res.status(403).json({
        success: false,
        message: "You cannot set this status"
      });
    }

    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      // Lock the visit row so two people cannot change it at the same moment.
      const found = await client.query(
        `SELECT *,
                to_char(scheduled_date, 'YYYY-MM-DD') AS scheduled_date_text,
                to_char(scheduled_time, 'HH24:MI') AS scheduled_time_text
           FROM visit_requests
          WHERE id = $1
            FOR UPDATE`,
        [req.params.id]
      );

      const visit = found.rows[0];

      let allowed = Boolean(visit);
      if (visit && req.user.role === "veterinarian") {
        allowed = visit.veterinarian_id === req.user.id;
      }
      if (visit && req.user.role === "pet_owner") {
        const ownerId = await getOwnerIdForUser(req.user.id);
        allowed = ownerId !== null && visit.owner_id === ownerId;
      }

      if (!allowed) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: "Visit request not found" });
      }

      if (!allowedFrom.includes(visit.status)) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: `A ${visit.status.replace(/_/g, " ")} visit cannot be changed to ${status.replace(/_/g, " ")}`
        });
      }

      if (status === "accepted") {
        // One physician cannot be accepted into two overlapping jobs.
        await client.query("SELECT pg_advisory_xact_lock($1)", [visit.veterinarian_id]);

        const date = visit.scheduled_date_text;
        const start = visit.scheduled_time_text;
        const end = addMinutes(start, visit.estimated_duration_min);

        if (!end || (await hasConflict(client, visit.veterinarian_id, date, start, end, visit.id))) {
          await client.query("ROLLBACK");
          return res.status(409).json({
            success: false,
            message: "You already have another visit or appointment at that time"
          });
        }
      }

      const isDeclineLike = status === "declined" || (status === "cancelled" && reason);

      await client.query(
        `UPDATE visit_requests
            SET status = $1,
                decline_reason = CASE WHEN $2::boolean THEN $3 ELSE decline_reason END,
                physician_notes = COALESCE($4, physician_notes),
                updated_at = CURRENT_TIMESTAMP
          WHERE id = $5`,
        [
          status,
          Boolean(isDeclineLike),
          reason?.trim() || null,
          req.user.role === "veterinarian" ? physician_notes?.trim() || null : null,
          visit.id
        ]
      );

      await client.query("COMMIT");

      const updated = await pool.query(`${VISIT_SELECT} WHERE vr.id = $1`, [visit.id]);

      res.json({
        success: true,
        message: `Visit ${status.replace(/_/g, " ")}`,
        visit: updated.rows[0]
      });
    } catch (error) {
      await client.query("ROLLBACK");
      console.error("Update visit status error:", error.message);
      res.status(500).json({
        success: false,
        message: "Failed to update visit request"
      });
    } finally {
      client.release();
    }
  }
);

module.exports = router;