CREATE TABLE IF NOT EXISTS physician_visit_settings (
  veterinarian_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  offers_farm_visits BOOLEAN NOT NULL DEFAULT TRUE,
  service_area TEXT,
  max_distance_km NUMERIC(8, 2),
  visit_fee NUMERIC(12, 2),
  available_now BOOLEAN NOT NULL DEFAULT FALSE,
  available_now_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT physician_visit_distance_nonnegative CHECK (max_distance_km IS NULL OR max_distance_km >= 0),
  CONSTRAINT physician_visit_fee_nonnegative CHECK (visit_fee IS NULL OR visit_fee >= 0)
);

CREATE TABLE IF NOT EXISTS physician_availability (
  id SERIAL PRIMARY KEY,
  veterinarian_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week SMALLINT NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT physician_availability_time_order CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS physician_availability_lookup_idx
  ON physician_availability (veterinarian_id, day_of_week, start_time, end_time)
  WHERE is_active = TRUE;

CREATE TABLE IF NOT EXISTS visit_requests (
  id SERIAL PRIMARY KEY,
  owner_id INTEGER NOT NULL REFERENCES owners(id),
  pet_id INTEGER NOT NULL REFERENCES pets(id),
  veterinarian_id INTEGER NOT NULL REFERENCES users(id),
  visit_address TEXT NOT NULL,
  location_notes TEXT,
  latitude NUMERIC(10, 7),
  longitude NUMERIC(10, 7),
  contact_phone TEXT,
  scheduled_date DATE NOT NULL,
  scheduled_time TIME NOT NULL,
  estimated_duration_min INTEGER NOT NULL DEFAULT 60 CHECK (estimated_duration_min BETWEEN 15 AND 480),
  reason TEXT,
  urgency TEXT NOT NULL DEFAULT 'routine' CHECK (urgency IN ('routine', 'urgent', 'emergency')),
  fee_estimate NUMERIC(12, 2),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'on_the_way', 'completed', 'cancelled')),
  decline_reason TEXT,
  physician_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT visit_fee_nonnegative CHECK (fee_estimate IS NULL OR fee_estimate >= 0)
);

CREATE INDEX IF NOT EXISTS visit_requests_veterinarian_schedule_idx
  ON visit_requests (veterinarian_id, scheduled_date, scheduled_time)
  WHERE status IN ('accepted', 'on_the_way');

CREATE INDEX IF NOT EXISTS visit_requests_owner_schedule_idx
  ON visit_requests (owner_id, scheduled_date DESC, scheduled_time DESC);
