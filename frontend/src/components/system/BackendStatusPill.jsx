import { NavLink } from 'react-router';
import { Loader2, Wifi, WifiOff } from 'lucide-react';
import { useBackendStatus } from '../../context/BackendStatusContext.jsx';
import { ROUTES } from '../../config/navigation.js';
import { formatTimestamp } from '../../utils/format.js';

const STATES = {
  loading: { label: 'Comprobando backend', tone: 'warning', Icon: Loader2 },
  online: { label: 'Backend conectado', tone: 'success', Icon: Wifi },
  offline: { label: 'Backend sin conexión', tone: 'danger', Icon: WifiOff },
};

/**
 * Indicador compacto del estado real del backend, dentro de la barra superior.
 * Enlaza a Configuración, donde se muestra el detalle técnico.
 */
export default function BackendStatusPill() {
  const { status, checkedAt } = useBackendStatus();
  const { label, tone, Icon } = STATES[status];

  const checkedText = checkedAt
    ? ` Última comprobación: ${formatTimestamp(checkedAt)}.`
    : '';

  return (
    <span className="backend-pill__live" aria-live="polite">
      <NavLink
        to={ROUTES.settings}
        className={`backend-pill backend-pill--${tone}`}
        title={`${label}.${checkedText} Ver el estado técnico en Configuración.`}
      >
        <Icon size={14} aria-hidden="true" className={status === 'loading' ? 'spin' : undefined} />
        <span>{label}</span>
      </NavLink>
    </span>
  );
}
