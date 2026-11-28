import { spawn } from 'node:child_process';
import { getStorageStats } from '../storage/storage.js';

const DEFAULT_TIMEOUT_MS = 30_000;
const VERSION_TIMEOUT_MS = 5_000;
const MAX_OUTPUT_BYTES = 1024 * 1024;

/**
 * Ejecuta un proceso sin shell y sin interpolar datos de usuario.
 * FFmpeg y FFprobe reciben sus argumentos como arreglo, de modo que un nombre
 * de archivo nunca se interpreta como comando.
 *
 * @param {string} command
 * @param {string[]} args
 * @param {{ timeoutMs?: number }} [options]
 * @returns {Promise<{ stdout: string, stderr: string }>}
 */
export function runCommand(command, args, { timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    let child;

    try {
      child = spawn(command, args, {
        shell: false,
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      });
    } catch (error) {
      reject(error);
      return;
    }

    let stdout = '';
    let stderr = '';
    let finished = false;
    let timedOut = false;

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeoutMs);

    timer.unref?.();

    child.stdout?.on('data', (chunk) => {
      if (stdout.length < MAX_OUTPUT_BYTES) {
        stdout += chunk.toString('utf8');
      }
    });

    child.stderr?.on('data', (chunk) => {
      if (stderr.length < MAX_OUTPUT_BYTES) {
        stderr += chunk.toString('utf8');
      }
    });

    child.on('error', (error) => {
      if (finished) {
        return;
      }

      finished = true;
      clearTimeout(timer);

      if (error.code === 'ENOENT') {
        const toolError = new Error(`No se encontró la herramienta "${command}".`);
        toolError.code = 'TOOL_NOT_FOUND';
        toolError.tool = command;
        reject(toolError);
        return;
      }

      reject(error);
    });

    child.on('close', (code) => {
      if (finished) {
        return;
      }

      finished = true;
      clearTimeout(timer);

      if (timedOut) {
        const timeoutError = new Error(`"${command}" excedió el tiempo máximo de ejecución.`);
        timeoutError.code = 'PROCESS_TIMEOUT';
        reject(timeoutError);
        return;
      }

      if (code === 0) {
        resolve({ stdout, stderr });
        return;
      }

      const processError = new Error(`"${command}" terminó con código ${code}.`);
      processError.code = 'PROCESS_FAILED';
      processError.exitCode = code;
      processError.stderr = stderr.slice(-4000);
      reject(processError);
    });
  });
}

/**
 * Comprueba si una herramienta responde y devuelve su versión.
 *
 * @param {string} command
 * @returns {Promise<{ available: boolean, version: string | null }>}
 */
export async function checkTool(command) {
  try {
    const { stdout } = await runCommand(command, ['-version'], { timeoutMs: VERSION_TIMEOUT_MS });
    const firstLine = stdout.split(/\r?\n/, 1)[0] ?? '';
    const match = /version\s+([^\s]+)/i.exec(firstLine);

    return {
      available: true,
      version: match?.[1] ?? (firstLine.slice(0, 80) || null),
    };
  } catch {
    return { available: false, version: null };
  }
}

/**
 * Lee los metadatos reales del video con FFprobe.
 *
 * @param {string} filePath
 * @param {string} ffprobePath
 * @returns {Promise<{
 *   durationSeconds: number | null,
 *   width: number | null,
 *   height: number | null,
 *   codec: string | null,
 *   formatName: string | null,
 * }>}
 */
export async function probeVideo(filePath, ffprobePath) {
  const { stdout } = await runCommand(ffprobePath, [
    '-v',
    'error',
    '-print_format',
    'json',
    '-show_format',
    '-show_streams',
    filePath,
  ]);

  let payload;

  try {
    payload = JSON.parse(stdout);
  } catch {
    const parseError = new Error('FFprobe devolvió una respuesta que no es JSON.');
    parseError.code = 'INVALID_PROBE_OUTPUT';
    throw parseError;
  }

  const streams = Array.isArray(payload?.streams) ? payload.streams : [];
  const video = streams.find((stream) => stream?.codec_type === 'video');

  if (!video) {
    const noVideoError = new Error('El archivo no contiene una pista de video.');
    noVideoError.code = 'NO_VIDEO_STREAM';
    throw noVideoError;
  }

  const duration = Number(payload?.format?.duration ?? video.duration);
  const width = Number(video.width);
  const height = Number(video.height);

  return {
    durationSeconds: Number.isFinite(duration) && duration >= 0 ? duration : null,
    width: Number.isInteger(width) && width > 0 ? width : null,
    height: Number.isInteger(height) && height > 0 ? height : null,
    codec: typeof video.codec_name === 'string' ? video.codec_name : null,
    formatName: typeof payload?.format?.format_name === 'string' ? payload.format.format_name : null,
  };
}

/**
 * Genera una miniatura JPEG de 320 px de ancho.
 *
 * @param {string} inputPath
 * @param {string} outputPath
 * @param {string} ffmpegPath
 * @param {number} [atSeconds]
 * @returns {Promise<void>}
 */
export async function createThumbnail(inputPath, outputPath, ffmpegPath, atSeconds = 1) {
  const safeSecond = Number.isFinite(atSeconds) && atSeconds >= 0 ? atSeconds : 1;

  await runCommand(ffmpegPath, [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-ss',
    String(Math.max(0, safeSecond)),
    '-i',
    inputPath,
    '-frames:v',
    '1',
    '-vf',
    'scale=320:-2',
    '-q:v',
    '4',
    outputPath,
  ]);
}

/**
 * Convierte un video a MP4 (H.264/AAC) para que el navegador pueda reproducirlo.
 *
 * @param {string} inputPath
 * @param {string} outputPath
 * @param {string} ffmpegPath
 * @returns {Promise<void>}
 */
export async function transcodeToMp4(inputPath, outputPath, ffmpegPath) {
  await runCommand(
    ffmpegPath,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-y',
      '-i',
      inputPath,
      '-map',
      '0:v:0',
      '-map',
      '0:a?',
      '-c:v',
      'libx264',
      '-preset',
      'veryfast',
      '-crf',
      '23',
      '-c:a',
      'aac',
      '-b:a',
      '128k',
      '-movflags',
      '+faststart',
      outputPath,
    ],
    { timeoutMs: 10 * 60 * 1000 },
  );
}

/**
 * Estado real de FFmpeg, FFprobe y del almacenamiento local.
 *
 * @param {import('../storage/storage.js').StorageConfig} storage
 * @param {{ ffmpegPath: string, ffprobePath: string }} tools
 * @returns {Promise<{
 *   status: 'ok' | 'degraded',
 *   media: {
 *     ffmpeg: { available: boolean, version: string | null },
 *     ffprobe: { available: boolean, version: string | null },
 *   },
 *   storage: {
 *     recordingsCount: number,
 *     recordingsSizeBytes: number,
 *     availableBytes: number | null,
 *     totalBytes: number | null,
 *     writable: boolean,
 *   },
 *   checkedAt: string,
 * }>}
 */
export async function getMediaHealth(storage, tools) {
  const [ffmpeg, ffprobe, storageStats] = await Promise.all([
    checkTool(tools.ffmpegPath),
    checkTool(tools.ffprobePath),
    getStorageStats(storage),
  ]);

  return {
    status: ffmpeg.available && ffprobe.available && storageStats.writable ? 'ok' : 'degraded',
    media: { ffmpeg, ffprobe },
    storage: storageStats,
    checkedAt: new Date().toISOString(),
  };
}
