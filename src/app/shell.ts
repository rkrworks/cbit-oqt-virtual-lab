/**
 * Application Shell:
 * Clean academic-lab layout mounted inside #app:
 * - Desktop left sidebar (grouped experiments by category with status badges)
 * - Mobile collapsible drawer + bottom tab bar
 * - Minimal header (current setup name, online/offline badge, theme toggle)
 * - Main content area with empty, loading, error, and 404 states
 * - Clean footer with plain hash routes (zero ?lab= parameters)
 */
import type { LabStore } from '../core/storage/store.js';
import type { ExperimentDefinition } from '../experiments/types.js';
import { createLiveAnnouncer, ShortcutManager } from '../ui/a11y.js';
import { Button, StatusBadge, createToastManager } from '../ui/components/index.js';
import { renderErrorPanel } from './errors.js';
import { t } from './i18n.js';
import type { AppRegistry } from './registry.js';
import { createHashRouter, type RouteMatch, type RouterHandle } from './router.js';
import type { ThemeController } from './theme.js';
import { mountWorkbenchView } from './workbenchView.js';

function statusBadgeMeta(status: ExperimentDefinition['status']): {
  readonly label: string;
  readonly variant: 'neutral' | 'success' | 'warning';
} {
  if (status === 'planned') return { label: 'PLAN', variant: 'neutral' };
  if (status === 'stable') return { label: 'LIVE', variant: 'success' };
  if (status === 'alpha') return { label: 'ALPHA', variant: 'warning' };
  return { label: 'BETA', variant: 'success' };
}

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
  deps.root.innerHTML = '';

  const announcer = createLiveAnnouncer(deps.root);
  const toasts = createToastManager();
  const shortcuts = new ShortcutManager();

  // Skip-to-content link
  const skipLink = document.createElement('a');
  skipLink.href = '#main-content';
  skipLink.className = 'skip-link';
  skipLink.textContent = 'Skip to main content';

  // Shell Grid
  const shellGrid = document.createElement('div');
  shellGrid.className = 'lab-shell';

  // Mobile sidebar backdrop
  const backdrop = document.createElement('div');
  backdrop.className = 'sidebar-backdrop';

  // Left Sidebar (Desktop persistent, Mobile drawer)
  const sidebar = document.createElement('aside');
  sidebar.id = 'lab-sidebar';
  sidebar.className = 'lab-sidebar';
  sidebar.setAttribute('aria-label', 'Lab navigation');

  const brand = document.createElement('a');
  brand.href = '#/';
  brand.className = 'sidebar-brand';
  const brandTitle = document.createElement('span');
  brandTitle.className = 'sidebar-brand__title';
  brandTitle.textContent = t('app.title');
  const brandSub = document.createElement('span');
  brandSub.className = 'sidebar-brand__sub';
  brandSub.textContent = '26PYC02 · R26 · CBIT';
  brand.append(brandTitle, brandSub);

  const primarySection = document.createElement('nav');
  primarySection.className = 'sidebar-section';
  primarySection.setAttribute('aria-label', 'Workspace sections');
  const primaryLabel = document.createElement('p');
  primaryLabel.className = 'sidebar-section__label';
  primaryLabel.textContent = 'Workspace';

  const navHome = document.createElement('a');
  navHome.href = '#/';
  navHome.className = 'sidebar-link';
  navHome.dataset.navKey = 'home';
  navHome.textContent = t('nav.home');

  const navWorkbench = document.createElement('a');
  navWorkbench.href = '#/workbench';
  navWorkbench.className = 'sidebar-link';
  navWorkbench.dataset.navKey = 'workbench';
  navWorkbench.textContent = 'Workbench';

  const navCatalog = document.createElement('a');
  navCatalog.href = '#/experiments';
  navCatalog.className = 'sidebar-link';
  navCatalog.dataset.navKey = 'experiments';
  navCatalog.textContent = `${t('nav.experiments')} (15)`;

  primarySection.append(primaryLabel, navHome, navWorkbench, navCatalog);

  // Experiments grouped by category
  const allExps = deps.registry.listExperiments();
  const byCategory = new Map<string, ExperimentDefinition[]>();
  for (const exp of allExps) {
    const group = byCategory.get(exp.category) ?? [];
    group.push(exp);
    byCategory.set(exp.category, group);
  }

  const expNav = document.createElement('nav');
  expNav.className = 'sidebar-section';
  expNav.setAttribute('aria-label', 'Experiments by category');

  const expLinks = new Map<string, HTMLAnchorElement>();
  for (const [category, items] of byCategory) {
    const catLabel = document.createElement('p');
    catLabel.className = 'sidebar-section__label';
    catLabel.textContent = category;
    expNav.append(catLabel);

    for (const exp of items) {
      const a = document.createElement('a');
      a.href = `#/experiments/${exp.id}`;
      a.className = 'sidebar-link';
      a.dataset.expLink = exp.id;

      const num = document.createElement('span');
      num.className = 'sidebar-link__num';
      num.textContent = String(exp.number).padStart(2, '0');

      const txt = document.createElement('span');
      txt.className = 'sidebar-link__text';
      txt.textContent = exp.title;

      const meta = statusBadgeMeta(exp.status);
      const badge = StatusBadge(meta.label, meta.variant);

      a.append(num, txt, badge);
      expLinks.set(exp.id, a);
      expNav.append(a);
    }
  }

  const sidebarStatus = document.createElement('div');
  sidebarStatus.className = 'sidebar-status';
  const sidebarStatusLbl = document.createElement('span');
  sidebarStatusLbl.textContent = 'Cache status';
  const offlineBadge = StatusBadge(
    navigator.onLine ? t('status.online') : t('status.offline'),
    navigator.onLine ? 'success' : 'warning'
  );
  offlineBadge.id = 'offline-status-badge';
  offlineBadge.setAttribute('aria-live', 'polite');
  sidebarStatus.append(sidebarStatusLbl, offlineBadge);

  sidebar.append(brand, primarySection, expNav, sidebarStatus);

  // Right Body Column: Banner + Header + Main + Footer
  const bodyCol = document.createElement('div');
  bodyCol.className = 'lab-body';

  const bannerHost = document.createElement('div');
  bannerHost.id = 'banner-host';
  bannerHost.className = 'banner-host';

  // Minimal Header: current setup name + online/offline badge + theme toggle
  const header = document.createElement('header');
  header.className = 'lab-header';

  const headerLeft = document.createElement('div');
  headerLeft.className = 'lab-header__left';

  let drawerOpen = false;
  const setDrawer = (open: boolean) => {
    drawerOpen = open;
    sidebar.classList.toggle('is-open', open);
    backdrop.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
  };

  const menuBtn = Button({
    label: 'Menu',
    ariaLabel: 'Toggle experiments sidebar menu',
    onClick: () => setDrawer(!drawerOpen)
  });
  menuBtn.classList.add('mobile-menu-btn', 'btn--compact');
  menuBtn.setAttribute('aria-controls', 'lab-sidebar');
  menuBtn.setAttribute('aria-expanded', 'false');

  backdrop.addEventListener('click', () => setDrawer(false));
  sidebar.addEventListener('click', (e) => {
    if (drawerOpen && e.target instanceof Element && e.target.closest('a')) {
      setDrawer(false);
    }
  });

  const headerContext = document.createElement('span');
  headerContext.id = 'header-context-title';
  headerContext.className = 'lab-header__context';
  headerContext.textContent = t('app.title');

  headerLeft.append(menuBtn, headerContext);

  const headerControls = document.createElement('div');
  headerControls.className = 'lab-header__controls';

  const themeBtn = Button({
    label: `Theme: ${deps.theme.getMode()}`,
    ariaLabel: 'Switch colour theme between system, dark, and light',
    onClick: () => {
      const next = deps.theme.cycle();
      themeBtn.textContent = `Theme: ${next}`;
      announcer.announce(`Theme changed to ${next}`);
    }
  });
  themeBtn.id = 'theme-toggle-btn';
  themeBtn.classList.add('btn--compact');

  headerControls.append(themeBtn);
  header.append(headerLeft, headerControls);

  const main = document.createElement('main');
  main.id = 'main-content';
  main.className = 'lab-main';
  main.tabIndex = -1;

  skipLink.addEventListener('click', (e) => {
    e.preventDefault();
    main.focus();
    main.scrollIntoView();
  });

  // Clean Footer with plain hash routes (M3: zero ?lab= tracking params)
  const footer = document.createElement('footer');
  footer.className = 'lab-footer';
  const footerInner = document.createElement('div');
  footerInner.className = 'lab-footer__inner';

  const footerMeta = document.createElement('p');
  footerMeta.style.margin = '0';
  footerMeta.textContent =
    'CBIT (Autonomous), Hyderabad · Dept. of Physics · Optics & Quantum Technology Lab (26PYC02, R26)';

  const footerNav = document.createElement('nav');
  footerNav.className = 'lab-footer__nav';
  footerNav.setAttribute('aria-label', 'Footer navigation');

  const fHome = document.createElement('a');
  fHome.href = '#/';
  fHome.textContent = 'Home';

  const fWorkbench = document.createElement('a');
  fWorkbench.href = '#/workbench';
  fWorkbench.textContent = 'Workbench';

  const fCatalog = document.createElement('a');
  fCatalog.href = '#/experiments';
  fCatalog.textContent = 'All 15 Setups';

  footerNav.append(fHome, fWorkbench, fCatalog);
  footerInner.append(footerMeta, footerNav);
  footer.append(footerInner);

  bodyCol.append(bannerHost, header, main, footer);
  shellGrid.append(backdrop, sidebar, bodyCol);
  deps.root.append(skipLink, shellGrid);

  // Mobile Bottom Tab Bar
  const mobileBar = document.createElement('nav');
  mobileBar.className = 'mobile-tabbar';
  mobileBar.setAttribute('aria-label', 'Mobile navigation');

  const mHome = document.createElement('a');
  mHome.href = '#/';
  mHome.className = 'mobile-tabbar__item';
  mHome.dataset.navKey = 'home';
  mHome.textContent = 'Home';

  const mWorkbench = document.createElement('a');
  mWorkbench.href = '#/workbench';
  mWorkbench.className = 'mobile-tabbar__item';
  mWorkbench.dataset.navKey = 'workbench';
  mWorkbench.textContent = 'Workbench';

  const mCatalog = document.createElement('a');
  mCatalog.href = '#/experiments';
  mCatalog.className = 'mobile-tabbar__item';
  mCatalog.dataset.navKey = 'experiments';
  mCatalog.textContent = 'Setups';

  const mMenu = document.createElement('button');
  mMenu.type = 'button';
  mMenu.className = 'mobile-tabbar__item';
  mMenu.textContent = 'List';
  mMenu.setAttribute('aria-label', 'Open full experiments list drawer');
  mMenu.addEventListener('click', () => setDrawer(!drawerOpen));

  mobileBar.append(mHome, mWorkbench, mCatalog, mMenu);
  bodyCol.append(mobileBar);

  // Online / Offline connectivity listeners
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
    key: 'w',
    altKey: true,
    description: 'Go to Workbench',
    handler: () => router.navigate('#/workbench')
  });
  shortcuts.register({
    key: 'e',
    altKey: true,
    description: 'Go to Experiment List',
    handler: () => router.navigate('#/experiments')
  });

  const updateActiveNav = (route: RouteMatch) => {
    const clearCurrent = (el: Element) => el.removeAttribute('aria-current');
    [navHome, navWorkbench, navCatalog, mHome, mWorkbench, mCatalog].forEach(clearCurrent);
    for (const link of expLinks.values()) clearCurrent(link);

    if (route.view === 'home') {
      navHome.setAttribute('aria-current', 'page');
      mHome.setAttribute('aria-current', 'page');
    } else if (route.view === 'workbench') {
      navWorkbench.setAttribute('aria-current', 'page');
      mWorkbench.setAttribute('aria-current', 'page');
    } else if (route.view === 'experiments') {
      navCatalog.setAttribute('aria-current', 'page');
      mCatalog.setAttribute('aria-current', 'page');
    } else if (route.view === 'experiment') {
      expLinks.get(route.id)?.setAttribute('aria-current', 'page');
    }
  };

  const buildExperimentCard = (exp: ExperimentDefinition, ctaLabel: string): HTMLElement => {
    const card = document.createElement('article');
    card.className = 'card exp-card';

    const top = document.createElement('div');
    top.className = 'exp-card__top';
    const badgeMeta = statusBadgeMeta(exp.status);
    top.append(
      StatusBadge(`EXP ${String(exp.number).padStart(2, '0')} · p.${exp.manualPage}`),
      StatusBadge(badgeMeta.label, badgeMeta.variant)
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
    meta.style.margin = '0';
    meta.textContent = `${exp.category} · ${exp.apparatus.length} apparatus · ${exp.formulas.length} formulas · ${exp.viva.length} viva Q&As`;

    const actionWrap = document.createElement('div');
    actionWrap.className = 'btn-row';
    const launch = document.createElement('a');
    launch.href = `#/experiments/${exp.id}`;
    launch.className = 'btn btn--primary';
    launch.textContent = ctaLabel;
    actionWrap.append(launch);

    card.append(top, title, aim, meta, actionWrap);
    return card;
  };

  // Real, data-driven Home view (H3: zero marketing mockups or unproven claims)
  const renderHome = () => {
    headerContext.textContent = t('app.title');
    main.innerHTML = '';

    const exps = deps.registry.listExperiments();
    const totalApparatus = exps.reduce((sum, e) => sum + e.apparatus.length, 0);
    const totalFormulas = exps.reduce((sum, e) => sum + e.formulas.length, 0);
    const totalViva = exps.reduce((sum, e) => sum + e.viva.length, 0);

    const hero = document.createElement('section');
    hero.className = 'card page-header';

    const h1 = document.createElement('h1');
    h1.textContent = 'Optics & Quantum Technology Virtual Lab';

    const lead = document.createElement('p');
    lead.className = 'aim-box';
    lead.textContent =
      'Interactive 3D practice workbench for CBIT Course 26PYC02 (Regulation R26). Every aim, apparatus list, formula, manual discrepancy note, and viva question is loaded directly from the CBIT 26PYC02 Lab Handbook dataset.';

    const stats = document.createElement('div');
    stats.className = 'stats-row';
    const statItems: readonly [string, string][] = [
      [String(exps.length), 'Prescribed Setups'],
      [String(totalApparatus), 'Labelled Apparatus Items'],
      [String(totalFormulas), 'Handbook Formulas'],
      [String(totalViva), 'Viva-Voce Q&As']
    ];
    for (const [val, label] of statItems) {
      const tile = document.createElement('div');
      tile.className = 'stat-tile';
      const v = document.createElement('span');
      v.className = 'stat-tile__value';
      v.textContent = val;
      const l = document.createElement('span');
      l.className = 'stat-tile__label';
      l.textContent = label;
      tile.append(v, l);
      stats.append(tile);
    }

    const disclaimer = document.createElement('div');
    disclaimer.className = 'disclaimer-box';
    disclaimer.setAttribute('role', 'note');
    disclaimer.innerHTML =
      '<strong>Practice Aid Notice:</strong> This is an unofficial exam-preparation tool for CBIT students. Readings produced by the simulator are explicitly tagged <strong>SIMULATED</strong>, handbook worked-example tables are tagged <strong>ILLUSTRATIVE SAMPLE DATA</strong>, and your manual bench entries are tagged <strong>REAL MEASUREMENT</strong>.';

    const ctaRow = document.createElement('div');
    ctaRow.className = 'btn-row';
    const wbLink = document.createElement('a');
    wbLink.href = '#/workbench';
    wbLink.className = 'btn btn--primary';
    wbLink.textContent = 'Open 3D Workbench';

    const catLink = document.createElement('a');
    catLink.href = '#/experiments';
    catLink.className = 'btn';
    catLink.textContent = `Browse All ${exps.length} Setups`;

    ctaRow.append(wbLink, catLink);
    hero.append(h1, lead, stats, disclaimer, ctaRow);

    const gridSection = document.createElement('section');
    gridSection.setAttribute('aria-label', 'All 15 prescribed experiments');
    const gridTitle = document.createElement('h2');
    gridTitle.className = 'card__title';
    gridTitle.textContent = `All ${exps.length} Prescribed Lab Setups`;

    const grid = document.createElement('div');
    grid.className = 'grid-3';
    if (exps.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'muted-text';
      empty.textContent = 'No experiments loaded.';
      gridSection.append(gridTitle, empty);
    } else {
      for (const exp of exps) {
        grid.append(buildExperimentCard(exp, 'Start'));
      }
      gridSection.append(gridTitle, grid);
    }

    main.append(hero, gridSection);
    window.scrollTo(0, 0);
  };

  const renderExperimentList = () => {
    headerContext.textContent = `All ${allExps.length} Experiments`;
    main.innerHTML = '';

    const exps = deps.registry.listExperiments();
    const pageHead = document.createElement('header');
    pageHead.className = 'page-header';
    const h1 = document.createElement('h1');
    h1.textContent = `Prescribed Experiments (1–${exps.length})`;
    const sub = document.createElement('p');
    sub.className = 'aim-box';
    sub.textContent =
      'All fifteen setups in exact CBIT 26PYC02 (R26) Handbook order with 3D apparatus, handbook formulas, precautions, notebook skeletons, and viva questions.';
    pageHead.append(h1, sub);

    const list = document.createElement('div');
    list.className = 'grid-3';
    for (const exp of exps) {
      list.append(buildExperimentCard(exp, 'Open Experiment'));
    }

    main.append(pageHead, list);
    window.scrollTo(0, 0);
  };

  const renderNotFound = (badPath: string) => {
    headerContext.textContent = 'Page Not Found';
    main.innerHTML = '';

    const card = document.createElement('section');
    card.className = 'card';
    const h1 = document.createElement('h1');
    h1.textContent = t('notFound.title');
    const p = document.createElement('p');
    p.textContent = `${t('notFound.body')} (${badPath})`;

    const actions = document.createElement('div');
    actions.className = 'btn-row';
    const home = document.createElement('a');
    home.href = '#/';
    home.className = 'btn btn--primary';
    home.textContent = t('notFound.home');

    const wb = document.createElement('a');
    wb.href = '#/workbench';
    wb.className = 'btn';
    wb.textContent = 'Open Workbench';

    actions.append(home, wb);
    card.append(h1, p, actions);
    main.append(card);
    window.scrollTo(0, 0);
  };

  const router = createHashRouter((route: RouteMatch) => {
    updateActiveNav(route);
    setDrawer(false);

    if (route.view === 'home') {
      renderHome();
      return undefined;
    }

    if (route.view === 'workbench') {
      headerContext.textContent = '3D Lab Workbench';
      main.innerHTML = '';
      return mountWorkbenchView({
        container: main,
        experiments: deps.registry.listExperiments(),
        initialId: route.selectedId,
        store: deps.store,
        announce: (m) => announcer.announce(m),
        toast: (m, tone) => toasts.show(m, tone),
        onSelectExperiment: (exp) => {
          headerContext.textContent = `Workbench · Exp ${String(exp.number).padStart(2, '0')}: ${exp.title}`;
        }
      });
    }

    if (route.view === 'experiments') {
      renderExperimentList();
      return undefined;
    }

    if (route.view === 'experiment') {
      const def = deps.registry.getExperiment(route.id);
      if (!def) {
        renderNotFound(`/experiments/${route.id}`);
        return undefined;
      }
      headerContext.textContent = `Exp ${String(def.number).padStart(2, '0')} · ${def.title}`;
      main.innerHTML = '';
      window.scrollTo(0, 0);
      try {
        const instance = def.mount({
          container: main,
          store: deps.store,
          announce: (m) => announcer.announce(m),
          toast: (m, tone) => toasts.show(m, tone)
        });
        return () => {
          instance.dispose();
        };
      } catch (err) {
        renderErrorPanel(main, {
          message: `Could not load ${def.title}. Please try reloading or selecting another experiment.`,
          stack: err instanceof Error ? err.stack : String(err),
          timestamp: new Date().toISOString()
        });
        return undefined;
      }
    }

    if (route.view === 'feature') {
      const feat = deps.registry.getFeatureByRoute(route.route);
      if (!feat) {
        renderNotFound(route.route);
        return undefined;
      }
      headerContext.textContent = feat.title;
      main.innerHTML = '';
      const cleanup = feat.mount({
        container: main,
        store: deps.store,
        experiments: deps.registry.listExperiments(),
        theme: deps.theme,
        announce: (m) => announcer.announce(m),
        toast: (m, tone) => toasts.show(m, tone)
      });
      return typeof cleanup === 'function' ? cleanup : undefined;
    }

    renderNotFound(route.path);
    return undefined;
  });

  const showUpdateBanner = (applyUpdate: () => void) => {
    bannerHost.innerHTML = '';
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

  const showFatalError = (message: string, stack?: string) => {
    renderErrorPanel(main, { message, stack, timestamp: new Date().toISOString() });
  };

  return {
    router,
    showUpdateBanner,
    showMemoryFallbackBanner,
    showFatalError,
    dispose() {
      router.dispose();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      shortcuts.dispose();
      announcer.dispose();
      toasts.dispose();
    }
  };
}
