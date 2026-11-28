import { useState } from 'react';
import { LockKeyhole, LogIn, ShieldCheck } from 'lucide-react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import { HOME_ROUTE } from '../config/navigation.js';
import { useAuth } from '../context/AuthContext.jsx';
import { roleLabel } from '../utils/roles.js';

/**
 * Pantalla de inicio de sesión. No contiene credenciales de ejemplo.
 */
export default function LoginPage() {
  const { status, user, message, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const redirectTo = location.state?.from && location.state.from !== '/login'
    ? location.state.from
    : HOME_ROUTE;

  if (status === 'authenticated') {
    return <Navigate to={redirectTo} replace />;
  }

  /**
   * @param {import('react').FormEvent<HTMLFormElement>} event
   */
  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    try {
      await login({ email: email.trim(), password });
      navigate(redirectTo, { replace: true });
    } catch (requestError) {
      setError(requestError.message ?? 'No se pudo iniciar sesión.');
      setSubmitting(false);
    }
  }

  return (
    <main className="login-page">
      <section className="login-card" aria-labelledby="login-title">
        <div className="login-card__brand">
          <span className="brand__mark" aria-hidden="true">
            V
          </span>
          <div>
            <p className="login-card__eyebrow">Sistema de videovigilancia</p>
            <h1 id="login-title" className="login-card__title">
              VIGILA
            </h1>
          </div>
        </div>

        <p className="login-card__description">
          Acceso restringido al personal autorizado. Las cámaras son simuladas y las
          grabaciones son archivos locales de prueba; no hay transmisión en directo.
        </p>

        {message ? (
          <p className="inline-alert inline-alert--warning" role="status">
            {message}
          </p>
        ) : null}

        {error ? (
          <p className="inline-alert inline-alert--danger" role="alert">
            {error}
          </p>
        ) : null}

        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="field__label" htmlFor="login-email">
              Correo electrónico
            </label>
            <input
              id="login-email"
              className="input"
              type="email"
              autoComplete="username"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <div className="field">
            <label className="field__label" htmlFor="login-password">
              Contraseña
            </label>
            <input
              id="login-password"
              className="input"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              disabled={submitting}
            />
          </div>

          <button
            type="submit"
            className="button button--primary login-card__submit"
            disabled={submitting || email.trim() === '' || password === ''}
          >
            <LogIn size={16} aria-hidden="true" />
            {submitting ? 'Verificando…' : 'Iniciar sesión'}
          </button>
        </form>

        <ul className="login-card__notes">
          <li>
            <LockKeyhole size={14} aria-hidden="true" />
            Sesión en cookie HttpOnly con expiración y revocación.
          </li>
          <li>
            <ShieldCheck size={14} aria-hidden="true" />
            Protección CSRF y límite de intentos fallidos.
          </li>
        </ul>

        {user ? (
          <p className="login-card__session">
            Sesión activa como {user.name} · {roleLabel(user.role)}
          </p>
        ) : null}
      </section>
    </main>
  );
}
