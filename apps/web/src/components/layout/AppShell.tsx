import React, { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigationType } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Menu, Accessibility, Contrast, Languages, UserRound } from 'lucide-react';
import { motion } from 'motion/react';
import type { LanguageCode } from '@thiran/contracts';
import { applyThemeToDocument, resolveThemeFromPathname } from '@/themes/routeThemes';
import { SUPPORTED_LANGUAGES } from '@/i18n/regionalLanguages';
import { useAppContext } from '@/context/AppContext';
import { DrawerDialog } from '@/components/ui/DrawerDialog';
import { ThiranLogoMark } from '@/components/layout/ThiranLogoMark';
import { cn } from '@/lib/cn';

const ATHLETE_NAV_ITEMS = [
  { to: '/', key: 'nav.home', end: true },
  { to: '/discover', key: 'nav.discover', end: false },
  { to: '/assess', key: 'nav.assess', end: false },
  { to: '/battery', key: 'nav.battery', end: false },
  { to: '/learn', key: 'nav.learn', end: false },
  { to: '/trainer', key: 'nav.trainer', end: false },
  { to: '/opportunities', key: 'nav.trials', end: false },
  { to: '/leaderboard', key: 'nav.leaderboard', end: false },
  { to: '/progress', key: 'nav.progress', end: false },
] as const;

const ADMIN_NAV_ITEMS = [
  { to: '/admin', key: 'nav.adminConsole', end: true },
  { to: '/messages', key: 'nav.sendMessage', end: false },
  { to: '/progress', key: 'nav.playersProgress', end: false },
  { to: '/leaderboard', key: 'nav.leaderboard', end: false },
] as const;

const SCROLL_MEMORY_KEY = 'thiran.scrollPositions.v1';

