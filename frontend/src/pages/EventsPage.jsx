import { ListChecks } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import ModulePlaceholder from '../components/ui/ModulePlaceholder.jsx';

export default function EventsPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Registro de eventos"
        description="Historial de incidencias y actividad del sistema."
      />

      <ModulePlaceholder
        title="Módulo de eventos"
        icon={ListChecks}
        purpose="Permitirá registrar y consultar los eventos generados por el sistema y por los canales de videovigilancia."
        features={[
          'Registro cronológico de eventos',
          'Clasificación por severidad y origen',
          'Filtros por fecha, canal y tipo de evento',
          'Exportación del historial para revisión',
        ]}
        note="La tabla de eventos está vacía porque todavía no existe una fuente de datos conectada; no se muestran registros de ejemplo."
      />
    </div>
  );
}
