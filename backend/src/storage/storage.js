import fs from 'node:fs/promises';
import path from 'node:path';

/**
 * Rutas y límites del almacenamiento local de VIGILA.
 * Los archivos se guardan fuera de Git y nunca se construyen con el nombre
 * original enviado por el usuario.
 *
 * @typedef {{
 *   root: string,
 *   recordingsDir: string,
 *   thumbnailsDir: string,
 *   tempDir: string,
 *   maxUploadBytes: number,
 * }} StorageConfig
 */

/**
 * @param {{ storageRoot: string, maxUploadBytes: number }} config
 * @returns {StorageConfig}
 */
export function createStorage(config) {
  const root = path.resolve(config.storageRoot);

  return {
    root,
    recordingsDir: path.join(root, 'recordings'),
    thumbnailsDir: path.join(root, 'thumbnails'),
    tempDir: path.join(root, 'tmp'),
    maxUploadBytes: config.maxUploadBytes,
  };
}

/**
 * Crea las carpetas de trabajo si no existen. Es seguro llamarla en cada
 * solicitud: fs.mkdir con recursive no falla si ya existen.
 *
 * @param {StorageConfig} storage
 * @returns {Promise<void>}
 */
export async function ensureStorageDirs(storage) {
  await Promise.all([
    fs.mkdir(storage.recordingsDir, { recursive: true }),
    fs.mkdir(storage.thumbnailsDir, { recursive: true }),
    fs.mkdir(storage.tempDir, { recursive: true }),
  ]);
}

/**
 * Elimina subidas temporales antiguas dejadas por un cierre inesperado.
 * Solo toca archivos con prefijo "upload-" dentro de storage/tmp.
 *
 * @param {StorageConfig} storage
 * @param {{ olderThanMs?: number, now?: number }} [options]
 * @returns {Promise<{ removed: number, kept: number }>}
 */
export async function cleanupTempUploads(storage, { olderThanMs = 60 * 60 * 1000, now = Date.now() } = {}) {
  await fs.mkdir(storage.tempDir, { recursive: true });
  const entries = await fs.readdir(storage.tempDir, { withFileTypes: true });
  let removed = 0;
  let kept = 0;

  for (const entry of entries) {
    if (!entry.isFile() || !entry.name.startsWith('upload-')) {
      continue;
    }

    const filePath = path.join(storage.tempDir, entry.name);

    try {
      const stats = await fs.stat(filePath);

      if (now - stats.mtimeMs >= olderThanMs) {
        await fs.unlink(filePath);
        removed += 1;
      } else {
        kept += 1;
      }
    } catch (error) {
      if (error.code !== 'ENOENT') {
        throw error;
      }
    }
  }

  return { removed, kept };
}

/**
 * Resuelve una ruta relativa dentro de un directorio base e impide cualquier
 * salida del mismo (path traversal). Rechaza rutas absolutas y segmentos "..".
 *
 * @param {string} baseDir
 * @param {string} relativePath
 * @returns {string} Ruta absoluta validada.
 */
export function resolveWithin(baseDir, relativePath) {
  if (typeof relativePath !== 'string' || relativePath.trim() === '') {
    throw new Error('La ruta relativa está vacía.');
  }

  if (relativePath.includes('\0')) {
    throw new Error('La ruta relativa contiene caracteres nulos.');
  }

  if (path.isAbsolute(relativePath)) {
    throw new Error('La ruta relativa no puede ser absoluta.');
  }

  const base = path.resolve(baseDir);
  const target = path.resolve(base, relativePath);
  const relative = path.relative(base, target);

  if (relative === '' || relative.startsWith('..') || path.isAbsolute(relative)) {
    throw new Error('La ruta relativa sale del directorio permitido.');
  }

  return target;
}

/**
 * Elimina un archivo sin fallar si ya no existe.
 *
 * @param {string | null | undefined} filePath
 * @returns {Promise<boolean>} true si se eliminó algo.
 */
export async function removeFileQuietly(filePath) {
  if (!filePath) {
    return false;
  }

  try {
    await fs.unlink(filePath);
    return true;
  } catch (error) {
    if (error.code === 'ENOENT') {
      return false;
    }

    throw error;
  }
}

/**
 * Mueve un archivo dentro del mismo volumen. Si el sistema no permite rename
 * entre dispositivos, copia y elimina el origen.
 *
 * @param {string} source
 * @param {string} destination
 * @returns {Promise<void>}
 */
export async function moveFile(source, destination) {
  try {
    await fs.rename(source, destination);
  } catch (error) {
    if (error.code !== 'EXDEV') {
      throw error;
    }

    await fs.copyFile(source, destination);
    await fs.unlink(source);
  }
}

/**
 * Reúne información real del almacenamiento: archivos de grabación, espacio
 * libre y espacio total del volumen.
 *
 * @param {StorageConfig} storage
 * @returns {Promise<{
 *   recordingsCount: number,
 *   recordingsSizeBytes: number,
 *   availableBytes: number | null,
 *   totalBytes: number | null,
 *   writable: boolean,
 * }>}
 */
export async function getStorageStats(storage) {
  await ensureStorageDirs(storage);

  const entries = await fs.readdir(storage.recordingsDir, { withFileTypes: true });
  let recordingsCount = 0;
  let recordingsSizeBytes = 0;

  await Promise.all(
    entries
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map(async (entry) => {
        try {
          const stats = await fs.stat(path.join(storage.recordingsDir, entry.name));
          recordingsCount += 1;
          recordingsSizeBytes += stats.size;
        } catch {
          // Un archivo puede desaparecer entre readdir y stat: no invalida la métrica.
        }
      }),
  );

  let availableBytes = null;
  let totalBytes = null;

  try {
    const stats = await fs.statfs(storage.root);
    const blockSize = Number(stats.bsize);
    availableBytes = Number(stats.bavail) * blockSize;
    totalBytes = Number(stats.blocks) * blockSize;
  } catch {
    // statfs no está disponible en todos los sistemas de archivos.
  }

  let writable = false;

  try {
    await fs.access(storage.root, fs.constants.W_OK);
    writable = true;
  } catch {
    writable = false;
  }

  return {
    recordingsCount,
    recordingsSizeBytes,
    availableBytes,
    totalBytes,
    writable,
  };
}
