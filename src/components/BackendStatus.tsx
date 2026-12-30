import { useBackendStatus } from '../hooks/useBackendStatus';

export default function BackendStatus() {
  const status = useBackendStatus();
  const label = status === 'ok'
    ? 'Supabase conectado'
    : status === 'error'
      ? 'No se pudo conectar con Supabase'
      : 'Comprobando Supabase…';

  return (
    <div className={`backend-status ${status}`} role="status" aria-live="polite">
      <span className="backend-status-dot" aria-hidden="true"></span>
      <span>{label}</span>
    </div>
  );
}
