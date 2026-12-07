
const express = require("express");
const router = express.Router();

const pool = require("../db");
const {
  authenticate,
  authorize,
} = require("../middleware/auth.middleware");

router.get(
  "/",
  authenticate,
  authorize("admin", "veterinarian", "receptionist", "pet_owner"),
  async (req, res) => {
    try {
      const result = await pool.query(`
        SELECT
          u.id,
          u.full_name,
          u.email,
          u.phone,
          sp.specialization
        FROM users u
        LEFT JOIN staff_profiles sp
          ON sp.user_id = u.id
        WHERE
          u.role = 'veterinarian'
          AND u.is_active = TRUE
          AND COALESCE(sp.specialization, 'General Practice') = 'General Practice'
        ORDER BY u.full_name ASC
      `);

      res.json({
        success: true,
        veterinarians: result.rows,
      });
    } catch (error) {
      console.error("Get veterinarians error:", error);

      res.status(500).json({
        success: false,
        message: "Failed to load veterinarians.",
      });
    }
  }
);

module.exports = router;
