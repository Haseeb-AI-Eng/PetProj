const express = require("express");
require("dotenv").config();

const ownersRoutes = require("./routes/owners.routes");
const petsRoutes = require("./routes/pets.routes");
const appointmentsRoutes = require("./routes/appointments.routes");
const medicalRecordsRoutes = require("./routes/medical-records.routes");
const prescriptionsRoutes = require("./routes/prescriptions.routes");
const vaccinationsRoutes = require("./routes/vaccinations.routes");
const vaccinationRemindersRoutes = require("./routes/vaccination-reminders.routes");
const invoicesRoutes = require("./routes/invoices.routes");
const staffRoutes = require("./routes/staff.routes");
const paymentRoutes = require("./routes/payments.routes");
const aiSuggestionRoutes = require("./routes/ai-suggestions.routes");
const authRoutes = require("./routes/auth.routes");
const aiAssistantRoutes = require("./routes/ai-assistant.routes");
const veterinariansRoutes = require("./routes/veterinarians.routes");
const farmVisitsRoutes = require("./routes/farmvisits.routes");
const adminRoutes = require("./routes/admin.routes");
const cors = require("cors");

const pool = require("./db");

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Home route
app.get("/", (req, res) => {
  res.json({
    message: "PetClinic Backend API is running!",
  });
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    status: "OK",
    message: "Backend server is healthy",
  });
});

// Database check
app.get("/api/db-check", async (req, res) => {
  try {
    const result = await pool.query("SELECT NOW() AS time");

    res.json({
      status: "Connected",
      databaseTime: result.rows[0].time,
    });
  } catch (error) {
    console.error("Database error:", error.message);

    res.status(500).json({
      status: "Error",
      message: "Database connection failed",
    });
  }
});

// Start server
const PORT = process.env.PORT || 5000;
app.use("/api/owners", ownersRoutes);
app.use("/api/pets", petsRoutes);
app.use("/api/appointments", appointmentsRoutes);
app.use("/api/medical-records", medicalRecordsRoutes);
app.use("/api/prescriptions", prescriptionsRoutes);
app.use("/api/vaccinations", vaccinationsRoutes);
app.use("/api/vaccination-reminders", vaccinationRemindersRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/invoices", invoicesRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/ai-suggestions", aiSuggestionRoutes);
app.use("/api/ai-assistant", aiAssistantRoutes);
app.use("/api/auth", authRoutes);
app.use("/api/veterinarians", veterinariansRoutes);
app.use("/api/farm-visits", farmVisitsRoutes);
app.use("/api/admin", adminRoutes);

app.listen(PORT, () => {
  console.log(`PetClinic backend running on port ${PORT}`);
});