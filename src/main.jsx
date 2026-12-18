import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App';
import './index.css';
import { MovieShelfProvider } from './context/MovieShelfContext';
import { AuthProvider } from './context/AuthContext';

localStorage.removeItem('theme');

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <MovieShelfProvider>
          <App />
        </MovieShelfProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
