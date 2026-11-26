import { Users } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader.jsx';
import ModulePlaceholder from '../components/ui/ModulePlaceholder.jsx';

export default function UsersPage() {
  return (
    <div className="page">
      <PageHeader
        eyebrow="Administración"
        title="Usuarios"
        description="Cuentas, roles y permisos de acceso al sistema."
      />

      <ModulePlaceholder
        title="Módulo de usuarios"
        icon={Users}
        purpose="Permitirá administrar las cuentas del personal autorizado y los permisos asociados a cada rol."
        features={[
          'Alta y baja de cuentas de usuario',
          'Asignación de roles y permisos',
          'Restablecimiento de contraseñas',
          'Auditoría de accesos',
        ]}
        note="No hay usuarios ni sesiones activas: la autenticación se implementará en una etapa posterior. Esta vista no muestra perfiles de ejemplo."
      />
    </div>
  );
}
