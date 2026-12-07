ALTER TABLE pets ADD COLUMN IF NOT EXISTS species_details TEXT;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS animal_count INTEGER NOT NULL DEFAULT 1;
ALTER TABLE pets ADD COLUMN IF NOT EXISTS health_history TEXT;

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
