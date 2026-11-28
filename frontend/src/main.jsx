import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './app/router.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { BackendStatusProvider } from './context/BackendStatusContext.jsx';
import './styles/index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BackendStatusProvider>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </BackendStatusProvider>
  </StrictMode>,
);
