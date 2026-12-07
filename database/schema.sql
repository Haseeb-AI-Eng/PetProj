
CREATE TABLE users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    phone VARCHAR(20),
    role VARCHAR(30) NOT NULL CHECK (
        role IN (
            'admin',
            'veterinarian',
            'receptionist',
            'pet_owner'
        )
    ),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE owners (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    address TEXT,
    city VARCHAR(100),
    emergency_contact VARCHAR(20),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE pets (
    id BIGSERIAL PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES owners(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    species VARCHAR(50) NOT NULL,
    breed VARCHAR(100),
    gender VARCHAR(20),
    date_of_birth DATE,
    weight DECIMAL(6,2),
    color VARCHAR(50),
    microchip_number VARCHAR(100) UNIQUE,
    notes TEXT,
    species_details TEXT,
    animal_count INTEGER NOT NULL DEFAULT 1
        CONSTRAINT pets_animal_count_positive CHECK (animal_count > 0),
    health_history TEXT,
    registration_symptoms TEXT,
    registration_diagnosis TEXT,
    registration_treatment TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. APPOINTMENTS
CREATE TABLE IF NOT EXISTS appointments (
    id BIGSERIAL PRIMARY KEY,
    pet_id BIGINT NOT NULL REFERENCES pets(id),
    veterinarian_id BIGINT REFERENCES users(id),
    receptionist_id BIGINT REFERENCES users(id),
    appointment_date DATE NOT NULL,
    appointment_time TIME NOT NULL,
    reason TEXT,
    status VARCHAR(30) DEFAULT 'scheduled'
        CHECK (status IN ('scheduled', 'confirmed', 'completed', 'cancelled', 'no_show')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 5. MEDICAL RECORDS
CREATE TABLE IF NOT EXISTS medical_records (
    id BIGSERIAL PRIMARY KEY,
    pet_id BIGINT NOT NULL REFERENCES pets(id),
    appointment_id BIGINT REFERENCES appointments(id),
    veterinarian_id BIGINT NOT NULL REFERENCES users(id),
    symptoms TEXT,
    diagnosis TEXT,
    treatment TEXT,
    weight DECIMAL(6,2),
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 6. PRESCRIPTIONS
CREATE TABLE IF NOT EXISTS prescriptions (
    id BIGSERIAL PRIMARY KEY,
    medical_record_id BIGINT NOT NULL REFERENCES medical_records(id),
    veterinarian_id BIGINT NOT NULL REFERENCES users(id),
    prescribed_date DATE DEFAULT CURRENT_DATE,
    instructions TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 7. PRESCRIPTION ITEMS
CREATE TABLE IF NOT EXISTS prescription_items (
    id BIGSERIAL PRIMARY KEY,
    prescription_id BIGINT NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    medicine_name VARCHAR(150) NOT NULL,
    dosage VARCHAR(100),
    frequency VARCHAR(100),
    duration VARCHAR(100),
    instructions TEXT
);

-- 8. VACCINATIONS
CREATE TABLE IF NOT EXISTS vaccinations (
    id BIGSERIAL PRIMARY KEY,
    pet_id BIGINT NOT NULL REFERENCES pets(id),
    veterinarian_id BIGINT REFERENCES users(id),
    vaccine_name VARCHAR(150) NOT NULL,
    vaccination_date DATE NOT NULL,
    next_due_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 9. INVOICES
CREATE TABLE IF NOT EXISTS invoices (
    id BIGSERIAL PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES owners(id),
    pet_id BIGINT REFERENCES pets(id),
    appointment_id BIGINT REFERENCES appointments(id),
    invoice_number VARCHAR(50) UNIQUE NOT NULL,
    total_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    status VARCHAR(30) DEFAULT 'unpaid'
        CHECK (status IN ('unpaid', 'partially_paid', 'paid', 'cancelled')),
    invoice_date DATE DEFAULT CURRENT_DATE,
    due_date DATE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 10. INVOICE ITEMS
CREATE TABLE IF NOT EXISTS invoice_items (
    id BIGSERIAL PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES invoices(id) ON DELETE CASCADE,
    description VARCHAR(255) NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    unit_price DECIMAL(12,2) NOT NULL,
    total_price DECIMAL(12,2) NOT NULL
);

-- 11. PAYMENTS
CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    invoice_id BIGINT NOT NULL REFERENCES invoices(id),
    received_by BIGINT REFERENCES users(id),
    amount DECIMAL(12,2) NOT NULL,
    payment_method VARCHAR(30)
        CHECK (payment_method IN ('cash', 'card', 'bank_transfer', 'online')),
    transaction_reference VARCHAR(150),
    payment_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    notes TEXT
);

-- 12. STAFF DETAILS
CREATE TABLE IF NOT EXISTS staff_profiles (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    specialization VARCHAR(150),
    qualification TEXT,
    joining_date DATE,
    salary DECIMAL(12,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 13. AI CONSULTATION SUGGESTIONS
CREATE TABLE IF NOT EXISTS ai_suggestions (
    id BIGSERIAL PRIMARY KEY,
    medical_record_id BIGINT NOT NULL REFERENCES medical_records(id),
    suggested_conditions TEXT,
    suggested_treatments TEXT,
    suggested_medicines TEXT,
    ai_model VARCHAR(100),
    veterinarian_decision VARCHAR(20)
        CHECK (veterinarian_decision IN ('accepted', 'rejected', 'modified', 'pending')),
    veterinarian_notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 14. VACCINATION REMINDERS
CREATE TABLE IF NOT EXISTS vaccination_reminders (
    id BIGSERIAL PRIMARY KEY,
    vaccination_id BIGINT NOT NULL REFERENCES vaccinations(id) ON DELETE CASCADE,
    reminder_date DATE NOT NULL,
    status VARCHAR(20) DEFAULT 'pending'
        CHECK (status IN ('pending', 'sent', 'completed', 'cancelled')),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);



-- Compatibility / soft-delete columns used by the API routes.
-- Safe to run on both fresh and existing databases.
ALTER TABLE owners ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS species_details TEXT;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS animal_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS health_history TEXT;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS registration_symptoms TEXT;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS registration_diagnosis TEXT;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS registration_treatment TEXT;
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'pets_animal_count_positive'
          AND conrelid = 'pets'::regclass
    ) THEN
        ALTER TABLE pets
            ADD CONSTRAINT pets_animal_count_positive CHECK (animal_count > 0);
    END IF;
END $$;
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE medical_records ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE prescriptions ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE prescription_items ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE vaccinations ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE vaccination_reminders ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE invoice_items ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE payments ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE staff_profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE ai_suggestions ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
