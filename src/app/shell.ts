/**
 * Application Shell:
 * Preserves tasteskill Home landing page (header.nav, main#top sections, footer.closing)
 * and dynamically renders Catalog (#/experiments), Experiment Workbenches (#/experiments/exp-NN),
 * Features, and 404 routes inside <main id="top"> using the exact same design system.
 */
import type { LabStore } from '../core/storage/store.js';
import type { ExperimentDefinition } from '../experiments/types.js';
import { createLiveAnnouncer, ShortcutManager } from '../ui/a11y.js';
import { Button, Card, StatusBadge, createToastManager } from '../ui/components/index.js';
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
  const footerHost = document.getElementById('contact') ?? undefined;
  const announcer = createLiveAnnouncer(footerHost);
  const toasts = createToastManager();
  const shortcuts = new ShortcutManager();

  const onRouteLinkClick = (e: MouseEvent) => {
    const target = e.target instanceof Element ? e.target.closest('a[data-route]') : null;
    if (!(target instanceof HTMLAnchorElement)) return;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const route = target.dataset.route;
    if (!route) return;
    e.preventDefault();
    router.navigate(route);
  };
  document.addEventListener('click', onRouteLinkClick);

  // Locate tasteskill shell landmarks from index.html, or construct minimal fallback if tested isolated
  let bannerHost = document.getElementById('banner-host');
  if (!bannerHost) {
    bannerHost = document.createElement('div');
    bannerHost.id = 'banner-host';
    bannerHost.className = 'banner-host';
    deps.root.append(bannerHost);
  }

  let main = document.getElementById('top');
  if (!main) {
    main = document.createElement('main');
    main.id = 'top';
    main.tabIndex = -1;
    deps.root.append(main);
  }

  // Stash initial static tasteskill Home DOM nodes via move (not clone) so mounted diagrams/fx/moments survive route switches
  const homeStash = document.createDocumentFragment();
  let stashCaptured = main.childNodes.length === 0;
  let showingHome = main.childNodes.length > 0;
  let stashNeedsKitInit = false;

  const offlineBadge =
    document.getElementById('offline-status-badge') ??
    (() => {
      const b = StatusBadge(
        navigator.onLine ? t('status.online') : t('status.offline'),
        navigator.onLine ? 'success' : 'warning'
      );
      b.id = 'offline-status-badge';
      return b;
    })();

  const themeBtn = document.getElementById('theme-toggle-btn');
  if (themeBtn) {
    themeBtn.textContent = `Theme: ${deps.theme.getMode()}`;
    themeBtn.addEventListener('click', () => {
      const next = deps.theme.cycle();
      themeBtn.textContent = `Theme: ${next}`;
      announcer.announce(`Theme changed to ${next}`);
    });
  }

  const setOnlineStatus = (online: boolean) => {
    offlineBadge.textContent = online ? t('status.online') : t('status.offline');
    offlineBadge.className = `badge badge--${online ? 'success' : 'warning'}`;
    announcer.announce(online ? 'Connection online' : 'Working offline');
  };
  setOnlineStatus(navigator.onLine);
  const onOnline = () => setOnlineStatus(true);
  const onOffline = () => setOnlineStatus(false);
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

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

  let firstBoot = true;

  const renderHome = () => {
    delete document.documentElement.dataset.routeView;
    if (firstBoot && showingHome) {
      firstBoot = false;
      return;
    }
    firstBoot = false;
    if (showingHome) {
      return;
    }
    main.innerHTML = '';
    if (homeStash.childNodes.length > 0) {
      main.append(homeStash);
      showingHome = true;
      window.scrollTo(0, 0);
      window.dispatchEvent(new Event('resize'));
      if (stashNeedsKitInit) {
        stashNeedsKitInit = false;
        const loadKit = (p: string) => import(/* @vite-ignore */ new URL(p, document.baseURI).href);
        void loadKit('assets/system.js').then((m) =>
          (m as { default?: { init?: () => void } }).default?.init?.()
        );
        void loadKit('assets/diagrams/diagram.js').then((m) =>
          (m as { default?: { auto?: (root: Document) => void } }).default?.auto?.(document)
        );
      }
      return;
    }
    showingHome = true;
    // Isolated fallback when mounted without index.html
    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    const h1 = document.createElement('h1');
    h1.textContent = 'Physics workbench for CBIT labs';
    wrap.append(h1);
    main.append(wrap);
  };

  const makeAppContainer = (): HTMLDivElement => {
    document.documentElement.dataset.routeView = 'app';
    if (showingHome || !stashCaptured) {
      if (document.documentElement.dataset.ready !== '1') {
        stashNeedsKitInit = true;
      }
      while (main.firstChild) {
        homeStash.append(main.firstChild);
      }
      stashCaptured = true;
      showingHome = false;
    } else {
      main.innerHTML = '';
    }
    const outer = document.createElement('div');
    outer.className = 'app-view';
    const wrap = document.createElement('div');
    wrap.className = 'wrap';
    outer.append(wrap);
    main.append(outer);
    window.scrollTo(0, 0);
    return wrap;
  };

  const renderExperimentList = () => {
    firstBoot = false;
    const allExps = deps.registry.listExperiments();
    const wrap = makeAppContainer();

    const header = document.createElement('header');
    header.className = 'exp-header';
    const h1 = document.createElement('h1');
    h1.textContent = 'Prescribed Experiments (1–15)';
    const sub = document.createElement('p');
    sub.className = 'aim-box';
    sub.textContent =
      'All fifteen setups in exact CBIT 26PYC02 (R26) Handbook order with 3D apparatus, physics calculations, and viva questions.';
    header.append(h1, sub);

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

      const actionWrap = document.createElement('div');
      actionWrap.className = 'btn-row';
      const launch = document.createElement('a');
      launch.href = `#/experiments/${exp.id}`;
      launch.className = 'btn btn--primary';
      launch.textContent = 'Open Experiment';
      actionWrap.append(launch);

      card.append(top, title, aim, meta, actionWrap);
      list.append(card);
    }

    wrap.append(header, list);
  };

  const renderNotFound = (badPath: string) => {
    firstBoot = false;
    const wrap = makeAppContainer();
    const h1 = document.createElement('h1');
    h1.textContent = t('notFound.title');
    const p = document.createElement('p');
    p.textContent = `${t('notFound.body')} (${badPath})`;
    const home = document.createElement('a');
    home.href = '#/';
    home.className = 'btn btn--primary';
    home.textContent = t('notFound.home');
    wrap.append(Card(undefined, [h1, p, home]));
  };

  const mountExperimentSafe = (exp: ExperimentDefinition): (() => void) => {
    firstBoot = false;
    const wrap = makeAppContainer();
    const host = document.createElement('div');
    host.className = 'experiment-host';
    wrap.append(host);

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

  const updateNavCurrent = (route: RouteMatch) => {
    const expNav = document.querySelector('header.nav a[href="#/experiments"]');
    const catNav = document.querySelector('header.nav .nav__actions a[href="#/experiments"]');
    const isExp = route.view === 'experiments' || route.view === 'experiment';
    expNav?.setAttribute('aria-current', isExp ? 'page' : 'false');
    catNav?.setAttribute('aria-current', route.view === 'experiments' ? 'page' : 'false');
  };

  const router = createHashRouter((route: RouteMatch) => {
    updateNavCurrent(route);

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
      firstBoot = false;
      const feat = deps.registry.getFeatureByRoute(route.route);
      if (!feat) {
        renderNotFound(route.route);
        return;
      }
      const wrap = makeAppContainer();
      const cleanup = feat.mount({
        container: wrap,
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
      const wrap = makeAppContainer();
      renderErrorPanel(wrap, { message, stack, timestamp: new Date().toISOString() });
    },
    dispose() {
      router.dispose();
      shortcuts.dispose();
      announcer.dispose();
      toasts.dispose();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      document.removeEventListener('click', onRouteLinkClick);
    }
  };
}
