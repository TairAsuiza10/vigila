-- 004_create_events.sql
-- Incidencias registradas manualmente por el personal. No hay detección automática.

CREATE TABLE IF NOT EXISTS events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  camera_id uuid NOT NULL,
  recording_id uuid,
  title varchar(180) NOT NULL,
  description text,
  event_type varchar(32) NOT NULL,
  severity varchar(16) NOT NULL,
  status varchar(16) NOT NULL DEFAULT 'pending',
  occurred_at timestamptz NOT NULL,
  created_by uuid,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT events_camera_fk FOREIGN KEY (camera_id) REFERENCES cameras (id) ON DELETE RESTRICT,
  CONSTRAINT events_recording_fk FOREIGN KEY (recording_id) REFERENCES recordings (id) ON DELETE SET NULL,
  CONSTRAINT events_created_by_fk FOREIGN KEY (created_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT events_updated_by_fk FOREIGN KEY (updated_by) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT events_title_not_blank CHECK (length(btrim(title)) > 0),
  CONSTRAINT events_title_length CHECK (char_length(title) <= 180),
  CONSTRAINT events_description_length CHECK (description IS NULL OR char_length(description) <= 2000),
  CONSTRAINT events_type_check CHECK (event_type IN ('intrusion', 'motion', 'technical', 'maintenance', 'other')),
  CONSTRAINT events_severity_check CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  CONSTRAINT events_status_check CHECK (status IN ('pending', 'in_review', 'resolved'))
);

CREATE INDEX IF NOT EXISTS events_occurred_at_idx ON events (occurred_at DESC);
CREATE INDEX IF NOT EXISTS events_camera_occurred_at_idx ON events (camera_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS events_recording_idx ON events (recording_id);
CREATE INDEX IF NOT EXISTS events_status_idx ON events (status);
CREATE INDEX IF NOT EXISTS events_severity_idx ON events (severity);
CREATE INDEX IF NOT EXISTS events_created_at_idx ON events (created_at DESC);

COMMENT ON TABLE events IS 'Incidencias registradas manualmente y asociadas a cámaras simuladas';
COMMENT ON COLUMN events.event_type IS 'Tipo: intrusion, motion, technical, maintenance u other';
COMMENT ON COLUMN events.severity IS 'Severidad: low, medium, high o critical';
COMMENT ON COLUMN events.status IS 'Estado: pending, in_review o resolved';
