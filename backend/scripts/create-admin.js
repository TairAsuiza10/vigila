/**
 * Crea el primer administrador de VIGILA de forma interactiva.
 * No acepta contraseñas por argumento, no imprime la contraseña y se niega
 * a ejecutarse si ya existe un administrador activo.
 *
 * Uso:
 *   npm run create-admin
 *   npm run create-admin -- --email admin@ejemplo.com --name "Administrador"
 */

import process from 'node:process';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { loadEnvFile } from '../src/config/env.js';
import { createPool } from '../src/db/pool.js';
import { createFirstAdmin } from '../src/services/bootstrap.service.js';
import { validateUserCreate } from '../src/validators/user.validator.js';

/**
 * @param {string[]} args
 * @param {string} flag
 * @returns {string | undefined}
 */
function readFlag(args, flag) {
  const index = args.indexOf(flag);
  return index >= 0 ? args[index + 1] : undefined;
}

/**
 * Lee una contraseña sin mostrarla en la terminal.
 *
 * @param {string} prompt
 * @returns {Promise<string>}
 */
function readHidden(prompt) {
  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let value = '';

    stdout.write(prompt);
    stdin.resume();
    stdin.setRawMode(true);
    stdin.setEncoding('utf8');

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.off('data', onData);
    };

    const onData = (chunk) => {
      for (const char of chunk) {
        if (char === '\u0003') {
          cleanup();
          stdout.write('\n');
          reject(new Error('Operación cancelada.'));
          return;
        }

        if (char === '\r' || char === '\n') {
          cleanup();
          stdout.write('\n');
          resolve(value);
          return;
        }

        if (char === '\u007f' || char === '\b') {
          value = value.slice(0, -1);
          continue;
        }

        if (char === '\u001b') {
          continue;
        }

        value += char;
      }
    };

    stdin.on('data', onData);
  });
}

async function main() {
  loadEnvFile();

  const args = process.argv.slice(2);
  const pool = createPool();

  const rl = createInterface({ input, output });
  let email;
  let name;

  try {
    email = readFlag(args, '--email') ?? (await rl.question('Correo del administrador: '));
    name = readFlag(args, '--name') ?? (await rl.question('Nombre completo: '));
  } finally {
    rl.close();
  }

  const password = await readHidden('Contraseña (mínimo 12 caracteres, máximo 72 bytes, letras y números): ');
  const confirmation = await readHidden('Repite la contraseña: ');

  if (password !== confirmation) {
    console.error('[VIGILA] Las contraseñas no coinciden. No se creó ninguna cuenta.');
    await pool.end();
    process.exitCode = 1;
    return;
  }

  const validation = validateUserCreate({
    name,
    email,
    password,
    role: 'admin',
    active: true,
  });

  if (validation.errors.length > 0) {
    for (const detail of validation.errors) {
      console.error(`- ${detail.field}: ${detail.message}`);
    }
    await pool.end();
    process.exitCode = 1;
    return;
  }

  try {
    const user = await createFirstAdmin(pool, { name, email, password });

    console.log('[VIGILA] Administrador creado correctamente.');
    console.log(`Correo: ${user.email}`);
    console.log(`Nombre: ${user.name}`);
    console.log(`Rol: ${user.roleLabel}`);
    console.log('La contraseña no se ha guardado ni mostrado en ningún archivo.');
  } catch (error) {
    console.error(`[VIGILA] ${error.message}`);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`[VIGILA] No se pudo crear el administrador: ${error.message}`);
  process.exitCode = 1;
});
