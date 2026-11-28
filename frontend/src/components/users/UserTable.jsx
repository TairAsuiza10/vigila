import { KeyRound, Pencil, Power, PowerOff } from 'lucide-react';
import { formatTimestamp, PLACEHOLDER } from '../../utils/format.js';
import { describeUserStatus, userRoleLabel } from '../../utils/users.js';
import StatusBadge from '../ui/StatusBadge.jsx';

/**
 * Tabla de usuarios.
 *
 * @param {{
 *   users: Array<object>,
 *   currentUserId: string | null,
 *   onEdit: (user: object) => void,
 *   onToggleActive: (user: object) => void,
 *   onResetPassword: (user: object) => void,
 * }} props
 */
export default function UserTable({
  users,
  currentUserId,
  onEdit,
  onToggleActive,
  onResetPassword,
}) {
  return (
    <div className="table-wrapper">
      <table className="data-table">
        <caption className="visually-hidden">Usuarios de VIGILA</caption>
        <thead>
          <tr>
            <th scope="col">Usuario</th>
            <th scope="col">Rol</th>
            <th scope="col">Estado</th>
            <th scope="col">Último acceso</th>
            <th scope="col">Creado</th>
            <th scope="col" className="data-table__actions-header">
              Acciones
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => {
            const status = describeUserStatus(user.active);
            const isSelf = user.id === currentUserId;

            return (
              <tr key={user.id}>
                <th scope="row" className="data-table__event-title">
                  <span>
                    {user.name}
                    {isSelf ? ' (tú)' : ''}
                  </span>
                  <span className="data-table__subtitle">{user.email}</span>
                </th>
                <td>
                  <StatusBadge tone={user.role === 'admin' ? 'warning' : 'neutral'}>
                    {userRoleLabel(user.role)}
                  </StatusBadge>
                </td>
                <td>
                  <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
                </td>
                <td className="data-table__date">
                  {user.lastLoginAt ? formatTimestamp(user.lastLoginAt) : PLACEHOLDER}
                </td>
                <td className="data-table__date">{formatTimestamp(user.createdAt)}</td>
                <td>
                  <div className="table-actions">
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onEdit(user)}
                      aria-label={`Editar ${user.name}`}
                      title="Editar usuario"
                    >
                      <Pencil size={15} aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      className={`icon-button${user.active ? ' icon-button--danger' : ''}`}
                      onClick={() => onToggleActive(user)}
                      aria-label={`${user.active ? 'Desactivar' : 'Activar'} ${user.name}`}
                      title={user.active ? 'Desactivar cuenta' : 'Activar cuenta'}
                    >
                      {user.active ? (
                        <PowerOff size={15} aria-hidden="true" />
                      ) : (
                        <Power size={15} aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onResetPassword(user)}
                      aria-label={`Restablecer contraseña de ${user.name}`}
                      title="Restablecer contraseña"
                    >
                      <KeyRound size={15} aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
