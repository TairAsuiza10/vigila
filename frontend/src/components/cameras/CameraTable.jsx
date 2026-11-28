import { Pencil, Trash2 } from 'lucide-react';
import { describeCameraStatus } from '../../utils/cameraForm.js';
import { formatTimestamp, PLACEHOLDER } from '../../utils/format.js';
import StatusBadge from '../ui/StatusBadge.jsx';

/**
 * Tabla de cámaras registradas.
 *
 * @param {{
 *   cameras: Array<object>,
 *   onEdit: (camera: object) => void,
 *   onDelete: (camera: object) => void,
 * }} props
 */
export default function CameraTable({ cameras, onEdit, onDelete }) {
  const canWrite = Boolean(onEdit && onDelete);

  return (
    <div className="table-wrapper">
      <table className="data-table">
        <caption className="visually-hidden">Cámaras registradas en VIGILA</caption>
        <thead>
          <tr>
            <th scope="col">Nombre</th>
            <th scope="col">Ubicación</th>
            <th scope="col">Descripción</th>
            <th scope="col">Estado</th>
            <th scope="col">Actualizada</th>
            {canWrite ? (
              <th scope="col" className="data-table__actions-header">
                Acciones
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {cameras.map((camera) => {
            const status = describeCameraStatus(camera.status);

            return (
              <tr key={camera.id}>
                <th scope="row" className="data-table__name">
                  {camera.name}
                </th>
                <td>{camera.location}</td>
                <td className="data-table__description">{camera.description ?? PLACEHOLDER}</td>
                <td>
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </td>
                <td className="data-table__date">
                  {camera.updatedAt ? (
                    <time dateTime={camera.updatedAt}>{formatTimestamp(camera.updatedAt)}</time>
                  ) : (
                    PLACEHOLDER
                  )}
                </td>
                {canWrite ? (
                  <td>
                    <div className="table-actions">
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => onEdit(camera)}
                        aria-label={`Editar ${camera.name}`}
                        title="Editar"
                      >
                        <Pencil size={15} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button--danger"
                        onClick={() => onDelete(camera)}
                        aria-label={`Eliminar ${camera.name}`}
                        title="Eliminar"
                      >
                        <Trash2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
