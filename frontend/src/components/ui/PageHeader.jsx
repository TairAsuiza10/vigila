/**
 * Encabezado común de cada vista.
 *
 * @param {{
 *   eyebrow?: string,
 *   title: string,
 *   description?: string,
 *   badge?: import('react').ReactNode,
 * }} props
 */
export default function PageHeader({ eyebrow, title, description, badge }) {
  return (
    <header className="page-header">
      {eyebrow ? <p className="page-header__eyebrow">{eyebrow}</p> : null}

      <div className="page-header__title-row">
        <h1 className="page-header__title">{title}</h1>
        {badge}
      </div>

      {description ? <p className="page-header__description">{description}</p> : null}
    </header>
  );
}
