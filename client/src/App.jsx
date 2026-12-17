import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { h, LoadingState } from './components/ui.js';
import { Home } from './pages/Home.jsx';
import { getCvData } from './services/api.js';
import { trackEvent } from './services/trackingService.js';

const AdminRoutes = React.lazy(() => import('./pages/admin/AdminRoutes.jsx'));

const initialState = {
  status: 'loading',
  data: null,
  error: null
};

export function App() {
  return h(
    Routes,
    null,
    h(Route, { path: '/', element: h(HomeRoute) }),
    h(Route, { path: '/admin/*', element: h(React.Suspense, {
      fallback: h('main', { className: 'loading-screen' }, h(LoadingState, { title: 'Cargando panel' }))
    }, h(AdminRoutes)) }),
    h(Route, { path: '*', element: h(Navigate, { to: '/', replace: true }) })
  );
}

function HomeRoute() {
  const [state, setState] = React.useState(initialState);

  React.useEffect(() => {
    let isMounted = true;

    getCvData()
      .then((data) => {
        if (!isMounted) return;
        trackEvent({ type: 'page_view', section: 'home', label: 'Landing principal' });
        setState({ status: 'success', data, error: null });
      })
      .catch((error) => {
        if (isMounted) setState({ status: 'error', data: null, error });
      });

    return () => {
      isMounted = false;
    };
  }, []);

  React.useEffect(() => {
    if (state.status !== 'success' || !('IntersectionObserver' in window)) return undefined;

    const tracked = new Set();
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting || tracked.has(entry.target.id)) return;
          tracked.add(entry.target.id);
          trackEvent({ type: 'page_view', section: entry.target.id, label: `Section ${entry.target.id}` });
        });
      },
      { threshold: 0.45 }
    );

    ['sobre-mi', 'experiencia', 'formacion', 'habilidades', 'proyectos', 'logros', 'contacto'].forEach((id) => {
      const element = document.getElementById(id);
      if (element) observer.observe(element);
    });

    return () => observer.disconnect();
  }, [state.status]);

  if (state.error?.status === 404) {
    return h('main', { className: 'loading-screen' },
      h('h1', null, 'CV en preparación'),
      h('p', null, 'Pronto vas a poder consultar el perfil completo.')
    );
  }

  if (state.status === 'loading') {
    return h(
      'main',
      { className: 'loading-screen' },
      h(LoadingState, { title: 'Cargando DigitalCV', message: 'Consultando perfil, proyectos y datos de contacto.' })
    );
  }

  if (state.status === 'error') {
    return h(
      'main',
      { className: 'loading-screen error-screen' },
      h('h1', null, 'No se pudo cargar el CV'),
      h('p', null, 'No pudimos consultar el perfil. Volvé a intentarlo en unos minutos.'),
      h('button', { className: 'btn', type: 'button', onClick: () => window.location.reload() }, 'Reintentar')
    );
  }

  return h(Home, { data: state.data });
}
