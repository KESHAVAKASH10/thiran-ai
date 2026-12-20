import type { RouteThemeId } from '@thiran/contracts';

export interface RouteThemeDefinition {
  id: RouteThemeId;
  routePath: string;
  labelKey: string;
  bg: string;
  surface: string;
  surfaceElevated: string;
  text: string;
  textMuted: string;
  border: string;
  accent: string;
  onAccent: string;
  focusRing: string;
  statusPositive: string;
  statusWarning: string;
  statusDanger: string;
  isDark: boolean;
}

export const ROUTE_THEMES: Record<RouteThemeId, RouteThemeDefinition> = {
  home: {
    id: 'home',
    routePath: '/',
    labelKey: 'nav.home',
    bg: '#E7EEF8',
    surface: '#DAE4F3',
    surfaceElevated: '#FFFFFF',
    text: '#101820',
    textMuted: '#415066',
    border: '#BCCAE0',
    accent: '#A93617',
    onAccent: '#FFFFFF',
    focusRing: '#101820',
    statusPositive: '#166534',
    statusWarning: '#92400E',
    statusDanger: '#991B1B',
    isDark: false,
  },
  discover: {
    id: 'discover',
    routePath: '/discover',
    labelKey: 'nav.discover',
    bg: '#103128',
    surface: '#163F34',
    surfaceElevated: '#1D4D40',
    text: '#F3FAF5',
    textMuted: '#BCE3CA',
    border: '#2F6857',
    accent: '#A8E6BC',
    onAccent: '#0B211B',
    focusRing: '#A8E6BC',
    statusPositive: '#A8E6BC',
    statusWarning: '#FCD34D',
    statusDanger: '#FCA5A5',
    isDark: true,
  },
  assess: {
    id: 'assess',
    routePath: '/assess',
    labelKey: 'nav.assess',
    bg: '#14161D',
    surface: '#1C1F2A',
    surfaceElevated: '#242836',
    text: '#F4F7FC',
    textMuted: '#BAC3D6',
    border: '#363C52',
    accent: '#C6F36C',
    onAccent: '#09111F',
    focusRing: '#C6F36C',
    statusPositive: '#C6F36C',
    statusWarning: '#FBBF24',
    statusDanger: '#FB7185',
    isDark: true,
  },
  learn: {
    id: 'learn',
    routePath: '/learn',
    labelKey: 'nav.learn',
    bg: '#16090B',
    surface: '#231014',
    surfaceElevated: '#2D1418',
    text: '#FFF8E7',
    textMuted: '#F1D9B5',
    border: '#5E2B2E',
    accent: '#FDE047',
    onAccent: '#1A0A0D',
    focusRing: '#FDE047',
    statusPositive: '#86EFAC',
    statusWarning: '#FDE68A',
    statusDanger: '#FCA5A5',
    isDark: true,
  },
  progress: {
    id: 'progress',
    routePath: '/progress',
    labelKey: 'nav.progress',
    bg: '#F7DDD0',
    surface: '#EFCBB9',
    surfaceElevated: '#FFFFFF',
    text: '#23150E',
    textMuted: '#5C4234',
    border: '#DBAE98',
    accent: '#9D3E1B',
    onAccent: '#FFFFFF',
    focusRing: '#9D3E1B',
    statusPositive: '#166534',
    statusWarning: '#92400E',
    statusDanger: '#991B1B',
    isDark: false,
  },
  leaderboard: {
    id: 'leaderboard',
    routePath: '/leaderboard',
    labelKey: 'nav.leaderboard',
    bg: '#0D1E2D',
    surface: '#142C41',
    surfaceElevated: '#1A3852',
    text: '#F2F7FC',
    textMuted: '#B6CBE0',
    border: '#2B4E6E',
    accent: '#F5C451',
    onAccent: '#131A22',
    focusRing: '#F5C451',
    statusPositive: '#86EFAC',
    statusWarning: '#FCD34D',
    statusDanger: '#FCA5A5',
    isDark: true,
  },
  login: {
    id: 'login',
    routePath: '/login',
    labelKey: 'nav.login',
    bg: '#EEF3F9',
    surface: '#DCE5F2',
    surfaceElevated: '#FFFFFF',
    text: '#101820',
    textMuted: '#43536B',
    border: '#BCCAE0',
    accent: '#1E40AF',
    onAccent: '#FFFFFF',
    focusRing: '#1E40AF',
    statusPositive: '#166534',
    statusWarning: '#92400E',
    statusDanger: '#991B1B',
    isDark: false,
  },
  admin: {
    id: 'admin',
    routePath: '/admin',
    labelKey: 'nav.adminConsole',
    bg: '#0A1324',
    surface: '#12203A',
    surfaceElevated: '#182A4B',
    text: '#F5F8FF',
    textMuted: '#B9C8E4',
    border: '#2B426E',
    accent: '#C6F36C',
    onAccent: '#09111F',
    focusRing: '#F5C451',
    statusPositive: '#6EE7B7',
    statusWarning: '#FDE047',
    statusDanger: '#FCA5A5',
    isDark: true,
  },
};

export function resolveThemeFromPathname(pathname: string): RouteThemeDefinition {
  if (pathname.startsWith('/admin')) return ROUTE_THEMES.admin;
  if (pathname.startsWith('/messages')) return ROUTE_THEMES.admin;
  if (pathname.startsWith('/battery')) return ROUTE_THEMES.admin;
  if (pathname.startsWith('/opportunities')) return ROUTE_THEMES.admin;
  if (pathname.startsWith('/trainer')) return ROUTE_THEMES.admin;
  if (pathname.startsWith('/discover')) return ROUTE_THEMES.discover;
  if (pathname.startsWith('/assess')) return ROUTE_THEMES.assess;
  if (pathname.startsWith('/learn')) return ROUTE_THEMES.learn;
  if (pathname.startsWith('/progress')) return ROUTE_THEMES.progress;
  if (pathname.startsWith('/leaderboard')) return ROUTE_THEMES.leaderboard;
  if (pathname.startsWith('/login')) return ROUTE_THEMES.login;
  return ROUTE_THEMES.home;
}

export function applyThemeToDocument(theme: RouteThemeDefinition): void {
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  root.style.setProperty('--bg', theme.bg);
  root.style.setProperty('--surface', theme.surface);
  root.style.setProperty('--surface-elevated', theme.surfaceElevated);
  root.style.setProperty('--text', theme.text);
  root.style.setProperty('--text-muted', theme.textMuted);
  root.style.setProperty('--border', theme.border);
  root.style.setProperty('--accent', theme.accent);
  root.style.setProperty('--on-accent', theme.onAccent);
  root.style.setProperty('--focus-ring', theme.focusRing);
  root.style.setProperty('--status-positive', theme.statusPositive);
  root.style.setProperty('--status-warning', theme.statusWarning);
  root.style.setProperty('--status-danger', theme.statusDanger);
}
