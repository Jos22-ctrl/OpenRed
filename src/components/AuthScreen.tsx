import { useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { isSupabaseConfigured } from '../lib/supabase';
import BackendStatus from './BackendStatus';

type Mode = 'login' | 'register';

export default function AuthScreen() {
  const { login, register, loginAsGuest } = useAuth();
  const [mode, setMode] = useState<Mode>('login');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [identifier, setIdentifier] = useState(''); // email or username for login
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title = mode === 'login' ? 'Inicia sesión' : 'Crea tu cuenta';
  const subtitle = mode === 'login'
    ? 'Entra con tu correo o tu usuario para unirte a la conversación.'
    : 'Únete a OpenRed y comparte lo que piensas, en texto o en voz.';

  const canSubmit = useMemo(() => {
    if (busy) return false;
    if (mode === 'login') return identifier.trim().length > 0 && password.length >= 1;
    return name.trim().length > 0 && username.trim().length >= 3 && email.trim().includes('@') && password.length >= 8;
  }, [busy, mode, identifier, password, name, username, email]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setError(null);
    setBusy(true);
    try {
      if (mode === 'login') {
        await login(identifier, password);
      } else {
        await register(name, username, email, password);
      }
    } catch (err: any) {
      const msg = typeof err?.message === 'string' ? err.message : 'Ocurrió un error. Intenta de nuevo.';
      setError(humanizeError(msg));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-orbit" aria-hidden="true">
        <svg viewBox="0 0 600 600" xmlns="http://www.w3.org/2000/svg">
          <g transform="translate(300 300) rotate(-18)" fill="none" stroke="rgba(121,186,255,0.18)" strokeWidth="1">
            {[60,90,125,165,210,260,315,375].map((r, i) => (
              <ellipse key={i} cx="0" cy="0" rx={r} ry={r * 0.46} />
            ))}
          </g>
        </svg>
      </div>

      <div className="auth-shell">
        <header className="auth-brand">
          <span className="auth-logo" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
              <path d="M8 9h8M8 12h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              <path d="M16.5 7.2v3M15 8.7h3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"/>
            </svg>
          </span>
          <div className="auth-brand-text">
            <p className="auth-brand-name">OpenRed</p>
            <p className="auth-brand-tag">Menos ruido. Más conversación.</p>
          </div>
        </header>

        <main className="auth-card" aria-labelledby="auth-title">
          <p className="auth-overline">BIENVENIDO</p>
          <h1 id="auth-title" className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>

          {!isSupabaseConfigured && (
            <div className="auth-notice" role="status">
              <strong>Supabase sin configurar</strong>
              <span>Completa <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> en <code>.env</code>. Mientras tanto puedes entrar como invitado.</span>
            </div>
          )}

          <div className="auth-tabs" role="tablist" aria-label="Acceso">
            <button type="button" role="tab" aria-selected={mode === 'login'} className={`auth-tab ${mode === 'login' ? 'active' : ''}`} onClick={() => { setMode('login'); setError(null); }}>
              Iniciar sesión
            </button>
            <button type="button" role="tab" aria-selected={mode === 'register'} className={`auth-tab ${mode === 'register' ? 'active' : ''}`} onClick={() => { setMode('register'); setError(null); }}>
              Crear cuenta
            </button>
          </div>

          <form className="auth-form" onSubmit={onSubmit} noValidate>
            {mode === 'register' && (
              <label className="auth-field">
                <span className="auth-label">Nombre</span>
                <input className="auth-input" type="text" autoComplete="name" placeholder="Tu nombre" value={name} onChange={(e) => setName(e.target.value)} maxLength={50} />
              </label>
            )}

            {mode === 'register' && (
              <label className="auth-field">
                <span className="auth-label">Usuario</span>
                <input className="auth-input" type="text" autoComplete="username" placeholder="tunombre" value={username} onChange={(e) => setUsername(e.target.value)} maxLength={24} />
                <span className="auth-hint">Letras, números y guion bajo. Así te encontrarán.</span>
              </label>
            )}

            {mode === 'login' ? (
              <label className="auth-field">
                <span className="auth-label">Correo o usuario</span>
                <input className="auth-input" type="text" autoComplete="username" placeholder="correo@ejemplo.com o tu usuario" value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
              </label>
            ) : (
              <label className="auth-field">
                <span className="auth-label">Correo electrónico</span>
                <input className="auth-input" type="email" autoComplete="email" placeholder="correo@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)} />
              </label>
            )}

            <label className="auth-field">
              <span className="auth-label">Contraseña</span>
              <input className="auth-input" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} placeholder={mode === 'login' ? 'Tu contraseña' : 'Mínimo 8 caracteres'} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>

            {error && <p className="auth-error" role="alert">{error}</p>}

            <button type="submit" className="auth-submit" disabled={!canSubmit}>
              {busy ? 'Espera…' : (mode === 'login' ? 'Entrar' : 'Crear cuenta')}
            </button>
          </form>

          <div className="auth-divider">
            <span className="auth-divider-line" aria-hidden="true"></span>
            <span className="auth-divider-text">o</span>
            <span className="auth-divider-line" aria-hidden="true"></span>
          </div>

          <button type="button" className="auth-guest-btn" onClick={() => { void loginAsGuest(); }}>
            Entrar como invitado
          </button>
          <p className="auth-guest-note">Podrás explorar OpenRed sin crear una cuenta.</p>
        </main>

        <footer className="auth-footer">
          <BackendStatus />
          <p>OpenRed · Hecho en Guatemala <span className="auth-heart" aria-label="corazón azul">💙</span></p>
        </footer>
      </div>
    </div>
  );
}

function humanizeError(message: string): string {
  const m = message.toLowerCase();
  if (m.includes('invalid login credentials') || m.includes('invalid email or password')) {
    return 'Correo/usuario o contraseña incorrectos.';
  }
  if (m.includes('user already registered') || m.includes('already registered')) {
    return 'Ya existe una cuenta con ese correo.';
  }
  if (m.includes('email not confirmed')) return 'Confirma tu correo antes de iniciar sesión.';
  if (m.includes('at least 8')) return 'La contraseña debe tener al menos 8 caracteres.';
  if (m.includes('rate limit') || m.includes('too many')) return 'Demasiados intentos. Espera un momento y vuelve a intentar.';
  if (m.includes('network') || m.includes('fetch') || m.includes('failed to fetch')) {
    return 'No se pudo conectar. Revisa tu conexión.';
  }
  if (m.includes('no se encontró') || m.includes('ya está en uso') || m.includes('configura') || m.includes('revisa tu correo')) return message;
  return message || 'Ocurrió un error. Intenta de nuevo.';
}
