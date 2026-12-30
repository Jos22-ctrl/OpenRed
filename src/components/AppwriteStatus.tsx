import { useAppwritePing } from '../hooks/useAppwritePing';
import { APPWRITE_PROJECT_NAME } from '../lib/appwrite';

export default function AppwriteStatus() {
  const status = useAppwritePing();
  const label = status === 'ok'
    ? `Appwrite conectado · ${APPWRITE_PROJECT_NAME}`
    : status === 'error'
      ? 'No se pudo conectar con Appwrite'
      : 'Comprobando Appwrite…';

  return (
    <div className={`appwrite-status ${status}`} role="status" aria-live="polite">
      <span className="appwrite-status-dot" aria-hidden="true"></span>
      <span>{label}</span>
    </div>
  );
}