function readScrollMap(): Record<string, number> {
  try {
    const raw = window.sessionStorage.getItem(SCROLL_MEMORY_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

function writeScrollPosition(key: string, y: number): void {
  scrollMemoryCache[key] = y;
}

const scrollMemoryCache: Record<string, number> = {};

function flushScrollMap(): void {
  try {
    const existing = readScrollMap();
    window.sessionStorage.setItem(
      SCROLL_MEMORY_KEY,
      JSON.stringify({ ...existing, ...scrollMemoryCache })
    );
  } catch {
    // ignore
  }
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const location = useLocation();
  const navigationType = useNavigationType();
  const { t } = useTranslation();
  const { preferences, setLanguage, effectiveReducedMotion, setReducedMotion, currentProfile } = useAppContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [highContrast, setHighContrast] = useState(false);
  const currentLocationKeyRef = useRef<string>(location.key || location.pathname);
  const scrollLockRef = useRef<boolean>(false);

  useEffect(() => {
    document.documentElement.setAttribute('data-high-contrast', highContrast ? 'true' : 'false');
  }, [highContrast]);

  const theme = resolveThemeFromPathname(location.pathname);
  const isAdmin = currentProfile.role === 'admin';
  const navItems = isAdmin ? ADMIN_NAV_ITEMS : ATHLETE_NAV_ITEMS;

  // Apply route palette CSS tokens whenever route changes
  useEffect(() => {
    applyThemeToDocument(theme);
  }, [theme]);

  // Persist scroll position with idle debounce so scrolling stays 60-120fps smooth
  useEffect(() => {
    const key = `${location.pathname}${location.search}`;
    currentLocationKeyRef.current = key;
    let flushTimer: number | null = null;

    const handleScroll = () => {
      if (scrollLockRef.current) return;
      writeScrollPosition(key, window.scrollY);
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
      }
      flushTimer = window.setTimeout(flushScrollMap, 180);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      if (flushTimer !== null) {
        window.clearTimeout(flushTimer);
      }
      flushScrollMap();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [location.pathname, location.search]);

  useEffect(() => {
    const key = `${location.pathname}${location.search}`;
    scrollLockRef.current = true;
    let releaseTimer = 0;

    if (navigationType === 'POP') {
      const savedY = scrollMemoryCache[key] ?? readScrollMap()[key] ?? 0;
      const restore = () => window.scrollTo({ top: savedY, behavior: 'auto' });
      const raf1 = window.requestAnimationFrame(() => {
        restore();
        window.requestAnimationFrame(() => {
          restore();
          releaseTimer = window.setTimeout(() => {
            scrollLockRef.current = false;
          }, 120);
        });
      });
      return () => {
        window.cancelAnimationFrame(raf1);
        window.clearTimeout(releaseTimer);
      };
    }

    if (!location.hash) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
    releaseTimer = window.setTimeout(() => {
      scrollLockRef.current = false;
    }, 120);
    return () => window.clearTimeout(releaseTimer);
  }, [location.pathname, location.search, location.hash, navigationType]);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [location.pathname]);

  const toggleLanguage = () => {
    setLanguage(preferences.language === 'en' ? 'ta' : 'en');
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--text)]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-[var(--accent)] focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-[var(--on-accent)]"
      >
        {t('app.skipToContent')}
      </a>

      <header className="sticky top-0 z-50 border-b border-[var(--border)]/60 bg-[var(--bg)]/55 backdrop-blur-xl shadow-[0_4px_24px_rgba(0,0,0,0.04)]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
          {/* Familiar left logo anchor */}
          <Link
            to={isAdmin ? '/admin' : '/'}
            className="flex shrink-0 items-center gap-2.5 rounded-xl px-1.5 py-1 font-display-heading text-lg font-extrabold tracking-tight text-[var(--text)] transition-transform hover:scale-[1.02]"
          >
            <ThiranLogoMark className="h-8 w-8 shrink-0 rounded-lg shadow-md" />
            <span>{t('app.name')}</span>
          </Link>

          {/* Liquid-flow transparent desktop navigation toggle bar */}
          <nav
            aria-label="Primary"
            className="hidden md:flex items-center gap-1 rounded-2xl border border-white/30 bg-[var(--surface)]/45 p-1 backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.35)]"
          >
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative whitespace-nowrap rounded-xl px-2 lg:px-2.5 py-1.5 text-xs font-semibold transition-colors',
                    isActive
                      ? 'text-[var(--on-accent)]'
                      : 'text-[var(--text)]/80 hover:text-[var(--text)]'
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    {isActive && (
                      <motion.span
                        layoutId="nav-liquid-pill"
                        transition={
                          effectiveReducedMotion
                            ? { duration: 0 }
                            : { type: 'spring', stiffness: 420, damping: 32 }
                        }
                        className="absolute inset-0 rounded-xl bg-[var(--accent)]/92 shadow-sm backdrop-blur-sm"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">{t(item.key)}</span>
                  </>
                )}
              </NavLink>
            ))}
          </nav>

          {/* Right controls: Profile/Login + Language switcher + Reduced Motion + Mobile Menu */}
          <div className="flex items-center gap-2">
            <Link
              to="/login"
              data-testid="nav-login-link"
              className="hidden sm:inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-white/30 bg-[var(--surface)]/45 px-3 py-1.5 text-xs font-bold text-[var(--text)] backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)] transition-opacity hover:opacity-90"
            >
              <UserRound className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="max-w-[96px] truncate">
                {currentProfile.role === 'guest'
                  ? t('nav.login')
                  : currentProfile.role === 'admin'
                    ? `${t('roles.admin')}`
                    : currentProfile.name}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setHighContrast((h) => !h)}
              aria-pressed={highContrast}
              title="High contrast mode (WCAG AA)"
              aria-label="Toggle high contrast mode"
              data-testid="high-contrast-toggle"
              className={cn(
                'hidden sm:inline-flex min-h-10 items-center justify-center rounded-xl border px-2.5 py-1.5 text-xs font-semibold backdrop-blur-md cursor-pointer',
                highContrast
                  ? 'border-[#FFFF00] bg-[#FFFF00] text-black'
                  : 'border-white/30 bg-[var(--surface)]/45 text-[var(--text)]/80 hover:text-[var(--text)]'
              )}
            >
              <Contrast className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={toggleLanguage}
              aria-label={`${t('app.languageLabel')}: ${
                preferences.language === 'en' ? 'English, switch to Tamil' : 'Tamil, switch to English'
              }`}
              data-testid="language-switcher"
              className="inline-flex min-h-10 whitespace-nowrap items-center gap-1.5 rounded-xl border border-white/30 bg-[var(--surface)]/45 px-3 py-1.5 text-sm font-bold text-[var(--text)] backdrop-blur-md shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)] transition-opacity hover:opacity-90 cursor-pointer"
            >
              <Languages className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{preferences.language === 'en' ? 'தமிழ்' : 'EN'}</span>
            </button>

            <button
              type="button"
              onClick={() => setReducedMotion(!preferences.reducedMotion)}
              aria-pressed={effectiveReducedMotion}
              title={t('app.reducedMotion')}
              aria-label={t('app.reducedMotion')}
              className={cn(
                'hidden sm:inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold backdrop-blur-md cursor-pointer',
                effectiveReducedMotion
                  ? 'border-[var(--accent)] bg-[var(--accent)]/90 text-[var(--on-accent)]'
                  : 'border-white/30 bg-[var(--surface)]/45 text-[var(--text)]/80 hover:text-[var(--text)] shadow-[inset_0_1px_1px_rgba(255,255,255,0.3)]'
              )}
            >
              <Accessibility className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline whitespace-nowrap">{t('app.reducedMotion')}</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label={t('app.menuOpen')}
              data-testid="mobile-menu-button"
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/30 bg-[var(--surface)]/45 text-[var(--text)] backdrop-blur-md md:hidden cursor-pointer"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      <DrawerDialog
        open={mobileMenuOpen}
        onOpenChange={setMobileMenuOpen}
        title={t('app.name')}
        description={t('app.tagline')}
        side="right"
        closeLabel={t('app.menuClose')}
      >
        <nav aria-label="Mobile navigation" className="flex flex-col gap-2">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'rounded-xl px-4 py-3 text-base font-semibold transition-colors',
                  isActive
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface)] text-[var(--text)]'
                )
              }
            >
              {t(item.key)}
            </NavLink>
          ))}
          <NavLink
            to="/login"
            className={({ isActive }) =>
              cn(
                'rounded-xl px-4 py-3 text-base font-semibold transition-colors',
                isActive
                  ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                  : 'bg-[var(--surface)] text-[var(--text)]'
              )
            }
          >
            {currentProfile.role === 'guest' ? t('nav.login') : `${currentProfile.name} (${currentProfile.role})`}
          </NavLink>
        </nav>

        <div className="mt-6 space-y-3 border-t border-[var(--border)] pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
            {t('app.displaySettings')}
          </p>
          <label className="block text-xs font-semibold text-[var(--text-muted)]">
            Language (7 regional Indian languages)
            <select
              value={preferences.language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              data-testid="regional-language-select"
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-sm text-[var(--text)]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => setHighContrast((h) => !h)}
            aria-pressed={highContrast}
            className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--text)] cursor-pointer"
          >
            <span>High contrast (WCAG AA)</span>
            <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--on-accent)]">
              {highContrast ? 'ON' : 'OFF'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setReducedMotion(!preferences.reducedMotion)}
            aria-pressed={effectiveReducedMotion}
            className="flex w-full items-center justify-between rounded-xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-sm font-semibold text-[var(--text)] cursor-pointer"
          >
            <span>{t('app.reducedMotion')}</span>
            <span className="rounded-md bg-[var(--accent)] px-2 py-0.5 text-xs font-bold text-[var(--on-accent)]">
              {effectiveReducedMotion ? 'ON' : 'OFF'}
            </span>
          </button>
        </div>
      </DrawerDialog>

      <main id="main-content" className="flex-1 overflow-x-clip">
        <div
          key={effectiveReducedMotion ? 'static' : location.pathname}
          className={effectiveReducedMotion ? 'min-h-full' : 'thiran-route-enter min-h-full'}
        >
          {children}
        </div>
      </main>

      {/* Global Platform Utility Bar: Official Battery, Coach Batch Queue, Legal/DPDP & 7-Language Switcher */}
      <div className="border-t border-[var(--border)]/50 bg-[var(--surface)]/80 px-4 py-3 text-xs text-[var(--text-muted)] backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <nav aria-label="Platform links" className="flex flex-wrap items-center gap-3 font-semibold">
            <Link to="/coach" className="hover:text-[var(--accent)]">Coach &amp; Queue</Link>
            <Link to="/legal" className="hover:text-[var(--accent)]">Privacy &amp; DPDP</Link>
            <Link to="/legal" className="hover:text-[var(--accent)]">Erase Data</Link>
          </nav>

          <div className="flex items-center gap-2">
            <Languages className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
            <select
              aria-label="Choose regional language"
              value={preferences.language}
              onChange={(e) => setLanguage(e.target.value as LanguageCode)}
              data-testid="footer-language-select"
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>
    </div>
  );
}
