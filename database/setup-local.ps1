# ============================================================
# VIGILA · configuración local de PostgreSQL
# Crea el rol de aplicación, las bases de datos vigila y vigila_test,
# y escribe backend/.env con una contraseña aleatoria.
#
# La contraseña administrativa se solicita de forma interactiva y no se
# muestra, no se guarda en el historial ni se imprime en pantalla.
# ============================================================

[CmdletBinding()]
param(
  [string]$DatabaseHost = '127.0.0.1',
  [int]$DatabasePort = 5433,
  [string]$AdminUser = 'postgres',
  [string]$AppUser = 'vigila_app',
  [string]$DatabaseName = 'vigila',
  [string]$TestDatabaseName = 'vigila_test',
  [switch]$Force
)

$ErrorActionPreference = 'Stop'

$logPath = Join-Path $PSScriptRoot 'setup-local.log'

function Write-SetupLog {
  param([string]$Message)
  $line = "$(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') | $Message"
  Add-Content -Path $logPath -Value $line -Encoding utf8
  Write-Host $Message
}

trap {
  Write-SetupLog "ERROR: $($_.Exception.Message)"
  Write-Host 'La configuracion no se completo. Revisa database/setup-local.log.' -ForegroundColor Red
  break
}

function Find-Psql {
  $command = Get-Command psql.exe -ErrorAction SilentlyContinue
  if ($command) { return $command.Source }

  $candidates = Get-ChildItem 'C:\Program Files\PostgreSQL' -Directory -ErrorAction SilentlyContinue |
    Sort-Object Name -Descending |
    ForEach-Object { Join-Path $_.FullName 'bin\psql.exe' }

  foreach ($candidate in $candidates) {
    if (Test-Path $candidate) { return $candidate }
  }

  throw 'No se encontró psql.exe. Instala PostgreSQL o agrega su carpeta bin al PATH.'
}

$psql = Find-Psql
$envPath = Join-Path $PSScriptRoot '..\backend\.env'

Write-SetupLog "psql encontrado: $psql"
Write-SetupLog "Destino de credenciales: $envPath"

if ((Test-Path $envPath) -and -not $Force) {
  throw "Ya existe backend/.env. Ejecuta el script con -Force para reemplazarlo."
}

# Contraseña administrativa: entrada oculta, solo en memoria.
Write-SetupLog "Solicitando la contraseña del superusuario '$AdminUser' (no se mostrará)..."
$securePassword = Read-Host "Contraseña del superusuario '$AdminUser'" -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($securePassword)
try {
  $adminPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}

# Contraseña aleatoria de la aplicación: base64url, segura en SQL y en URL.
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
  $rng.GetBytes($bytes)
} finally {
  $rng.Dispose()
}

$appPassword = [Convert]::ToBase64String($bytes).Replace('+', '-').Replace('/', '_').TrimEnd('=')

$sql = @(
  '\set ON_ERROR_STOP on',
  'DO $$',
  'BEGIN',
  "  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$AppUser') THEN",
  "    CREATE ROLE $AppUser LOGIN;",
  '  END IF;',
  'END',
  '$$;',
  "ALTER ROLE $AppUser WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 20 PASSWORD '$appPassword';",
  "SELECT 'CREATE DATABASE $DatabaseName OWNER $AppUser'",
  "WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = '$DatabaseName')",
  '\gexec',
  "SELECT 'CREATE DATABASE $TestDatabaseName OWNER $AppUser'",
  "WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = '$TestDatabaseName')",
  '\gexec',
  "REVOKE CONNECT ON DATABASE $DatabaseName FROM PUBLIC;",
  "REVOKE CONNECT ON DATABASE $TestDatabaseName FROM PUBLIC;"
)

$previousPassword = $env:PGPASSWORD
$env:PGPASSWORD = $adminPassword

try {
  Write-SetupLog "Creando el rol '$AppUser' y las bases '$DatabaseName' y '$TestDatabaseName'..."
  $sql | & $psql -h $DatabaseHost -p $DatabasePort -U $AdminUser -d postgres -v ON_ERROR_STOP=1 -f -

  if ($LASTEXITCODE -ne 0) {
    throw "psql terminó con el código $LASTEXITCODE. Revisa el mensaje anterior."
  }
} finally {
  if ($null -eq $previousPassword) {
    Remove-Item Env:PGPASSWORD -ErrorAction SilentlyContinue
  } else {
    $env:PGPASSWORD = $previousPassword
  }

  $adminPassword = $null
}

$urlPassword = [Uri]::EscapeDataString($appPassword)

$envContent = @(
  '# Generado por database/setup-local.ps1. No versionar este archivo.',
  'PORT=3000',
  'HOST=127.0.0.1',
  'NODE_ENV=development',
  '',
  "DB_HOST=$DatabaseHost",
  "DB_PORT=$DatabasePort",
  "DB_NAME=$DatabaseName",
  "DB_USER=$AppUser",
  "DB_PASSWORD=$appPassword",
  '',
  "TEST_DATABASE_URL=postgres://$AppUser`:$urlPassword@$DatabaseHost`:$DatabasePort/$TestDatabaseName"
)

Write-SetupLog "Escribiendo $envPath..."
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)
[System.IO.File]::WriteAllLines([System.IO.Path]::GetFullPath($envPath), $envContent, $utf8NoBom)

Write-SetupLog ''
Write-SetupLog "Rol '$AppUser' y bases de datos '$DatabaseName' y '$TestDatabaseName' listos."
Write-SetupLog 'Credenciales guardadas en backend/.env (excluido de Git).'
Write-SetupLog 'Siguiente paso: cd backend; npm run db:migrate'
