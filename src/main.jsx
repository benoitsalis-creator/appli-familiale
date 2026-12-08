import { Component, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import './styles/garden.css';
import App from './App.jsx';

async function clearCachesAndReload() {
  try {
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await window.caches.keys();
      await Promise.all(keys.map((k) => window.caches.delete(k)));
    }
  } catch {
    // Ignore cleanup errors
  }
  const url = new URL(window.location.href);
  url.searchParams.set('v', String(Date.now()));
  window.location.replace(url.toString());
}

class AppErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  render() {
    if (this.state.error) {
      return (
        <div
          style={{
            minHeight: '100vh',
            padding: 24,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 14,
            background: '#FAF7F2',
            color: '#2A2A28',
            fontFamily: 'system-ui, sans-serif',
            textAlign: 'center',
          }}
        >
          <div style={{ fontSize: '2.2rem' }}>🏡</div>
          <h1 style={{ margin: 0, fontSize: '1.2rem', color: '#3F6255' }}>
            Oups, un petit souci au chargement
          </h1>
          <p style={{ margin: 0, maxWidth: 420, fontSize: '0.88rem', color: '#64625D' }}>
            {String(this.state.error?.message || this.state.error)}
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={clearCachesAndReload}
              style={{
                padding: '10px 16px',
                borderRadius: 999,
                border: 'none',
                background: '#3F6255',
                color: '#fff',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              🔄 Vider le cache &amp; Recharger
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppErrorBoundary>
      <App />
    </AppErrorBoundary>
  </StrictMode>
);

// Enregistrement du Service Worker hors-ligne avec vérification réseau immédiate
if ('serviceWorker' in navigator && window.location.protocol.startsWith('http')) {
  let reloadedForSw = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadedForSw) return;
    reloadedForSw = true;
    window.location.reload();
  });
  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('./sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  });
}
