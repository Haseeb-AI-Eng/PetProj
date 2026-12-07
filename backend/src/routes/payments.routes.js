
const express = require("express");
const router = express.Router();
const pool = require("../db");
const {
  authenticate,
  authorize
} = require("../middleware/auth.middleware");

// Only authenticated Admin and Receptionist can access payments
router.use(authenticate, authorize("admin", "receptionist"));

// Helper: Validate positive integer IDs
const isValidId = (id) =>
  Number.isInteger(Number(id)) && Number(id) > 0;

// Helper: Validate positive payment amount (up to 2 decimal places)
const isValidAmount = (amount) => {
  const value = Number(amount);

  return (
    Number.isFinite(value) &&
    value > 0 &&
    Math.round(value * 100) === value * 100
  );
};

// GET: All active payments
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        p.*,
        i.invoice_number,
        i.total_amount AS invoice_total,
        u.full_name AS received_by_name
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      LEFT JOIN users u ON p.received_by = u.id
      WHERE p.is_active = TRUE
        AND i.is_active = TRUE
      ORDER BY p.id DESC
    `);

    res.json(result.rows);
  } catch (error) {
    console.error("Get payments error:", error);
    res.status(500).json({
      message: "Failed to fetch payments"
    });
  }
});

// GET: Payment by ID
router.get("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid payment ID"
      });
    }

    const result = await pool.query(`
      SELECT
        p.*,
        i.invoice_number,
        i.total_amount AS invoice_total,
        u.full_name AS received_by_name
      FROM payments p
      JOIN invoices i ON p.invoice_id = i.id
      LEFT JOIN users u ON p.received_by = u.id
      WHERE p.id = $1
        AND p.is_active = TRUE
        AND i.is_active = TRUE
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Payment not found"
      });
    }

    res.json(result.rows[0]);
  } catch (error) {
    console.error("Get payment error:", error);
    res.status(500).json({
      message: "Failed to fetch payment"
    });
  }
});

// POST: Create a payment
router.post("/", async (req, res) => {
  const {
    invoice_id,
    amount,
    payment_method,
    transaction_reference,
    payment_date,
    notes
  } = req.body;

  if (!invoice_id || amount === undefined || amount === null) {
    return res.status(400).json({
      message: "invoice_id and amount are required"
    });
  }

  if (!isValidId(invoice_id)) {
    return res.status(400).json({
      message: "Invalid invoice ID"
    });
  }

  if (!isValidAmount(amount)) {
    return res.status(400).json({
      message: "Amount must be a valid positive number with up to 2 decimal places"
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Lock invoice to prevent simultaneous overpayments
    const invoiceResult = await client.query(`
      SELECT id, total_amount
      FROM invoices
      WHERE id = $1
        AND is_active = TRUE
      FOR UPDATE
    `, [invoice_id]);

    if (invoiceResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Active invoice not found"
      });
    }

    const invoice = invoiceResult.rows[0];

    // Calculate already received active payments
    const paymentsResult = await client.query(`
      SELECT COALESCE(SUM(amount), 0) AS paid_amount
      FROM payments
      WHERE invoice_id = $1
        AND is_active = TRUE
    `, [invoice_id]);

    const totalAmount = Math.round(
      Number(invoice.total_amount) * 100
    );

    const paidAmount = Math.round(
      Number(paymentsResult.rows[0].paid_amount) * 100
    );

    const newPaymentAmount = Math.round(Number(amount) * 100);
    const outstanding = totalAmount - paidAmount;

    if (outstanding <= 0) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "This invoice is already fully paid"
      });
    }

    if (newPaymentAmount > outstanding) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Payment exceeds outstanding invoice balance",
        outstanding_balance: (outstanding / 100).toFixed(2)
      });
    }

    // Use the authenticated user's ID, never the client-supplied ID
    const receivedBy = req.user.id;

    const result = await client.query(`
      INSERT INTO payments (
        invoice_id,
        received_by,
        amount,
        payment_method,
        transaction_reference,
        payment_date,
        notes
      )
      VALUES (
        $1, $2, $3, $4, $5,
        COALESCE($6, CURRENT_TIMESTAMP),
        $7
      )
      RETURNING *
    `, [
      invoice_id,
      receivedBy,
      newPaymentAmount / 100,
      payment_method || null,
      transaction_reference || null,
      payment_date || null,
      notes || null
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      message: "Payment recorded successfully",
      payment: result.rows[0],
      remaining_balance: (
        (outstanding - newPaymentAmount) / 100
      ).toFixed(2)
    });

  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Create payment error:", error);

    res.status(500).json({
      message: "Failed to record payment"
    });
  } finally {
    client.release();
  }
});

