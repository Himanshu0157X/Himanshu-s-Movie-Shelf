import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { ArrowLeft, Clapperboard } from 'lucide-react';
import { auth, db, firebaseEnabled } from '../firebase';
import { movies } from '../data/movies';

export default function SignIn() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ identifier: '', password: '' });

  const destinationFromState = () => {
    const from = location.state?.from;
    return from?.pathname ? `${from.pathname}${from.search || ''}${from.hash || ''}` : '/';
  };

  const normalizeUsername = (value) => value.trim().toLowerCase();

  const submit = async (e) => {
    e.preventDefault();
    if (!firebaseEnabled) {
      setError('Firebase has not been configured yet.');
      return;
    }
    const identifier = form.identifier.trim();
    const password = form.password;
    if (!identifier || !password) {
      setError('Enter your email or username and password.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      let email = identifier;
      if (!identifier.includes('@')) {
        const usernameKey = normalizeUsername(identifier);
        const usernameSnap = await getDoc(doc(db, 'usernames', usernameKey));
        if (!usernameSnap.exists()) {
          setError('No account found for that username.');
          return;
        }
        email = usernameSnap.data()?.email;
        if (!email) {
          setError('This username is missing account details. Please sign in with your email.');
          return;
        }
      }
      await signInWithEmailAndPassword(auth, email, password);
      navigate(destinationFromState(), { replace: true });
    } catch (e2) {
      const messages = {
        'auth/invalid-credential': 'Incorrect email/username or password.',
        'auth/invalid-email': 'Enter a valid email address.',
        'auth/user-disabled': 'This account has been disabled.',
        'auth/too-many-requests': 'Too many attempts. Please try again later.',
        'auth/operation-not-allowed': 'Email/password sign-in is disabled in Firebase Authentication.',
      };
      setError(messages[e2.code] || `Could not sign in: ${e2.code || 'unknown error'}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-copy">
        <p className="eyebrow">WELCOME BACK</p>
        <h1>Sign in to<br /><em>the shelf.</em></h1>
        <p className="login-intro">Use your email address or unique username to continue.</p>

        <Link className="auth-back-link" to="/login" state={location.state}><ArrowLeft size={16} /> Back to login</Link>

        <form className="auth-form" onSubmit={submit}>
          <label className="auth-field">
            <span>Email or username</span>
            <input
              type="text"
              autoComplete="username"
              value={form.identifier}
              onChange={(e) => setForm((v) => ({ ...v, identifier: e.target.value }))}
              placeholder="you@example.com or yourusername"
              required
            />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <input
              type="password"
              autoComplete="current-password"
              value={form.password}
              onChange={(e) => setForm((v) => ({ ...v, password: e.target.value }))}
              placeholder="Your password"
              required
            />
          </label>
          <div className="auth-form-actions">
            <button type="submit" className="primary" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
          </div>
        </form>

        {error && <p className="login-error">{error}</p>}
        <p className="auth-alt-link">New here? <Link to="/register" state={location.state}>Register</Link></p>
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
