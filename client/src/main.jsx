import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './styles.css';
import './portfolio.css';
import { App } from './App.jsx';
import { h } from './components/ui.js';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';

const root = document.getElementById('root');
const snapshot = document.getElementById('public-cv');
const initialData = snapshot ? JSON.parse(snapshot.textContent) : null;
const app = h(React.StrictMode, null,
  h(BrowserRouter, null, h(ThemeProvider, null, h(AuthProvider, null, h(App, { initialData }))))
);

if (initialData) hydrateRoot(root, app);
else createRoot(root).render(app);
