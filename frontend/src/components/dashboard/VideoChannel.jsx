import { CameraOff } from 'lucide-react';

/**
 * Canal de videovigilancia sin fuente configurada.
 * No simula transmisiones ni utiliza imágenes.
 *
 * @param {{ label: string }} props
 */
export default function VideoChannel({ label }) {
  return (
    <article className="channel">
      <header className="channel__header">
        <span className="channel__label">{label}</span>
        <span className="channel__state">Sin señal</span>
      </header>

      <div className="channel__viewport">
        <CameraOff size={24} aria-hidden="true" />
        <p>Sin fuente de video configurada</p>
      </div>
    </article>
  );
}
