import StatusCard from './components/StatusCard.jsx';
import { useBackendHealth } from './hooks/useBackendHealth.js';

export default function App() {
  const { status, data, error, latencyMs, checkedAt, check } = useBackendHealth();

  return (
    <div className="app">
      <header className="app__header">
        <p className="app__eyebrow">SENATI · Proyecto académico</p>
        <h1 className="app__title">VIGILA</h1>
        <p className="app__subtitle">
          Sistema de Gestión y Videovigilancia con Arquitectura Escalable en la Nube
        </p>
      </header>

      <main className="app__main">
        <StatusCard
          status={status}
          data={data}
          error={error}
          latencyMs={latencyMs}
          checkedAt={checkedAt}
          onRetry={check}
        />
      </main>

      <footer className="app__footer">
        <span>Frontend · React + Vite · Puerto 5173</span>
        <span>Backend · Express · Puerto 3000</span>
      </footer>
    </div>
  );
}
