import { Cctv } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import ModulePlaceholder from '../components/ui/ModulePlaceholder.jsx';

export default function CamerasPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Monitoreo"
        title="Gestión de cámaras"
        description="Administración de las cámaras simuladas y su asignación a canales."
      />

      <ModulePlaceholder
        title="Módulo de cámaras"
        icon={Cctv}
        purpose="Permitirá registrar cámaras simuladas, asignarlas a los canales del monitor y consultar su estado operativo."
        features={[
          'Registro de cámaras simuladas con nombre y ubicación',
          'Asignación de cámaras a los cuatro canales del monitor',
          'Consulta del estado de cada canal',
          'Baja lógica de cámaras sin afectar grabaciones existentes',
        ]}
        note="No se conectarán cámaras físicas ni flujos de red en esta versión. El módulo requiere la integración con PostgreSQL."
      />
    </div>
  );
}
