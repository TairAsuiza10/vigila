-- 002_create_recordings.sql
-- Grabaciones locales de prueba asociadas a cámaras simuladas.
-- No representa transmisión en directo ni captura de dispositivos físicos.

CREATE TABLE IF NOT EXISTS recordings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  camera_id uuid NOT NULL,
  title varchar(180) NOT NULL,
  original_name varchar(255) NOT NULL,
  storage_path varchar(500) NOT NULL,
  thumbnail_path varchar(500),
  format varchar(16) NOT NULL,
  mime_type varchar(64) NOT NULL,
  size_bytes bigint NOT NULL,
  duration_seconds numeric(10, 3),
  width integer,
  height integer,
  status varchar(16) NOT NULL DEFAULT 'processing',
  error_message text,
  recorded_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT recordings_camera_fk
    FOREIGN KEY (camera_id) REFERENCES cameras (id) ON DELETE RESTRICT,
  CONSTRAINT recordings_status_check
    CHECK (status IN ('processing', 'ready', 'failed')),
  CONSTRAINT recordings_title_not_blank
    CHECK (length(btrim(title)) > 0),
  CONSTRAINT recordings_title_length
    CHECK (char_length(title) <= 180),
  CONSTRAINT recordings_original_name_not_blank
    CHECK (length(btrim(original_name)) > 0),
  CONSTRAINT recordings_original_name_length
    CHECK (char_length(original_name) <= 255),
  CONSTRAINT recordings_storage_path_not_blank
    CHECK (length(btrim(storage_path)) > 0),
  CONSTRAINT recordings_format_check
    CHECK (format ~ '^[a-z0-9]{1,16}$'),
  CONSTRAINT recordings_size_positive
    CHECK (size_bytes > 0),
  CONSTRAINT recordings_duration_not_negative
    CHECK (duration_seconds IS NULL OR duration_seconds >= 0),
  CONSTRAINT recordings_dimensions_positive
    CHECK (
      (width IS NULL AND height IS NULL)
      OR (width > 0 AND height > 0)
    ),
  CONSTRAINT recordings_error_message_length
    CHECK (error_message IS NULL OR char_length(error_message) <= 1000)
);

-- Una ruta interna no puede repetirse: cada archivo pertenece a una sola grabación.
CREATE UNIQUE INDEX IF NOT EXISTS recordings_storage_path_unique
  ON recordings (storage_path);
CREATE UNIQUE INDEX IF NOT EXISTS recordings_thumbnail_path_unique
  ON recordings (thumbnail_path)
  WHERE thumbnail_path IS NOT NULL;

-- Apoyan los filtros por cámara y fecha, el estado de procesamiento y el listado.
CREATE INDEX IF NOT EXISTS recordings_camera_recorded_at_idx
  ON recordings (camera_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS recordings_recorded_at_idx
  ON recordings (recorded_at DESC);
CREATE INDEX IF NOT EXISTS recordings_status_idx
  ON recordings (status);
CREATE INDEX IF NOT EXISTS recordings_created_at_idx
  ON recordings (created_at DESC);

COMMENT ON TABLE recordings IS 'Grabaciones locales de prueba asociadas a cámaras simuladas de VIGILA';
COMMENT ON COLUMN recordings.storage_path IS 'Ruta relativa dentro de storage/; nunca se construye con datos del usuario';
COMMENT ON COLUMN recordings.status IS 'processing mientras FFprobe/FFmpeg trabajan, ready si se puede reproducir, failed si el procesamiento falló';
COMMENT ON COLUMN recordings.recorded_at IS 'Fecha de la grabación declarada por el usuario o la fecha de importación';
