
const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const pool = require("../db");

const router = express.Router();

const createToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || "1d" }
  );
};

const roleMap = {
  pet_owner: "owner",
  veterinarian: "doctor",
  receptionist: "receptionist",
  admin: "admin"
};

// LOGIN
router.post("/login", async (req, res) => {
  try {
    const { email, password, expectedRole } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: "Email and password are required"
      });
    }

    const result = await pool.query(
      `SELECT id, full_name, email, password_hash, phone, role
       FROM users
       WHERE email = $1 AND is_active = TRUE`,
      [email.trim().toLowerCase()]
    );

    if (!result.rows.length) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    const user = result.rows[0];

    const validPassword = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!validPassword) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password"
      });
    }

    // Verify selected role against the actual database role
    if (
      expectedRole &&
      roleMap[user.role] !== expectedRole
    ) {
      return res.status(403).json({
        success: false,
        message: `This account belongs to ${roleMap[user.role] || user.role}. Please select the correct role.`
      });
    }

    const token = createToken(user);

    let ownerId = null;
    let staffProfile = null;

    if (user.role === "pet_owner") {
      const ownerResult = await pool.query(
        "SELECT id FROM owners WHERE user_id = $1 AND is_active = TRUE",
        [user.id]
      );

      ownerId = ownerResult.rows[0]?.id || null;
    } else {
      const staffResult = await pool.query(
        "SELECT * FROM staff_profiles WHERE user_id = $1",
        [user.id]
      );

      staffProfile = staffResult.rows[0] || null;
    }

    res.json({
      success: true,
      message: "Login successful",
      token,
      user: {
        id: user.id,
        name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: roleMap[user.role] || user.role,
        dbRole: user.role,
        ownerId,
        doctorId: user.role === "veterinarian" ? user.id : null,
        staffProfile
      }
    });

  } catch (error) {
    console.error("Login error:", error.message);

    res.status(500).json({
      success: false,
      message: "Login failed"
    });
  }
});

// REGISTER PET OWNER OR PHYSICIAN
router.post("/register", async (req, res) => {
  const {
    full_name,
    email,
    password,
    phone,
    address,
    account_type = "owner"
  } = req.body;

  if (!full_name || !email || !password) {
    return res.status(400).json({
      success: false,
      message: "Full name, email and password are required"
    });
  }

  if (password.length < 8) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 8 characters"
    });
  }

  if (!["owner", "physician"].includes(account_type)) {
    return res.status(400).json({
      success: false,
      message: "Account type must be owner or physician"
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existing = await client.query(
      "SELECT id FROM users WHERE email = $1",
      [email.trim().toLowerCase()]
    );

    if (existing.rows.length) {
      await client.query("ROLLBACK");

      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const dbRole = account_type === "physician" ? "veterinarian" : "pet_owner";

    const userResult = await client.query(
      `INSERT INTO users
       (full_name, email, password_hash, phone, role, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       RETURNING id, full_name, email, phone, role`,
      [
        full_name.trim(),
        email.trim().toLowerCase(),
        passwordHash,
        phone || null,
        dbRole
      ]
    );

    const user = userResult.rows[0];
    let ownerId = null;
    let staffProfile = null;

    if (account_type === "physician") {
      const profileResult = await client.query(
        `INSERT INTO staff_profiles (user_id, specialization)
         VALUES ($1, 'General Practice')
         RETURNING *`,
        [user.id]
      );
      staffProfile = profileResult.rows[0];
    } else {
      const ownerResult = await client.query(
        `INSERT INTO owners (user_id, address)
         VALUES ($1, $2)
         RETURNING id`,
        [user.id, address || null]
      );
      ownerId = ownerResult.rows[0].id;
    }

    await client.query("COMMIT");

    const token = createToken(user);

    res.status(201).json({
      success: true,
      message: "Registration successful",
      token,
      user: {
        id: user.id,
        name: user.full_name,
        email: user.email,
        phone: user.phone,
        role: account_type === "physician" ? "doctor" : "owner",
        dbRole,
        ownerId,
        doctorId: account_type === "physician" ? user.id : null,
        staffProfile
      }
    });

  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Registration error:", error.message);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Email is already registered"
      });
    }

    res.status(500).json({
      success: false,
      message: "Registration failed"
    });

  } finally {
    client.release();
  }
});

module.exports = router;
