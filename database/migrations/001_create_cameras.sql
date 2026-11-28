-- 001_create_cameras.sql
-- Registro de cámaras simuladas. No representa conectividad ni transmisión real.

CREATE TABLE IF NOT EXISTS cameras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL,
  location varchar(160) NOT NULL,
  description text,
  status varchar(16) NOT NULL DEFAULT 'disabled',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT cameras_status_check CHECK (status IN ('enabled', 'disabled')),
  CONSTRAINT cameras_name_not_blank CHECK (length(btrim(name)) > 0),
  CONSTRAINT cameras_location_not_blank CHECK (length(btrim(location)) > 0),
  CONSTRAINT cameras_name_length CHECK (char_length(name) <= 120),
  CONSTRAINT cameras_location_length CHECK (char_length(location) <= 160),
  CONSTRAINT cameras_description_length CHECK (description IS NULL OR char_length(description) <= 500)
);

-- El nombre no distingue mayúsculas ni espacios al final.
CREATE UNIQUE INDEX IF NOT EXISTS cameras_name_unique ON cameras (lower(btrim(name)));

-- Apoya el filtro por estado y el orden del listado.
CREATE INDEX IF NOT EXISTS cameras_status_idx ON cameras (status);
CREATE INDEX IF NOT EXISTS cameras_created_at_idx ON cameras (created_at DESC);

COMMENT ON TABLE cameras IS 'Registro administrativo de cámaras simuladas de VIGILA';
COMMENT ON COLUMN cameras.status IS 'Estado administrativo (enabled/disabled); no indica conectividad';
