import React, { useState } from 'react';
import { ArrowRight, Feather, Map, ShieldCheck } from 'lucide-react';
import { GoogleSignInButton } from './GoogleSignInButton';
import { SinapsisLogo } from './SinapsisLogo';

interface AuthPageProps {
  isSigningIn: boolean;
  error: string | null;
  onSignIn: () => void;
  onContinueAsGuest: () => void;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  isSigningIn,
  error,
  onSignIn,
  onContinueAsGuest,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');

  return (
    <main className="auth-page">
      <section className="auth-panel auth-story" aria-label="Presentación de Sinapsis">
        <div className="auth-brand">
          <SinapsisLogo size={42} />
          <span>Sinapsis</span>
        </div>

        <div className="auth-story-copy">
          <p className="auth-eyebrow">Tu espacio de ideas</p>
          <h1>Convierte tus ideas en conexiones.</h1>
          <p>
            Escribe con claridad, organiza proyectos y conserva tus notas contigo.
          </p>
        </div>

        <div className="auth-feature-list">
          <div>
            <Feather size={18} />
            <span>Escritura sin distracciones</span>
          </div>
          <div>
            <Map size={18} />
            <span>Mapas de ideas conectadas</span>
          </div>
          <div>
            <ShieldCheck size={18} />
            <span>Tus datos permanecen en tu dispositivo</span>
          </div>
        </div>
      </section>

      <section className="auth-panel auth-form-panel" aria-label="Acceso a Sinapsis">
        <div className="auth-mobile-brand">
          <SinapsisLogo size={36} />
          <span>Sinapsis</span>
        </div>

        <div className="auth-card">
          <div className="auth-tabs" role="tablist" aria-label="Tipo de acceso">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              className={mode === 'signin' ? 'active' : ''}
              onClick={() => setMode('signin')}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              className={mode === 'signup' ? 'active' : ''}
              onClick={() => setMode('signup')}
            >
              Crear cuenta
            </button>
          </div>

          <div className="auth-heading">
            <p>{mode === 'signin' ? 'Bienvenido de nuevo' : 'Empieza a crear'}</p>
            <h2>{mode === 'signin' ? 'Accede a Sinapsis' : 'Crea tu cuenta'}</h2>
          </div>

          <GoogleSignInButton
            onClick={onSignIn}
            disabled={isSigningIn}
            label={isSigningIn ? 'Conectando...' : mode === 'signin' ? 'Continuar con Google' : 'Registrarme con Google'}
            className="auth-google-button"
          />

          {error && <p className="auth-error" role="alert">{error}</p>}

          <div className="auth-divider"><span>o</span></div>

          <button type="button" className="auth-guest-button" onClick={onContinueAsGuest}>
            Continuar sin cuenta
            <ArrowRight size={17} />
          </button>

          <p className="auth-privacy">
            Al continuar, puedes guardar tus notas localmente o sincronizarlas después con Google Drive.
          </p>
        </div>
      </section>
    </main>
  );
};
