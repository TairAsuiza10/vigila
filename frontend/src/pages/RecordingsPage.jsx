import { Film } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import ModulePlaceholder from '../components/ui/ModulePlaceholder.jsx';

export default function RecordingsPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Grabaciones"
        description="Archivos de video almacenados localmente y su información técnica."
      />

      <ModulePlaceholder
        title="Módulo de grabaciones"
        icon={Film}
        purpose="Permitirá listar los archivos de video del almacenamiento local, consultar sus metadatos y preparar su reproducción."
        features={[
          'Listado de archivos de video con fecha y duración',
          'Metadatos técnicos obtenidos con FFprobe',
          'Filtros por canal y rango de fechas',
          'Reproducción de videos de prueba',
        ]}
        note="La reproducción se habilitará en una etapa posterior y utilizará archivos de video de prueba. No habrá transmisión en directo en esta versión."
      />
    </div>
  );
}
