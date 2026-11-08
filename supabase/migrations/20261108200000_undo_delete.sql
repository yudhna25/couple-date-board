-- Undo delete: a deleted date stays restorable for 5 minutes before it is removed for good.
ALTER TABLE dates ADD COLUMN IF NOT EXISTS deleted_at timestamptz;
ALTER TABLE dates ADD COLUMN IF NOT EXISTS deleted_by text CHECK (deleted_by IN ('partner_a', 'partner_b'));
CREATE INDEX IF NOT EXISTS dates_deleted_at_idx ON dates (deleted_at) WHERE deleted_at IS NOT NULL;
