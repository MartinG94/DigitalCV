import React from 'react';
import './bootstrap.css';
import { Navigate, Route, Routes } from 'react-router-dom';
import { h, LoadingState } from '../../components/ui.js';
import { AdminLayout } from '../../components/admin/AdminLayout.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { AdminPreview } from './AdminPreview.jsx';
import { AdminLogin } from './AdminLogin.js';
import { AdminDashboard } from './AdminDashboard.js';
import { AdminContent } from './AdminContent.js';
import { AdminProjects } from './AdminProjects.js';
import { AdminStats } from './AdminStats.js';
import { AdminSettings } from './AdminSettings.js';

function ProtectedRoute({ children }) {
  const auth = useAuth();

  if (auth.status === 'checking') {
    return h('main', { className: 'loading-screen' }, h(LoadingState, { title: 'Verificando sesion', message: 'Validando tu acceso al dashboard.' }));
  }

  if (auth.status !== 'authenticated') {
    return h(Navigate, { to: '/admin/login', replace: true });
  }

  return children;
}

export default function AdminRoutes() {
  return h(Routes, null,
    h(Route, { path: 'preview', element: h(ProtectedRoute, null, h(AdminPreview)) }),
    h(Route, { path: 'preview/lab/:slug?', element: h(ProtectedRoute, null, h(AdminPreview, { lab: true })) }),
    h(Route, { path: 'login', element: h(AdminLogin) }),
    h(Route, { path: '/', element: h(ProtectedRoute, null, h(AdminLayout)) },
      h(Route, { index: true, element: h(AdminDashboard) }),
      h(Route, { path: 'content', element: h(AdminContent) }),
      h(Route, { path: 'projects', element: h(AdminProjects) }),
      h(Route, { path: 'lab', element: h(AdminContent, { key: 'lab', initialResource: 'experiments' }) }),
      h(Route, { path: 'stats', element: h(AdminStats) }),
      h(Route, { path: 'settings', element: h(AdminSettings) })
    ),
    h(Route, { path: '*', element: h(Navigate, { to: '/', replace: true }) })
  );
}
