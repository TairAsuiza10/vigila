-- 003_create_auth.sql
-- Usuarios, roles, sesiones persistentes y auditoría de VIGILA.
-- No almacena contraseñas en claro ni tokens de sesión: solo hashes.

CREATE TABLE IF NOT EXISTS roles (
  name varchar(32) PRIMARY KEY,
  label varchar(64) NOT NULL,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT roles_name_check CHECK (name IN ('admin', 'operator', 'observer')),
  CONSTRAINT roles_label_not_blank CHECK (length(btrim(label)) > 0)
);

INSERT INTO roles (name, label, description)
VALUES
  ('admin', 'Administrador', 'Acceso completo y gestión de usuarios, seguridad y auditoría.'),
  ('operator', 'Operador', 'Gestión de cámaras, grabaciones y eventos; sin administración de usuarios.'),
  ('observer', 'Observador', 'Acceso de solo lectura al dashboard, monitor, cámaras, grabaciones y eventos.')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(254) NOT NULL,
  name varchar(120) NOT NULL,
  password_hash text NOT NULL,
  role varchar(32) NOT NULL DEFAULT 'observer',
  active boolean NOT NULL DEFAULT true,
  last_login_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT users_role_fk FOREIGN KEY (role) REFERENCES roles (name) ON DELETE RESTRICT,
  CONSTRAINT users_email_not_blank CHECK (length(btrim(email)) > 0),
  CONSTRAINT users_email_format CHECK (position('@' in email) > 1),
  CONSTRAINT users_name_not_blank CHECK (length(btrim(name)) > 0),
  CONSTRAINT users_name_length CHECK (char_length(name) <= 120),
  CONSTRAINT users_password_hash_length CHECK (char_length(password_hash) >= 20)
);

-- El correo es único sin distinguir mayúsculas ni espacios extremos.
CREATE UNIQUE INDEX IF NOT EXISTS users_email_unique ON users (lower(btrim(email)));

CREATE INDEX IF NOT EXISTS users_role_active_idx ON users (role, active);
CREATE INDEX IF NOT EXISTS users_created_at_idx ON users (created_at DESC);

CREATE TABLE IF NOT EXISTS sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  token_hash char(64) NOT NULL,
  csrf_hash char(64) NOT NULL,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  user_agent varchar(255),
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE,
  CONSTRAINT sessions_token_hash_unique UNIQUE (token_hash),
  CONSTRAINT sessions_token_hash_format CHECK (token_hash ~ '^[0-9a-f]{64}$'),
  CONSTRAINT sessions_csrf_hash_format CHECK (csrf_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS sessions_user_id_idx ON sessions (user_id);
CREATE INDEX IF NOT EXISTS sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS audit_log (
  id bigserial PRIMARY KEY,
  user_id uuid,
  actor_email varchar(254),
  actor_role varchar(32),
  action varchar(80) NOT NULL,
  resource_type varchar(40) NOT NULL,
  resource_id varchar(120),
  details text,
  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT audit_log_user_fk FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE SET NULL,
  CONSTRAINT audit_log_action_not_blank CHECK (length(btrim(action)) > 0),
  CONSTRAINT audit_log_resource_type_not_blank CHECK (length(btrim(resource_type)) > 0)
);

CREATE INDEX IF NOT EXISTS audit_log_created_at_idx ON audit_log (created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_user_id_idx ON audit_log (user_id);
CREATE INDEX IF NOT EXISTS audit_log_action_idx ON audit_log (action);

COMMENT ON TABLE users IS 'Cuentas de acceso a VIGILA; el hash nunca se expone en la API';
COMMENT ON COLUMN users.role IS 'Rol único: admin, operator u observer';
COMMENT ON TABLE sessions IS 'Sesiones persistentes; solo se guarda el SHA-256 del token y del CSRF';
COMMENT ON TABLE audit_log IS 'Registro de acciones relevantes sin contraseñas ni tokens';
