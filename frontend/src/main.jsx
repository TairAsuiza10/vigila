import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './app/router.jsx';
import { BackendStatusProvider } from './context/BackendStatusContext.jsx';
import './styles/index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BackendStatusProvider>
      <RouterProvider router={router} />
    </BackendStatusProvider>
  </StrictMode>,
);
