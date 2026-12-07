
const express = require("express");
const router = express.Router();
const pool = require("../db");
const { authenticate, authorize } = require("../middleware/auth.middleware");

// Only authenticated Admin and Receptionist can access billing
router.use(authenticate, authorize("admin", "receptionist"));

// GET all active invoices
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        i.*,
        u.full_name AS owner_name,
        p.name AS pet_name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', ii.id,
              'description', ii.description,
              'quantity', ii.quantity,
              'unit_price', ii.unit_price,
              'total_price', ii.total_price
            )
          ) FILTER (WHERE ii.id IS NOT NULL),
          '[]'
        ) AS items
      FROM invoices i
      JOIN owners o ON i.owner_id = o.id
      JOIN users u ON o.user_id = u.id
      LEFT JOIN pets p ON i.pet_id = p.id
      LEFT JOIN invoice_items ii
        ON i.id = ii.invoice_id AND ii.is_active = TRUE
      WHERE i.is_active = TRUE
      GROUP BY i.id, u.full_name, p.name
      ORDER BY i.id DESC
    `);

    res.json({
      success: true,
      count: result.rows.length,
      invoices: result.rows
    });
  } catch (error) {
    console.error("Get invoices error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch invoices"
    });
  }
});

// GET invoice by ID
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        i.*,
        u.full_name AS owner_name,
        p.name AS pet_name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', ii.id,
              'description', ii.description,
              'quantity', ii.quantity,
              'unit_price', ii.unit_price,
              'total_price', ii.total_price
            )
          ) FILTER (WHERE ii.id IS NOT NULL),
          '[]'
        ) AS items
      FROM invoices i
      JOIN owners o ON i.owner_id = o.id
      JOIN users u ON o.user_id = u.id
      LEFT JOIN pets p ON i.pet_id = p.id
      LEFT JOIN invoice_items ii
        ON i.id = ii.invoice_id AND ii.is_active = TRUE
      WHERE i.id = $1 AND i.is_active = TRUE
      GROUP BY i.id, u.full_name, p.name
    `, [req.params.id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    res.json({
      success: true,
      invoice: result.rows[0]
    });
  } catch (error) {
    console.error("Get invoice error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch invoice"
    });
  }
});

