import StatusBadge from './StatusBadge.jsx';

/**
 * Vista de un módulo todavía no implementado.
 *
 * @param {{
 *   title: string,
 *   purpose: string,
 *   features?: string[],
 *   note?: string,
 *   icon?: import('react').ComponentType<{ size?: number, 'aria-hidden'?: boolean }>,
 * }} props
 */
export default function ModulePlaceholder({ title, purpose, features = [], note, icon: Icon }) {
  return (
    <section className="panel module-placeholder" aria-labelledby="module-placeholder-title">
      <header className="panel__header">
        <h2 id="module-placeholder-title" className="panel__title">
          {title}
        </h2>
        <StatusBadge tone="warning">En desarrollo</StatusBadge>
      </header>

      <div className="module-placeholder__body">
        {Icon ? <Icon size={24} aria-hidden="true" className="module-placeholder__icon" /> : null}

        <p className="module-placeholder__purpose">{purpose}</p>

        {features.length > 0 ? (
          <>
            <h3 className="module-placeholder__subtitle">Alcance previsto</h3>
            <ul className="feature-list">
              {features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </>
        ) : null}

        <p className="module-placeholder__note">
          {note ??
            'Las operaciones se habilitarán en una etapa posterior, cuando exista la integración de datos correspondiente.'}
        </p>
      </div>
    </section>
  );
}
