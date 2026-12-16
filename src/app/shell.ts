/**
 * Application Shell: Header, Navigation, Main Content, Footer, Online/Offline Badge,
 * PWA Update Banner, Memory-Fallback Banner, and Toast System.
 */
import type { LabStore } from '../core/storage/store.js';
import type { ExperimentDefinition } from '../experiments/types.js';
import { createLiveAnnouncer, ShortcutManager } from '../ui/a11y.js';
import { Button, Card, Ring, StatusBadge, createToastManager } from '../ui/components/index.js';
import { renderErrorPanel } from './errors.js';
import { t } from './i18n.js';
import type { AppRegistry } from './registry.js';
import { createHashRouter, type RouteMatch, type RouterHandle } from './router.js';
import type { ThemeController } from './theme.js';

export interface ShellDependencies {
  readonly root: HTMLElement;
  readonly registry: AppRegistry;
  readonly store: LabStore;
  readonly theme: ThemeController;
  readonly onRequestUpdate?: () => void;
}

export interface ShellHandle {
  readonly router: RouterHandle;
  showUpdateBanner(applyUpdate: () => void): void;
  showMemoryFallbackBanner(reason: string): void;
  showFatalError(message: string, stack?: string): void;
  dispose(): void;
}

export function mountAppShell(deps: ShellDependencies): ShellHandle {
  const announcer = createLiveAnnouncer();
  const toasts = createToastManager();
  const shortcuts = new ShortcutManager();

  deps.root.innerHTML = '';

  const skipLink = document.createElement('a');
  skipLink.href = '#main-content';
  skipLink.className = 'skip-link';
  skipLink.textContent = 'Skip to main content';

  const bannerHost = document.createElement('div');
  bannerHost.className = 'banner-host';

  const header = document.createElement('header');
  header.className = 'app-header';

  const brand = document.createElement('a');
  brand.href = '#/';
  brand.className = 'app-brand';
  brand.textContent = t('app.title');

  const nav = document.createElement('nav');
  nav.className = 'app-nav';
  nav.setAttribute('aria-label', 'Primary navigation');

  const homeLink = document.createElement('a');
  homeLink.href = '#/';
  homeLink.className = 'nav-item';
  homeLink.textContent = t('nav.home');

  const expsLink = document.createElement('a');
  expsLink.href = '#/experiments';
  expsLink.className = 'nav-item';
  expsLink.textContent = `${t('nav.experiments')} (15)`;

  nav.append(homeLink, expsLink);

  const headerRight = document.createElement('div');
  headerRight.className = 'header-controls';

  const offlineBadge = StatusBadge(
    navigator.onLine ? t('status.online') : t('status.offline'),
    navigator.onLine ? 'success' : 'warning'
  );
  offlineBadge.id = 'offline-status-badge';
  offlineBadge.setAttribute('aria-live', 'polite');

  const themeBtn = Button({
    label: `Theme: ${deps.theme.getMode()}`,
    ariaLabel: 'Switch colour theme between system, dark, and light',
    onClick: () => {
      const next = deps.theme.cycle();
      themeBtn.textContent = `Theme: ${next}`;
      announcer.announce(`Theme changed to ${next}`);
    }
  });

  headerRight.append(offlineBadge, themeBtn);
  header.append(brand, nav, headerRight);

  const main = document.createElement('main');
  main.id = 'main-content';
  main.className = 'app-main';
  main.tabIndex = -1;

  const footer = document.createElement('footer');
  footer.className = 'app-footer';
  footer.innerHTML =
    '<p>CBIT (Autonomous), Hyderabad · Dept. of Physics · Optics &amp; Quantum Technology Lab (26PYC02, R26) · Foundation v1.0.0</p>';

  deps.root.append(skipLink, bannerHost, header, main, footer);

  const setOnlineStatus = (online: boolean) => {
    offlineBadge.textContent = online ? t('status.online') : t('status.offline');
    offlineBadge.className = `badge badge--${online ? 'success' : 'warning'}`;
    announcer.announce(online ? 'Connection online' : 'Working offline');
  };
  const onOnline = () => setOnlineStatus(true);
  const onOffline = () => setOnlineStatus(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  // Register global keyboard shortcuts (ignored while typing)
  shortcuts.register({
    key: 'h',
    altKey: true,
    description: 'Go to Home',
    handler: () => router.navigate('#/')
  });
  shortcuts.register({
    key: 'e',
    altKey: true,
    description: 'Go to Experiment List',
    handler: () => router.navigate('#/experiments')
  });

  const renderHome = () => {
    const allExps = deps.registry.listExperiments();
    const progress = deps.store.get('experiments');
    const completed = Object.values(progress).filter((p) => p.status === 'completed').length;
    const pct = allExps.length > 0 ? (completed / allExps.length) * 100 : 0;

    main.innerHTML = '';

    const hero = document.createElement('section');
    hero.className = 'hero-card card';
    const h1 = document.createElement('h1');
    h1.textContent = 'Optics & Quantum Technology Virtual Lab';
    const lead = document.createElement('p');
    lead.textContent =
      'Chaitanya Bharathi Institute of Technology (CBIT), Hyderabad · Course 26PYC02 (R26). Foundation platform with Experiment 01 (Torsional Pendulum) live in 3D and all 15 prescribed handbook experiments registered.';
    const ctaRow = document.createElement('div');
    ctaRow.className = 'btn-row';

    const openExp1 = document.createElement('a');
    openExp1.href = '#/experiments/exp-01';
    openExp1.className = 'btn btn--primary';
    openExp1.textContent = 'Launch Exp 01: Torsional Pendulum';

    const browseAll = document.createElement('a');
    browseAll.href = '#/experiments';
    browseAll.className = 'btn';
    browseAll.textContent = 'Browse All 15 Experiments';

    ctaRow.append(openExp1, browseAll);
    hero.append(h1, lead, ctaRow);

    const statsRow = document.createElement('div');
    statsRow.className = 'grid-3';

    const progCard = Card('Lab Completion', [Ring(pct, 'Completed experiments')]);
    const expCountCard = Card('Handbook Coverage', [
      (() => {
        const p = document.createElement('p');
        p.textContent = `${allExps.length} prescribed experiments extracted verbatim from the 2026–27 CBIT Handbook (1 active reference experiment, 14 planned stubs).`;
        return p;
      })()
    ]);
    const provCard = Card('Measurement Integrity', [
      (() => {
        const p = document.createElement('p');
        p.textContent =
          'Every displayed and exported numerical value is typed as a Reading with explicit SIMULATED, ILLUSTRATIVE SAMPLE DATA, or REAL MEASUREMENT provenance.';
        return p;
      })()
    ]);

    statsRow.append(progCard, expCountCard, provCard);
    main.append(hero, statsRow);
  };

  const renderExperimentList = () => {
    const allExps = deps.registry.listExperiments();
    main.innerHTML = '';

    const h1 = document.createElement('h1');
    h1.textContent = 'Prescribed Experiments (1–15)';
    const sub = document.createElement('p');
    sub.className = 'muted-text';
    sub.textContent = 'Manual order from CBIT 26PYC02 (R26) Handbook.';

    const list = document.createElement('div');
    list.className = 'grid-3';

    for (const exp of allExps) {
      const card = document.createElement('article');
      card.className = 'card exp-card';

      const top = document.createElement('div');
      top.className = 'exp-card__top';
      top.append(
        StatusBadge(`EXP ${String(exp.number).padStart(2, '0')} · p.${exp.manualPage}`),
        StatusBadge(exp.status.toUpperCase(), exp.status === 'planned' ? 'neutral' : 'success')
      );

      const title = document.createElement('h2');
      title.className = 'exp-card__title';
      const link = document.createElement('a');
      link.href = `#/experiments/${exp.id}`;
      link.textContent = exp.title;
      title.append(link);

      const aim = document.createElement('p');
      aim.className = 'exp-card__aim';
      aim.textContent = exp.aim;

      const meta = document.createElement('p');
      meta.className = 'muted-text';
      meta.textContent = `${exp.category} · ${exp.apparatus.length} apparatus · ${exp.viva.length} viva Q&As`;

      card.append(top, title, aim, meta);
      list.append(card);
    }

    main.append(h1, sub, list);
  };

  const renderNotFound = (badPath: string) => {
    main.innerHTML = '';
    const h1 = document.createElement('h1');
    h1.textContent = t('notFound.title');
    const p = document.createElement('p');
    p.textContent = `${t('notFound.body')} (${badPath})`;
    const home = document.createElement('a');
    home.href = '#/';
    home.className = 'btn btn--primary';
    home.textContent = t('notFound.home');
    main.append(Card(undefined, [h1, p, home]));
  };

  const mountExperimentSafe = (exp: ExperimentDefinition): (() => void) => {
    main.innerHTML = '';
    const host = document.createElement('div');
    host.className = 'experiment-host';
    main.append(host);

    // Record visit in store
    deps.store.update('experiments', (current) => {
      const prev = current[exp.id] ?? {
        status: 'not_started' as const,
        readingsRecorded: 0,
        lastVisitedAt: null
      };
      return {
        ...current,
        [exp.id]: {
          ...prev,
          status: prev.status === 'not_started' ? 'in_progress' : prev.status,
          lastVisitedAt: new Date().toISOString()
        }
      };
    });

    try {
      const instance = exp.mount({
        container: host,
        store: deps.store,
        announce: (msg) => announcer.announce(msg),
        toast: (msg, kind) => toasts.show(msg, kind)
      });
      return () => {
        instance.dispose();
      };
    } catch (err) {
      renderErrorPanel(host, {
        message: err instanceof Error ? err.message : String(err),
        stack: err instanceof Error ? err.stack : undefined,
        timestamp: new Date().toISOString()
      });
      return () => {
        /* isolated failure */
      };
    }
  };

  const router = createHashRouter((route: RouteMatch) => {
    homeLink.setAttribute('aria-current', route.view === 'home' ? 'page' : 'false');
    expsLink.setAttribute(
      'aria-current',
      route.view === 'experiments' || route.view === 'experiment' ? 'page' : 'false'
    );

    if (route.view === 'home') {
      renderHome();
      return;
    }
    if (route.view === 'experiments') {
      renderExperimentList();
      return;
    }
    if (route.view === 'experiment') {
      const exp = deps.registry.getExperiment(route.id);
      if (!exp) {
        renderNotFound(`/experiments/${route.id}`);
        return;
      }
      return mountExperimentSafe(exp);
    }
    if (route.view === 'feature') {
      const feat = deps.registry.getFeatureByRoute(route.route);
      if (!feat) {
        renderNotFound(route.route);
        return;
      }
      main.innerHTML = '';
      const cleanup = feat.mount({
        container: main,
        store: deps.store,
        announce: (msg) => announcer.announce(msg),
        toast: (msg, kind) => toasts.show(msg, kind),
        experiments: deps.registry.listExperiments(),
        theme: deps.theme
      });
      return () => cleanup?.dispose?.();
    }
    renderNotFound(route.path);
  });

  const showUpdateBanner = (applyUpdate: () => void) => {
    const bar = document.createElement('div');
    bar.className = 'system-banner system-banner--info';
    bar.setAttribute('role', 'status');
    const txt = document.createElement('span');
    txt.textContent = t('pwa.updateAvailable');
    const btn = Button({
      label: t('pwa.reload'),
      variant: 'primary',
      onClick: applyUpdate
    });
    bar.append(txt, btn);
    bannerHost.append(bar);
  };

  const showMemoryFallbackBanner = (reason: string) => {
    const bar = document.createElement('div');
    bar.className = 'system-banner system-banner--warning';
    bar.setAttribute('role', 'alert');
    bar.textContent = `${t('storage.memoryFallback')} (${reason})`;
    bannerHost.append(bar);
  };

  if (deps.store.isMemoryFallback()) {
    showMemoryFallbackBanner(deps.store.getFallbackReason() ?? 'Unavailable');
  }

  return {
    router,
    showUpdateBanner,
    showMemoryFallbackBanner,
    showFatalError(message: string, stack?: string) {
      renderErrorPanel(main, { message, stack, timestamp: new Date().toISOString() });
    },
    dispose() {
      router.dispose();
      shortcuts.dispose();
      announcer.dispose();
      toasts.dispose();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    }
  };
}
