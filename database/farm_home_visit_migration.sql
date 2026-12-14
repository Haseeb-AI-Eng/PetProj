
-- Farm / Home Visit Appointment Migration
-- Preserve existing clinic appointments.

BEGIN;

-- 1. Add visit details to existing appointments.
ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS visit_type VARCHAR(20)
    NOT NULL DEFAULT 'clinic';

ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS visit_address TEXT;

ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS visit_city VARCHAR(100);

ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS contact_person VARCHAR(100);

ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS contact_phone VARCHAR(20);

ALTER TABLE appointments
ADD COLUMN IF NOT EXISTS estimated_duration_minutes INTEGER
    NOT NULL DEFAULT 30;

-- 2. Validate visit type.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'appointments_visit_type_check'
          AND conrelid = 'appointments'::regclass
    ) THEN
        ALTER TABLE appointments
        ADD CONSTRAINT appointments_visit_type_check
        CHECK (visit_type IN ('clinic', 'farm', 'home'));
    END IF;
END $$;

-- 3. Validate visit duration.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'appointments_duration_check'
          AND conrelid = 'appointments'::regclass
    ) THEN
        ALTER TABLE appointments
        ADD CONSTRAINT appointments_duration_check
        CHECK (estimated_duration_minutes BETWEEN 15 AND 1440);
    END IF;
END $$;

-- 4. Create appointment-to-animal relationship.
CREATE TABLE IF NOT EXISTS appointment_pets (
    id BIGSERIAL PRIMARY KEY,
    appointment_id BIGINT NOT NULL
        REFERENCES appointments(id) ON DELETE CASCADE,
    pet_id BIGINT NOT NULL
        REFERENCES pets(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (appointment_id, pet_id)
);

-- 5. Indexes for faster lookups.
CREATE INDEX IF NOT EXISTS idx_appointment_pets_appointment
ON appointment_pets(appointment_id);

CREATE INDEX IF NOT EXISTS idx_appointment_pets_pet
ON appointment_pets(pet_id);

CREATE INDEX IF NOT EXISTS idx_appointments_doctor_schedule
ON appointments(veterinarian_id, appointment_date, appointment_time);

-- 6. Migrate existing single-animal appointments.
INSERT INTO appointment_pets (appointment_id, pet_id)
SELECT id, pet_id
FROM appointments
WHERE pet_id IS NOT NULL
ON CONFLICT (appointment_id, pet_id) DO NOTHING;

COMMIT;
