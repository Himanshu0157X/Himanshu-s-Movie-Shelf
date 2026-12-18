import { Suspense, lazy } from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import useKeyboardShortcuts from './hooks/useKeyboardShortcuts';
import { useAuth } from './context/AuthContext';

const Home = lazy(() => import('./pages/Home'));
const Movies = lazy(() => import('./pages/Movies'));
const MovieDetails = lazy(() => import('./pages/MovieDetails'));
const Favorites = lazy(() => import('./pages/Favorites'));
const About = lazy(() => import('./pages/About'));
const Admin = lazy(() => import('./pages/Admin'));
const Login = lazy(() => import('./pages/Login'));
const SignIn = lazy(() => import('./pages/SignIn'));
const Register = lazy(() => import('./pages/Register'));

const Loading = () => <div className="empty page"><h2>Loading…</h2></div>;

function AuthLoading() {
  return (
    <div className="page auth-loading" aria-live="polite">
      <p className="eyebrow">PLEASE WAIT</p>
      <h2>Checking your sign-in…</h2>
    </div>
  );
}

function RequireAuth({ children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();
  if (authLoading) return <AuthLoading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

function PublicOnly({ children }) {
  const { user, authLoading } = useAuth();
  const location = useLocation();
  if (authLoading) return <AuthLoading />;
  if (user) {
    const from = location.state?.from;
    const destination = from?.pathname ? `${from.pathname}${from.search || ''}${from.hash || ''}` : '/';
    return <Navigate to={destination} replace />;
  }
  return children;
}

export default function App() {
  useKeyboardShortcuts();
  const { user, authLoading } = useAuth();
  const location = useLocation();
  const isAuthPage = ['/login', '/signin', '/register'].includes(location.pathname);

  return (
    <ErrorBoundary>
      {!isAuthPage && <Navbar />}
      <main>
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/login" element={<PublicOnly><Login /></PublicOnly>} />
            <Route path="/signin" element={<PublicOnly><SignIn /></PublicOnly>} />
            <Route path="/register" element={<PublicOnly><Register /></PublicOnly>} />
            <Route path="/" element={<RequireAuth><Home /></RequireAuth>} />
            <Route path="/movies" element={<RequireAuth><Movies /></RequireAuth>} />
            <Route path="/movies/:id" element={<RequireAuth><MovieDetails /></RequireAuth>} />
            <Route path="/favorites" element={<RequireAuth><Favorites /></RequireAuth>} />
            <Route path="/about" element={<RequireAuth><About /></RequireAuth>} />
            <Route path="/admin" element={<RequireAuth><Admin /></RequireAuth>} />
            <Route path="*" element={authLoading ? <AuthLoading /> : <Navigate to={user ? '/' : '/login'} replace />} />
          </Routes>
        </Suspense>
      </main>
      {!isAuthPage && <Footer />}
    </ErrorBoundary>
  );
}
