# Database compatibility update

The API soft-deletes rows by filtering on `is_active`. The original schema omitted this column from several tables. The final section of `schema.sql` now adds it idempotently to every table whose routes use it.

For an existing PostgreSQL database, run the complete `schema.sql` once (the `CREATE TABLE IF NOT EXISTS` statements preserve existing tables and the `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` statements add missing columns). Back up the database first.
