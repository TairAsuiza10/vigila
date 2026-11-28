import { ShieldAlert } from 'lucide-react';
import { Link } from 'react-router';
import PageHeader from '../components/ui/PageHeader.jsx';
import { HOME_ROUTE } from '../config/navigation.js';

export default function AccessDeniedPage() {
  return (
    <div className="page page--centered">
      <PageHeader
        eyebrow="Permisos"
        title="Acceso denegado"
        description="Tu rol no permite acceder a esta sección."
      />

      <section className="not-found">
        <ShieldAlert size={34} className="not-found__icon" aria-hidden="true" />
        <p className="not-found__code">403</p>
        <p className="not-found__text">
          Si necesitas esta funcionalidad, solicita a un administrador que revise tu rol.
        </p>
        <div className="not-found__actions">
          <Link className="button button--primary" to={HOME_ROUTE}>
            Volver al dashboard
          </Link>
        </div>
      </section>
    </div>
  );
}
