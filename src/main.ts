/**
 * Application entry point:
 * 1. Global error boundary installation
 * 2. Versioned storage boot & Zod-validated experiment registration
 * 3. Application shell mount inside #app root & hash router start
 * 4. Offline PWA service worker registration (prompt-only, never silent swap)
 */
import './styles/main.css';
import { registerSW } from 'virtual:pwa-register';
import { installGlobalErrorHandlers } from './app/errors.js';
import { AppRegistry } from './app/registry.js';
import { mountAppShell, type ShellHandle } from './app/shell.js';
import { createThemeController } from './app/theme.js';
import { LabStore } from './core/storage/store.js';
import { registerAllExperiments } from './experiments/index.js';

function boot(): void {
  const root = document.getElementById('app');
  if (!root) {
    throw new Error('Missing #app root element in index.html');
  }

  let shell: ShellHandle | null = null;

  installGlobalErrorHandlers((info) => {
    if (shell) {
      shell.showFatalError(info.message, info.stack);
    }
  });

  const theme = createThemeController();
  const store = new LabStore({
    onMemoryFallback(reason) {
      shell?.showMemoryFallbackBanner(reason);
    }
  });

  const registry = new AppRegistry();
  registerAllExperiments(registry);

  shell = mountAppShell({ root, registry, store, theme });
  shell.router.start();

  // Register Workbox service worker with explicit user-controlled reload prompt
  const updateSW = registerSW({
    immediate: true,
    onNeedRefresh() {
      shell?.showUpdateBanner(() => {
        void updateSW(true);
      });
    },
    onOfflineReady() {
      // Cached and ready for offline sessions
    }
  });
}

boot();
