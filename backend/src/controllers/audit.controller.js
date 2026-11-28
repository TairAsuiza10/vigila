import { validationError } from '../errors/app-error.js';
import { parseAuditQuery } from '../validators/audit.validator.js';
import { listAudit } from '../repositories/audit.repository.js';

/**
 * GET /api/audit
 * Solo accesible para administradores.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listAuditHandler(req, res) {
  const { value, errors } = parseAuditQuery(req.query);

  if (errors.length > 0) {
    throw validationError(errors);
  }

  const { entries, meta } = await listAudit(req.app.locals.pool, value);
  res.status(200).json({ data: entries, meta });
}