// CREATE invoice
router.post("/", async (req, res) => {
  const {
    owner_id,
    pet_id,
    appointment_id,
    invoice_number,
    status,
    invoice_date,
    due_date,
    items
  } = req.body;

  if (
    !owner_id ||
    !invoice_number ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "owner_id, invoice_number and at least one item are required"
    });
  }

  const client = await pool.connect();

  try {
    const owner = await client.query(`
      SELECT id FROM owners
      WHERE id = $1 AND is_active = TRUE
    `, [owner_id]);

    if (owner.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Active owner not found"
      });
    }

    if (pet_id) {
      const pet = await client.query(`
        SELECT id FROM pets
        WHERE id = $1 AND owner_id = $2 AND is_active = TRUE
      `, [pet_id, owner_id]);

      if (pet.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Active animal for this owner not found"
        });
      }
    }

    for (const item of items) {
      if (
        !item.description ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unit_price)) ||
        Number(item.unit_price) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Each item needs a description, positive quantity and valid unit_price"
        });
      }
    }

    await client.query("BEGIN");

    const totalAmount = items.reduce(
      (sum, item) =>
        sum + Number(item.quantity) * Number(item.unit_price),
      0
    );

    const invoiceResult = await client.query(`
      INSERT INTO invoices
      (owner_id, pet_id, appointment_id, invoice_number,
       total_amount, status, invoice_date, due_date)
      VALUES ($1, $2, $3, $4, $5, $6,
              COALESCE($7::date, CURRENT_DATE), $8)
      RETURNING *
    `, [
      owner_id,
      pet_id || null,
      appointment_id || null,
      invoice_number,
      totalAmount.toFixed(2),
      status || "unpaid",
      invoice_date || null,
      due_date || null
    ]);

    const invoice = invoiceResult.rows[0];
    const savedItems = [];

    for (const item of items) {
      const itemTotal =
        Number(item.quantity) * Number(item.unit_price);

      const itemResult = await client.query(`
        INSERT INTO invoice_items
        (invoice_id, description, quantity, unit_price, total_price)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [
        invoice.id,
        item.description,
        item.quantity,
        item.unit_price,
        itemTotal.toFixed(2)
      ]);

      savedItems.push(itemResult.rows[0]);
    }

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      invoice,
      items: savedItems
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create invoice error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Invoice number already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create invoice"
    });
  } finally {
    client.release();
  }
});

// UPDATE invoice and replace its items
router.put("/:id", async (req, res) => {
  const {
    owner_id,
    pet_id,
    appointment_id,
    invoice_number,
    status,
    invoice_date,
    due_date,
    items
  } = req.body;

  if (
    !owner_id ||
    !invoice_number ||
    !Array.isArray(items) ||
    items.length === 0
  ) {
    return res.status(400).json({
      success: false,
      message: "owner_id, invoice_number and at least one item are required"
    });
  }

  const client = await pool.connect();

  try {
    const existing = await client.query(`
      SELECT id FROM invoices
      WHERE id = $1 AND is_active = TRUE
    `, [req.params.id]);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    const owner = await client.query(`
      SELECT id FROM owners
      WHERE id = $1 AND is_active = TRUE
    `, [owner_id]);

    if (owner.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Active owner not found"
      });
    }

    if (pet_id) {
      const pet = await client.query(`
        SELECT id FROM pets
        WHERE id = $1 AND owner_id = $2 AND is_active = TRUE
      `, [pet_id, owner_id]);

      if (pet.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Active animal for this owner not found"
        });
      }
    }

    for (const item of items) {
      if (
        !item.description ||
        !Number.isInteger(Number(item.quantity)) ||
        Number(item.quantity) <= 0 ||
        !Number.isFinite(Number(item.unit_price)) ||
        Number(item.unit_price) < 0
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid invoice item details"
        });
      }
    }

    await client.query("BEGIN");

    const totalAmount = items.reduce(
      (sum, item) =>
        sum + Number(item.quantity) * Number(item.unit_price),
      0
    );

    const invoiceResult = await client.query(`
      UPDATE invoices
      SET owner_id = $1,
          pet_id = $2,
          appointment_id = $3,
          invoice_number = $4,
          total_amount = $5,
          status = $6,
          invoice_date = $7,
          due_date = $8
      WHERE id = $9 AND is_active = TRUE
      RETURNING *
    `, [
      owner_id,
      pet_id || null,
      appointment_id || null,
      invoice_number,
      totalAmount.toFixed(2),
      status || "unpaid",
      invoice_date || null,
      due_date || null,
      req.params.id
    ]);

    await client.query(`
      UPDATE invoice_items
      SET is_active = FALSE
      WHERE invoice_id = $1 AND is_active = TRUE
    `, [req.params.id]);

    const savedItems = [];

    for (const item of items) {
      const itemTotal =
        Number(item.quantity) * Number(item.unit_price);

      const itemResult = await client.query(`
        INSERT INTO invoice_items
        (invoice_id, description, quantity, unit_price, total_price)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING *
      `, [
        req.params.id,
        item.description,
        item.quantity,
        item.unit_price,
        itemTotal.toFixed(2)
      ]);

      savedItems.push(itemResult.rows[0]);
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Invoice updated successfully",
      invoice: invoiceResult.rows[0],
      items: savedItems
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Update invoice error:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Invoice number already exists"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update invoice"
    });
  } finally {
    client.release();
  }
});

// DELETE invoice (soft delete)
router.delete("/:id", async (req, res) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(`
      UPDATE invoices
      SET is_active = FALSE
      WHERE id = $1 AND is_active = TRUE
      RETURNING id
    `, [req.params.id]);

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Invoice not found"
      });
    }

    await client.query(`
      UPDATE invoice_items
      SET is_active = FALSE
      WHERE invoice_id = $1 AND is_active = TRUE
    `, [req.params.id]);

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Invoice deleted successfully"
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Delete invoice error:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete invoice"
    });
  } finally {
    client.release();
  }
});

module.exports = router;