// PUT: Update payment
router.put("/:id", async (req, res) => {
  const { id } = req.params;

  const {
    amount,
    payment_method,
    transaction_reference,
    payment_date,
    notes
  } = req.body;

  if (!isValidId(id)) {
    return res.status(400).json({
      message: "Invalid payment ID"
    });
  }

  if (
    amount !== undefined &&
    !isValidAmount(amount)
  ) {
    return res.status(400).json({
      message: "Amount must be a valid positive number with up to 2 decimal places"
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Find payment and lock its invoice
    const existingResult = await client.query(`
      SELECT
        p.id,
        p.invoice_id,
        p.amount,
        i.total_amount
      FROM payments p
      JOIN invoices i ON i.id = p.invoice_id
      WHERE p.id = $1
        AND p.is_active = TRUE
        AND i.is_active = TRUE
      FOR UPDATE OF i
    `, [id]);

    if (existingResult.rows.length === 0) {
      await client.query("ROLLBACK");

      return res.status(404).json({
        message: "Payment or active invoice not found"
      });
    }

    const existing = existingResult.rows[0];

    // Calculate other active payments, excluding this payment
    const paymentsResult = await client.query(`
      SELECT COALESCE(SUM(amount), 0) AS paid_amount
      FROM payments
      WHERE invoice_id = $1
        AND is_active = TRUE
        AND id <> $2
    `, [existing.invoice_id, id]);

    const totalAmount = Math.round(
      Number(existing.total_amount) * 100
    );

    const otherPayments = Math.round(
      Number(paymentsResult.rows[0].paid_amount) * 100
    );

    const updatedAmount =
      amount === undefined
        ? Math.round(Number(existing.amount) * 100)
        : Math.round(Number(amount) * 100);

    const outstanding = totalAmount - otherPayments;

    if (updatedAmount > outstanding) {
      await client.query("ROLLBACK");

      return res.status(400).json({
        message: "Updated payment exceeds outstanding invoice balance",
        outstanding_balance: (outstanding / 100).toFixed(2)
      });
    }

    const result = await client.query(`
      UPDATE payments
      SET
        amount = $1,
        payment_method = COALESCE($2, payment_method),
        transaction_reference = COALESCE($3, transaction_reference),
        payment_date = COALESCE($4, payment_date),
        notes = COALESCE($5, notes)
      WHERE id = $6
        AND is_active = TRUE
      RETURNING *
    `, [
      updatedAmount / 100,
      payment_method ?? null,
      transaction_reference ?? null,
      payment_date ?? null,
      notes ?? null,
      id
    ]);

    await client.query("COMMIT");

    res.json({
      message: "Payment updated successfully",
      payment: result.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");

    console.error("Update payment error:", error);

    res.status(500).json({
      message: "Failed to update payment"
    });
  } finally {
    client.release();
  }
});

// DELETE: Soft delete payment
router.delete("/:id", async (req, res) => {
  try {
    const { id } = req.params;

    if (!isValidId(id)) {
      return res.status(400).json({
        message: "Invalid payment ID"
      });
    }

    const result = await pool.query(`
      UPDATE payments
      SET is_active = FALSE
      WHERE id = $1
        AND is_active = TRUE
      RETURNING id
    `, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: "Payment not found"
      });
    }

    res.json({
      message: "Payment archived successfully"
    });

  } catch (error) {
    console.error("Delete payment error:", error);

    res.status(500).json({
      message: "Failed to archive payment"
    });
  }
});

module.exports = router;
