import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { User } from 'firebase/auth';
import App from './App.tsx';
import { AuthPage } from './components/AuthPage';
import {
  initAccountAuth,
  signInWithGoogleDrive,
  signOutGoogleDrive,
} from './services/googleAuth';
import './index.css';

function Root() {
  const [user, setUser] = useState<User | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [guestMode, setGuestMode] = useState(
    () => window.sessionStorage.getItem('sinapsis_guest') === 'true'
  );

  useEffect(() => initAccountAuth((nextUser) => {
    setUser(nextUser);
    setAuthChecked(true);
  }), []);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithGoogleDrive();
      window.sessionStorage.removeItem('sinapsis_guest');
      setGuestMode(false);
      setUser(result.user);
    } catch {
      setAuthError('No se pudo iniciar sesión. Permite las ventanas emergentes e inténtalo de nuevo.');
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleContinueAsGuest = () => {
    window.sessionStorage.setItem('sinapsis_guest', 'true');
    setGuestMode(true);
  };

  if (!authChecked) {
    return (
      <main className="auth-loading" aria-live="polite">
        <span className="auth-loading-mark" />
        <span>Cargando Sinapsis...</span>
      </main>
    );
  }

  if (!user && !guestMode) {
    return (
      <AuthPage
        isSigningIn={isSigningIn}
        error={authError}
        onSignIn={handleSignIn}
        onContinueAsGuest={handleContinueAsGuest}
      />
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')!).render(<Root />);
