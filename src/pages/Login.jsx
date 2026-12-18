import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signInWithPopup } from 'firebase/auth';
import { ArrowRight, Clapperboard } from 'lucide-react';
import { auth, firebaseEnabled, googleProvider } from '../firebase';
import { movies } from '../data/movies';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const destinationFromState = () => {
    const from = location.state?.from;
    return from?.pathname ? `${from.pathname}${from.search || ''}${from.hash || ''}` : '/';
  };

  const loginWithGoogle = async () => {
    if (!firebaseEnabled) {
      setError('Firebase has not been configured yet.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await signInWithPopup(auth, googleProvider);
      navigate(destinationFromState(), { replace: true });
    } catch (e) {
      const messages = {
        'auth/operation-not-allowed': 'Google sign-in is disabled. Enable Google in Firebase Authentication → Sign-in method.',
        'auth/unauthorized-domain': `Firebase has not authorised “${window.location.hostname}”. Add exactly that under Authentication → Settings → Authorised domains (without http:// or a port).`,
        'auth/popup-blocked': 'Your browser blocked the Google sign-in window. Allow pop-ups and try again.',
        'auth/popup-closed-by-user': 'The Google sign-in window was closed before sign-in finished.',
      };
      setError(messages[e.code] || `Firebase sign-in error: ${e.code || 'unknown error'}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-copy">
        <p className="eyebrow">WELCOME TO THE SHELF</p>
        <h1>One more<br /><em>great story</em><br />awaits.</h1>
        <p className="login-intro">Sign in to keep up with the latest recommendations. The shelf is read-only for visitors; publishing is reserved for its curator.</p>

        <button className="google-button" onClick={loginWithGoogle} disabled={busy}>
          <span className="google-g">G</span>
          {busy ? 'Opening Google…' : 'Continue with Google'}
          <ArrowRight size={17} />
        </button>

        <div className="auth-actions">
          <Link className="auth-primary-action" to="/signin" state={location.state}>Sign in</Link>
          <Link className="auth-secondary-action" to="/register" state={location.state}>Register</Link>
        </div>

        {error && <p className="login-error">{error}</p>}
        <p className="login-note"><Clapperboard size={15} /> Your account is used only for sign-in and access to this shelf.</p>
      </section>
      <section className="login-art" aria-label="A selection of featured films">
        {movies.slice(0, 4).map((movie, i) => (
          <div className={`login-poster poster-${i}`} key={movie.id}>
            <img src={movie.poster} alt="" />
            <span>{movie.title}</span>
          </div>
        ))}
        <div className="art-shade" />
      </section>
    </div>
  );
}
