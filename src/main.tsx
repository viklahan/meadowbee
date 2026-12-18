import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {PRODUCTION_APP_URL, isLocalhostOrigin} from './hooks/usePWAInstall';
import './index.css';

if (typeof window !== 'undefined' && isLocalhostOrigin(window.location.hostname)) {
  // Clean up any stale local dev service workers (from earlier 127.0.0.1:3001 PWA installs)
  // so local dev never serves a cached blank shell.
  if ('serviceWorker' in navigator) {
    void navigator.serviceWorker.getRegistrations().then((regs) => {
      regs.forEach((reg) => {
        void reg.unregister();
      });
    });
  }
  if ('caches' in window) {
    void caches.keys().then((keys) => {
      keys.forEach((key) => {
        if (key.includes('workbox') || key.includes('precache')) {
          void caches.delete(key);
        }
      });
    });
  }

  // If the user opened an old installed PWA shortcut pointing at 127.0.0.1/localhost,
  // send it straight to the live production site.
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true;
  if (isStandalone) {
    window.location.replace(PRODUCTION_APP_URL);
  }
} else if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  // Automatically pick up new production builds on both desktop browsers and installed phone PWAs
  // so an older cached Service Worker can never trap the app on an outdated bundle or Firebase config.
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloadedForUpdate = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController || reloadedForUpdate) return;
    reloadedForUpdate = true;
    window.location.reload();
  });

  let lastUpdateCheck = 0;
  const checkForSwUpdate = (force = false) => {
    const now = Date.now();
    if (!force && now - lastUpdateCheck < 30_000) return;
    lastUpdateCheck = now;
    void navigator.serviceWorker
      .getRegistration()
      .then((reg) => reg?.update())
      .catch(() => {
        // Offline or transient network error — keep using cached offline bundle
      });
  };

  window.addEventListener('load', () => {
    void navigator.serviceWorker
      .register('/sw.js', { scope: '/', updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => {
        // Registration may fail in restricted preview contexts; app still runs normally
      });
  });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      checkForSwUpdate();
    }
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      checkForSwUpdate(true);
    }
  });
}

createRoot(document.getElementById('root')!).render(<App />);
