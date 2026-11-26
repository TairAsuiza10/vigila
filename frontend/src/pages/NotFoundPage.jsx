import { Link, useLocation } from 'react-router';
import { ArrowLeft, SearchX } from 'lucide-react';
import { HOME_ROUTE, ROUTES } from '../config/navigation.js';

export default function NotFoundPage() {
  const { pathname } = useLocation();

  return (
    <div className="page page--centered">
      <section className="not-found" aria-labelledby="not-found-title">
        <SearchX size={36} aria-hidden="true" className="not-found__icon" />

        <p className="not-found__code">Error 404</p>
        <h1 id="not-found-title" className="not-found__title">
          Página no encontrada
        </h1>
        <p className="not-found__text">
          La ruta <code>{pathname}</code> no existe en VIGILA o fue movida.
        </p>

        <div className="not-found__actions">
          <Link className="button button--primary" to={HOME_ROUTE}>
            <ArrowLeft size={15} aria-hidden="true" />
            Ir al dashboard
          </Link>
          <Link className="button" to={ROUTES.monitor}>
            Abrir monitor
          </Link>
        </div>
      </section>
    </div>
  );
}
