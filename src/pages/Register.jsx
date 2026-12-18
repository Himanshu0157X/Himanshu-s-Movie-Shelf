import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, updateProfile } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { ArrowLeft, Clapperboard } from 'lucide-react';
import { auth, db, firebaseEnabled } from '../firebase';
import { movies } from '../data/movies';

const initialRegister = {
  name: '',
  surname: '',
  email: '',
  username: '',
  password: '',
  confirmPassword: '',
  favoriteGenre: '',
};

export default function Register() {
  const navigate = useNavigate();
  const location = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(initialRegister);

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
    const name = form.name.trim();
    const surname = form.surname.trim();
    const email = form.email.trim();
    const username = form.username.trim();
    const usernameKey = normalizeUsername(username);
    const password = form.password;
    const confirmPassword = form.confirmPassword;
    const favoriteGenre = form.favoriteGenre.trim();

    if (!name || !surname || !email || !username || !password || !confirmPassword) {
      setError('Please fill in all required fields.');
      return;
    }
    if (!/^[a-zA-Z0-9._-]{3,20}$/.test(username)) {
      setError('Username must be 3-20 characters and use letters, numbers, dots, underscores, or hyphens.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      const usernameRef = doc(db, 'usernames', usernameKey);
      const existingUsername = await getDoc(usernameRef);
      if (existingUsername.exists()) {
        setError('That username is already taken. Please choose another.');
        return;
      }

      const credential = await createUserWithEmailAndPassword(auth, email, password);
      const user = credential.user;
      const displayName = `${name} ${surname}`.trim();
      await updateProfile(user, { displayName });

      await setDoc(usernameRef, {
        uid: user.uid,
        email,
        username,
        usernameLower: usernameKey,
        createdAt: serverTimestamp(),
      });

      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        name,
        surname,
        displayName,
        email,
        username,
        usernameLower: usernameKey,
        favoriteGenre,
        provider: 'password',
        createdAt: serverTimestamp(),
      });

      navigate(destinationFromState(), { replace: true });
    } catch (e2) {
      const messages = {
        'auth/email-already-in-use': 'An account with this email already exists. Try signing in.',
        'auth/invalid-email': 'Enter a valid email address.',
        'auth/weak-password': 'Password is too weak. Use at least 6 characters.',
        'auth/operation-not-allowed': 'Email/password sign-up is disabled in Firebase Authentication.',
        'permission-denied': 'Could not save your profile because Firestore rules blocked it.',
      };
      setError(messages[e2.code] || `Could not create account: ${e2.code || 'unknown error'}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="login-page">
      <section className="login-copy">
        <p className="eyebrow">CREATE AN ACCOUNT</p>
        <h1>Join the<br /><em>movie shelf.</em></h1>
        <p className="login-intro">Create your account to sign in with your email or a unique username.</p>

        <Link className="auth-back-link" to="/login" state={location.state}><ArrowLeft size={16} /> Back to login</Link>

        <form className="auth-form" onSubmit={submit}>
          <div className="auth-form-grid">
            <label className="auth-field">
              <span>First name</span>
              <input type="text" autoComplete="given-name" value={form.name} onChange={(e) => setForm((v) => ({ ...v, name: e.target.value }))} placeholder="First name" required />
            </label>
            <label className="auth-field">
              <span>Surname</span>
              <input type="text" autoComplete="family-name" value={form.surname} onChange={(e) => setForm((v) => ({ ...v, surname: e.target.value }))} placeholder="Surname" required />
            </label>
          </div>
          <label className="auth-field">
            <span>Email</span>
            <input type="email" autoComplete="email" value={form.email} onChange={(e) => setForm((v) => ({ ...v, email: e.target.value }))} placeholder="you@example.com" required />
          </label>
          <label className="auth-field">
            <span>Username</span>
            <input type="text" autoComplete="username" value={form.username} onChange={(e) => setForm((v) => ({ ...v, username: e.target.value }))} placeholder="Choose a unique username" required />
          </label>
          <label className="auth-field">
            <span>Favourite genre (optional)</span>
            <input type="text" value={form.favoriteGenre} onChange={(e) => setForm((v) => ({ ...v, favoriteGenre: e.target.value }))} placeholder="e.g. Sci-Fi, Drama" />
          </label>
          <div className="auth-form-grid">
            <label className="auth-field">
              <span>Password</span>
              <input type="password" autoComplete="new-password" value={form.password} onChange={(e) => setForm((v) => ({ ...v, password: e.target.value }))} placeholder="At least 6 characters" required />
            </label>
            <label className="auth-field">
              <span>Confirm password</span>
              <input type="password" autoComplete="new-password" value={form.confirmPassword} onChange={(e) => setForm((v) => ({ ...v, confirmPassword: e.target.value }))} placeholder="Repeat password" required />
            </label>
          </div>
          <div className="auth-form-actions">
            <button type="submit" className="primary" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
          </div>
        </form>

        {error && <p className="login-error">{error}</p>}
        <p className="auth-alt-link">Already have an account? <Link to="/signin" state={location.state}>Sign in</Link></p>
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
