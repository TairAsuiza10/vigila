-- ============================================================
-- VIGILA · creación de la base de datos local y del rol de aplicación
-- Ejecutar como superusuario (postgres). No guardar contraseñas en este archivo.
--
-- Uso recomendado: .\database\setup-local.ps1
-- Alternativa manual:
--   psql -h 127.0.0.1 -p 5433 -U postgres -v app_password='...' -f database/bootstrap.sql
-- ============================================================

\set ON_ERROR_STOP on

\if :{?app_password}
\else
  \echo 'ERROR: falta la variable app_password. Ejecuta con -v app_password=...'
  \quit
\endif

-- Rol de aplicación con permisos limitados: sin superusuario, sin creación de
-- bases de datos ni de roles, y con un límite de conexiones.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'vigila_app') THEN
    CREATE ROLE vigila_app LOGIN;
  END IF;
END
$$;

ALTER ROLE vigila_app WITH
  LOGIN
  NOSUPERUSER
  NOCREATEDB
  NOCREATEROLE
  NOREPLICATION
  CONNECTION LIMIT 20
  PASSWORD :'app_password';

-- Base de datos de desarrollo y base de datos aislada para pruebas.
SELECT 'CREATE DATABASE vigila OWNER vigila_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'vigila')
\gexec

SELECT 'CREATE DATABASE vigila_test OWNER vigila_app'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'vigila_test')
\gexec

-- Solo el propietario (y los superusuarios) pueden conectarse.
REVOKE CONNECT ON DATABASE vigila FROM PUBLIC;
REVOKE CONNECT ON DATABASE vigila_test FROM PUBLIC;
