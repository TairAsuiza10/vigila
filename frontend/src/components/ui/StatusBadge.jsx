/**
 * Etiqueta compacta de estado.
 *
 * @param {{
 *   tone?: 'neutral' | 'success' | 'danger' | 'warning',
 *   children: import('react').ReactNode,
 * }} props
 */
export default function StatusBadge({ tone = 'neutral', children }) {
  return <span className={`status-badge status-badge--${tone}`}>{children}</span>;
}
