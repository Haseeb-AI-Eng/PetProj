const bcrypt = require("bcryptjs");
const readline = require("readline");
const pool = require("./src/db");

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

function ask(question) {
  return new Promise((resolve) => {
    rl.question(question, (answer) => resolve(answer.trim()));
  });
}

async function createAdmin() {
  try {
    console.log("\n=== PetClinic Admin Setup ===\n");

    // Check whether an Admin already exists
    const existingAdmin = await pool.query(
      "SELECT id, email FROM users WHERE role = 'admin' LIMIT 1"
    );

    if (existingAdmin.rows.length > 0) {
      console.log("An Admin account already exists.");
      console.log("Email:", existingAdmin.rows[0].email);
      return;
    }

    const fullName = await ask("Admin full name: ");
    const email = (await ask("Admin email: ")).toLowerCase();

    // Password input
    const password = await ask("Admin password: ");

    if (!fullName || !email || !password) {
      console.log("All fields are required.");
      return;
    }

    if (password.length < 8) {
      console.log("Password must be at least 8 characters.");
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const result = await pool.query(
      `INSERT INTO users (full_name, email, password_hash, role, is_active)
       VALUES ($1, $2, $3, 'admin', TRUE)
       RETURNING id, full_name, email, role`,
      [fullName, email, passwordHash]
    );

    console.log("\nAdmin account created successfully!");
    console.log(result.rows[0]);
  } catch (error) {
    console.error("\nError creating Admin:", error.message);
  } finally {
    rl.close();
    await pool.end();
  }
}

createAdmin();