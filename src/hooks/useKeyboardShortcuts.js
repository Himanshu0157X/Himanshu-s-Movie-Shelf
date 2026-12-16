import { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { useMovieShelf } from '../context/MovieShelfContext';

export default function useKeyboardShortcuts() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { movies } = useMovieShelf();
  const publicMovies = movies.filter(m => !m.draft);

  useEffect(() => {
    function handleKeyDown(e) {
      // Ignore if typing in input/textarea
      const target = e.target;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable) return;

      switch (e.key) {
        case '?':
        case '/':
          e.preventDefault();
          const searchInput = document.getElementById('movie-search');
          if (searchInput) searchInput.focus();
          else navigate('/movies');
          break;

        case 'j':
          e.preventDefault();
          navigateNextMovie();
          break;

        case 'k':
          e.preventDefault();
          navigatePrevMovie();
          break;

        case 'Enter':
          // Open selected movie if on a grid page
          break;

        case 'Escape':
          // Close modals, clear search, go back
          const activeModal = document.querySelector('[role="dialog"], .delete-confirm');
          if (activeModal) {
            const closeBtn = activeModal.querySelector('button.text-button, button[aria-label*="close" i], button[aria-label*="cancel" i]');
            if (closeBtn) closeBtn.click();
          } else {
            const searchInput = document.getElementById('movie-search');
            if (searchInput && document.activeElement === searchInput) {
              searchInput.blur();
            } else if (window.location.pathname !== '/') {
              navigate('/');
            }
          }
          break;

        case 'h':
          if (e.altKey || e.ctrlKey) {
            e.preventDefault();
            navigate('/');
          }
          break;

        case 'm':
          if (e.altKey || e.ctrlKey) {
            e.preventDefault();
            navigate('/movies');
          }
          break;

        case 'f':
          if (e.altKey || e.ctrlKey) {
            e.preventDefault();
            navigate('/favorites');
          }
          break;

        case 'a':
          if (e.altKey || e.ctrlKey) {
            e.preventDefault();
            navigate('/about');
          }
          break;

        default:
          break;
      }
    }

    function navigateNextMovie() {
      if (window.location.pathname.startsWith('/movies/')) {
        const currentId = window.location.pathname.split('/movies/')[1];
        const currentIndex = publicMovies.findIndex(m => m.id === currentId);
        if (currentIndex >= 0 && currentIndex < publicMovies.length - 1) {
          navigate(`/movies/${publicMovies[currentIndex + 1].id}`);
        }
      }
    }

    function navigatePrevMovie() {
      if (window.location.pathname.startsWith('/movies/')) {
        const currentId = window.location.pathname.split('/movies/')[1];
        const currentIndex = publicMovies.findIndex(m => m.id === currentId);
        if (currentIndex > 0) {
          navigate(`/movies/${publicMovies[currentIndex - 1].id}`);
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [movies, navigate, searchParams]);
}