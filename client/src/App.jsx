import React from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { h, LoadingState } from './components/ui.js';
import { Home } from './pages/Home.jsx';
import { LabPage } from './pages/LabPage.jsx';
import { getCvData } from './services/api.js';
import { observePortfolio } from './services/interestTracking.js';

const AdminRoutes = React.lazy(() => import('./pages/admin/AdminRoutes.jsx'));

const initialState = {
  status: 'loading',
  data: null,
  error: null
};

export function App({ initialData }) {
  return h(
    Routes,
    null,
    h(Route, { path: '/', element: h(HomeRoute, { initialData }) }),
    h(Route, { path: '/lab/:slug?', element: h(HomeRoute, { initialData, lab: true }) }),
    h(Route, { path: '/admin/*', element: h(React.Suspense, {
      fallback: h('main', { className: 'loading-screen' }, h(LoadingState, { title: 'Cargando panel' }))
    }, h(AdminRoutes)) }),
    h(Route, { path: '*', element: h(Navigate, { to: '/', replace: true }) })
  );
}

function HomeRoute({ initialData, lab }) {
  const { slug } = useParams();
  const [state, setState] = React.useState(initialData
    ? { status: 'success', data: initialData, error: null }
    : initialState);

  React.useEffect(() => {
    let isMounted = true;

    // Vite en desarrollo y la demo también funcionan sin renderizado del servidor.
    const dataRequest = initialData ? Promise.resolve(initialData) : getCvData();
    dataRequest
      .then((data) => {
        if (!isMounted) return;
        if (!initialData) setState({ status: 'success', data, error: null });
      })
      .catch((error) => {
        if (isMounted) setState({ status: 'error', data: null, error });
      });

    return () => {
      isMounted = false;
    };
  }, [initialData]);

  React.useEffect(() => {
    if (state.status !== 'success' || lab) return;
    let stop;
    const start = setTimeout(() => { stop = observePortfolio(state.data?.projects); }, 0);
    return () => {
      clearTimeout(start);
      stop?.();
    };
  }, [state.status, state.data, lab]);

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

  return lab ? h(LabPage, { data: state.data, slug }) : h(Home, { data: state.data });
}
