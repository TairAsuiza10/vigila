/**
 * Validación del archivo de video recibido.
 * El tipo se comprueba por extensión y por firma binaria (magic bytes), no por
 * el Content-Type declarado por el navegador. Funciones puras y testeables.
 */

export const ALLOWED_VIDEO_EXTENSIONS = ['mp4', 'm4v', 'mov', 'webm', 'mkv', 'avi'];

const EXTENSION_INFO = {
  mp4: { container: 'isobmff', mimeType: 'video/mp4' },
  m4v: { container: 'isobmff', mimeType: 'video/x-m4v' },
  mov: { container: 'isobmff', mimeType: 'video/quicktime' },
  webm: { container: 'matroska', mimeType: 'video/webm' },
  mkv: { container: 'matroska', mimeType: 'video/x-matroska' },
  avi: { container: 'avi', mimeType: 'video/x-msvideo' },
};

/** Formatos que un navegador moderno puede reproducir sin conversión. */
export const BROWSER_VIDEO_FORMATS = ['mp4', 'm4v', 'webm'];

/** Códecs de video que se consideran compatibles con HTML5. */
export const BROWSER_VIDEO_CODECS = ['h264', 'vp8', 'vp9', 'av1'];

/**
 * Devuelve la extensión en minúsculas del nombre original, o cadena vacía.
 *
 * @param {string} fileName
 * @returns {string}
 */
export function getFileExtension(fileName) {
  if (typeof fileName !== 'string') {
    return '';
  }

  const clean = fileName.trim();
  const dot = clean.lastIndexOf('.');

  if (dot <= 0 || dot === clean.length - 1) {
    return '';
  }

  return clean.slice(dot + 1).toLowerCase();
}

/**
 * Detecta el contenedor a partir de los primeros bytes del archivo.
 *
 * @param {Buffer | Uint8Array | null | undefined} header
 * @returns {'isobmff' | 'matroska' | 'avi' | 'mpeg' | null}
 */
export function detectContainer(header) {
  if (!header || header.length < 12) {
    return null;
  }

  const buffer = Buffer.from(header);
  const ascii = buffer.toString('latin1');

  if (ascii.slice(0, 4) === 'RIFF' && ascii.slice(8, 12) === 'AVI ') {
    return 'avi';
  }

  if (buffer[0] === 0x1a && buffer[1] === 0x45 && buffer[2] === 0xdf && buffer[3] === 0xa3) {
    return 'matroska';
  }

  // Contenedores ISO Base Media (MP4, M4V y QuickTime): caja "ftyp" o similar.
  const atom = ascii.slice(4, 8);
  if (['ftyp', 'moov', 'mdat', 'wide', 'free'].includes(atom)) {
    return 'isobmff';
  }

  if (buffer[0] === 0x00 && buffer[1] === 0x00 && buffer[2] === 0x01) {
    if (buffer[3] === 0xba || buffer[3] === 0xb3) {
      return 'mpeg';
    }
  }

  return null;
}

/**
 * Valida extensión, tamaño y contenido de un video antes de procesarlo.
 *
 * @param {{
 *   originalName: unknown,
 *   sizeBytes: unknown,
 *   header: Buffer | Uint8Array | null,
 *   maxBytes: number,
 * }} input
 * @returns {{
 *   value: { extension: string, container: string, mimeType: string } | null,
 *   error: { code: string, message: string } | null,
 * }}
 */
export function validateVideoFile({ originalName, sizeBytes, header, maxBytes }) {
  if (typeof originalName !== 'string' || originalName.trim() === '') {
    return {
      value: null,
      error: { code: 'VIDEO_NAME_REQUIRED', message: 'El archivo no tiene un nombre válido.' },
    };
  }

  const extension = getFileExtension(originalName);
  const info = EXTENSION_INFO[extension];

  if (!info) {
    return {
      value: null,
      error: {
        code: 'UNSUPPORTED_VIDEO_FORMAT',
        message: `Formato no permitido. Usa uno de estos: ${ALLOWED_VIDEO_EXTENSIONS.join(', ')}.`,
      },
    };
  }

  if (typeof sizeBytes !== 'number' || !Number.isFinite(sizeBytes) || sizeBytes <= 0) {
    return {
      value: null,
      error: { code: 'EMPTY_VIDEO', message: 'El archivo de video está vacío.' },
    };
  }

  if (sizeBytes > maxBytes) {
    return {
      value: null,
      error: {
        code: 'VIDEO_TOO_LARGE',
        message: `El video supera el tamaño máximo permitido (${Math.floor(maxBytes / (1024 * 1024))} MB).`,
      },
    };
  }

  const container = detectContainer(header);

  if (container !== info.container) {
    return {
      value: null,
      error: {
        code: 'INVALID_VIDEO_CONTENT',
        message: 'El contenido del archivo no corresponde a su extensión de video.',
      },
    };
  }

  return {
    value: { extension, container, mimeType: info.mimeType },
    error: null,
  };
}
