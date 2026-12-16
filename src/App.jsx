import { Suspense, lazy } from 'react';
import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar'; import Footer from './components/Footer';
import { ErrorBoundary } from './components/ErrorBoundary';
import useKeyboardShortcuts from './hooks/useKeyboardShortcuts';

const Home = lazy(() => import('./pages/Home'));
const Movies = lazy(() => import('./pages/Movies'));
const MovieDetails = lazy(() => import('./pages/MovieDetails'));
const Favorites = lazy(() => import('./pages/Favorites'));
const About = lazy(() => import('./pages/About'));
const Admin = lazy(() => import('./pages/Admin'));
const Login = lazy(() => import('./pages/Login'));

const Loading = () => <div className="empty page"><h2>Loading…</h2></div>;

export default function App(){
  useKeyboardShortcuts();
  return (
    <ErrorBoundary>
      <Navbar/>
      <main>
        <Suspense fallback={<Loading/>}>
          <Routes>
            <Route path="/" element={<Home/>}/>
            <Route path="/movies" element={<Movies/>}/>
            <Route path="/movies/:id" element={<MovieDetails/>}/>
            <Route path="/favorites" element={<Favorites/>}/>
            <Route path="/about" element={<About/>}/>
            <Route path="/login" element={<Login/>}/>
            <Route path="/admin" element={<Admin/>}/>
          </Routes>
        </Suspense>
      </main>
      <Footer/>
    </ErrorBoundary>
  );
}
