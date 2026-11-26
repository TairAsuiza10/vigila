/**
 * Indicador numérico. Cuando no hay fuente de datos se muestra "—".
 *
 * @param {{
 *   label: string,
 *   value?: string,
 *   hint?: string,
 *   icon?: import('react').ComponentType<{ size?: number, 'aria-hidden'?: boolean }>,
 * }} props
 */
export default function StatCard({ label, value = '—', hint, icon: Icon }) {
  const isPlaceholder = value === '—';

  return (
    <article className="stat-card">
      <header className="stat-card__header">
        <h3 className="stat-card__label">{label}</h3>
        {Icon ? <Icon size={16} aria-hidden="true" className="stat-card__icon" /> : null}
      </header>

      <p className="stat-card__value">
        <span aria-hidden={isPlaceholder ? 'true' : undefined}>{value}</span>
        {isPlaceholder ? <span className="visually-hidden">No disponible</span> : null}
      </p>

      {hint ? <p className="stat-card__hint">{hint}</p> : null}
    </article>
  );
}
