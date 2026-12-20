import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Box,
  Camera,
  Compass,
  Map as MapIcon,
} from 'lucide-react';
import type { SportCatalogEntry } from '@thiran/contracts';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { cn } from '@/lib/cn';
import type { ArenaZoneId } from './Arena3DCanvas';

const LazyArena3DCanvas = React.lazy(() => import('./Arena3DCanvas'));

export interface SportsDiscoveryArenaProps {
  filteredSports: SportCatalogEntry[];
}

interface SportPosterTheme {
  cardBg: string;
  cardBorder: string;
  text: string;
  muted: string;
  pillBg: string;
  pillText: string;
  ctaBg: string;
  ctaText: string;
}

const SPORT_CARD_THEMES: Record<string, SportPosterTheme> = {
  sprint: {
    cardBg: '#FCECE5',
    cardBorder: '#E5BEB0',
    text: '#2B1209',
    muted: '#613324',
    pillBg: '#FFFFFF',
    pillText: '#A93617',
    ctaBg: '#A93617',
    ctaText: '#FFFFFF',
  },
  squat: {
    cardBg: '#E4F6EC',
    cardBorder: '#A6DCC0',
    text: '#0E2920',
    muted: '#2C5949',
    pillBg: '#FFFFFF',
    pillText: '#0E6B50',
    ctaBg: '#0E6B50',
    ctaText: '#FFFFFF',
  },
  pushup: {
    cardBg: '#F1E9FF',
    cardBorder: '#CBB8F5',
    text: '#1E113E',
    muted: '#4B3778',
    pillBg: '#FFFFFF',
    pillText: '#5B2FD4',
    ctaBg: '#5B2FD4',
    ctaText: '#FFFFFF',
  },
  pullup: {
    cardBg: '#FFF3D4',
    cardBorder: '#E8CC84',
    text: '#2A1A04',
    muted: '#664715',
    pillBg: '#FFFFFF',
    pillText: '#965400',
    ctaBg: '#965400',
    ctaText: '#FFFFFF',
  },
  vertical_jump: {
    cardBg: '#E6F0FF',
    cardBorder: '#B3CDFA',
    text: '#0F2147',
    muted: '#2E497D',
    pillBg: '#FFFFFF',
    pillText: '#1D4ED8',
    ctaBg: '#1D4ED8',
    ctaText: '#FFFFFF',
  },
  badminton: {
    cardBg: '#E8FAEE',
    cardBorder: '#A9DEC1',
    text: '#0E2920',
    muted: '#2C5949',
    pillBg: '#FFFFFF',
    pillText: '#0E6B50',
    ctaBg: '#0E6B50',
    ctaText: '#FFFFFF',
  },
  kabaddi: {
    cardBg: '#FFF1DE',
    cardBorder: '#ECC08E',
    text: '#2A1705',
    muted: '#693E14',
    pillBg: '#FFFFFF',
    pillText: '#9E450B',
    ctaBg: '#9E450B',
    ctaText: '#FFFFFF',
  },
  cricket: {
    cardBg: '#E5F4FC',
    cardBorder: '#A7D6ED',
    text: '#0B2436',
    muted: '#2B5370',
    pillBg: '#FFFFFF',
    pillText: '#0369A1',
    ctaBg: '#0369A1',
    ctaText: '#FFFFFF',
  },
  football: {
    cardBg: '#FBE8F3',
    cardBorder: '#E7B4D4',
    text: '#331126',
    muted: '#682D51',
    pillBg: '#FFFFFF',
    pillText: '#A21CAF',
    ctaBg: '#A21CAF',
    ctaText: '#FFFFFF',
  },
};

const ZONE_ORDER: ArenaZoneId[] = ['court', 'field', 'track'];

interface Arena3DErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

interface Arena3DErrorBoundaryState {
  hasError: boolean;
}

class Arena3DErrorBoundary extends React.Component<
  Arena3DErrorBoundaryProps,
  Arena3DErrorBoundaryState
> {
  constructor(props: Arena3DErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): Arena3DErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) {
      return null;
    }
    return this.props.children;
  }
}

function matchesArenaZone(sport: SportCatalogEntry, zone: ArenaZoneId): boolean {
  if (zone === 'court') {
    return sport.spaceRequired === 'court' || sport.spaceRequired === 'compact';
  }
  if (zone === 'field') {
    return sport.spaceRequired === 'ground' && (sport.id === 'football' || sport.id === 'cricket');
  }
  return sport.id === 'sprint';
}

export function SportsDiscoveryArena({ filteredSports }: SportsDiscoveryArenaProps) {
  const { t } = useTranslation();
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const zoneSports = useMemo<Record<ArenaZoneId, SportCatalogEntry[]>>(
    () => ({
      court: filteredSports.filter((sport) => matchesArenaZone(sport, 'court')),
      field: filteredSports.filter((sport) => matchesArenaZone(sport, 'field')),
      track: filteredSports.filter((sport) => matchesArenaZone(sport, 'track')),
    }),
    [filteredSports]
  );

  const [selectedZone, setSelectedZone] = useState<ArenaZoneId>(() => {
    const firstNonEmpty = ZONE_ORDER.find(
      (zone) => filteredSports.some((sport) => matchesArenaZone(sport, zone))
    );
    return firstNonEmpty ?? 'court';
  });

  const [show3D, setShow3D] = useState(false);
  const [checking3D, setChecking3D] = useState(false);
  const [webglUnavailable, setWebglUnavailable] = useState(false);

  const zoneCounts = useMemo<Record<ArenaZoneId, number>>(
    () => ({
      court: zoneSports.court.length,
      field: zoneSports.field.length,
      track: zoneSports.track.length,
    }),
    [zoneSports]
  );

  const zoneLabels = useMemo<Record<ArenaZoneId, string>>(
    () => ({
      court: t('viz.arena.zones.court'),
      field: t('viz.arena.zones.field'),
      track: t('viz.arena.zones.track'),
    }),
    [t]
  );

  const handleSelectZone = useCallback((zone: ArenaZoneId) => {
    setSelectedZone(zone);
  }, []);

  const handleZoneKeyDown = useCallback(
    (event: React.KeyboardEvent<SVGGElement>, zone: ArenaZoneId) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        setSelectedZone(zone);
      }
    },
    []
  );

  const handleToggle3D = useCallback(async () => {
    if (show3D) {
      setShow3D(false);
      return;
    }
    setChecking3D(true);
    setWebglUnavailable(false);
    try {
      const mod = await import('@/adapters/viewer3dAdapter');
      if (!isMountedRef.current) return;
      if (!mod.detectWebGLSupport()) {
        setWebglUnavailable(true);
        setShow3D(false);
      } else {
        setShow3D(true);
      }
    } catch {
      if (!isMountedRef.current) return;
      setWebglUnavailable(true);
      setShow3D(false);
    } finally {
      if (isMountedRef.current) {
        setChecking3D(false);
      }
    }
  }, [show3D]);

  const handle3DError = useCallback(() => {
    setWebglUnavailable(true);
    setShow3D(false);
  }, []);

  const activeSports = zoneSports[selectedZone];

  return (
    <section
      aria-label={t('viz.arena.eyebrow')}
      className="mt-7 space-y-6 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
    >
      {/* Header + 2D/3D Arena Toggle */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('viz.arena.eyebrow')}</span>
          </p>
          <h2 className="font-display-heading mt-3 text-xl font-bold text-[var(--text)] sm:text-2xl">
            {t('viz.arena.title')}
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-[var(--text-muted)]">
            {t('viz.arena.subtitle')}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleToggle3D()}
          disabled={checking3D}
          aria-pressed={show3D}
          data-testid="arena-toggle-3d"
          className={cn(
            'inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
            show3D
              ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
              : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
          )}
        >
          {show3D ? (
            <>
              <MapIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('viz.arena.toggle2d')}</span>
            </>
          ) : (
            <>
              <Box className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t('viz.arena.toggle3d')}</span>
            </>
          )}
        </button>
      </div>

      {/* Equivalent HTML Zone Buttons (accessible without SVG/3D) */}
      <div
        role="group"
        aria-label={t('viz.arena.title')}
        className="grid grid-cols-1 gap-3 sm:grid-cols-3"
      >
        {ZONE_ORDER.map((zoneId) => {
          const isSelected = selectedZone === zoneId;
          const count = zoneCounts[zoneId];
          return (
            <button
              key={zoneId}
              type="button"
              onClick={() => handleSelectZone(zoneId)}
              aria-pressed={isSelected}
              data-testid={`arena-btn-zone-${zoneId}`}
              className={cn(
                'flex flex-col items-start gap-1.5 rounded-2xl border p-4 text-left transition-all cursor-pointer',
                isSelected
                  ? 'border-[var(--accent)] bg-[var(--accent)]/15 shadow-sm ring-1 ring-[var(--accent)]'
                  : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--accent)]/60'
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="font-display-heading text-base font-bold text-[var(--text)]">
                  {t(`viz.arena.zones.${zoneId}`)}
                </span>
                <span
                  className={cn(
                    'rounded-full px-2.5 py-0.5 font-mono text-xs font-bold',
                    isSelected
                      ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'bg-[var(--bg)] text-[var(--text-muted)]'
                  )}
                >
                  {count}
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[var(--text-muted)]">
                {t(`viz.arena.zones.${zoneId}Desc`)}
              </p>
            </button>
          );
        })}
      </div>

      {webglUnavailable && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-2xl border border-[var(--status-warning)]/50 bg-[var(--surface-elevated)] px-4 py-3 text-xs leading-relaxed text-[var(--text)] sm:text-sm"
        >
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[var(--status-warning)]"
            aria-hidden="true"
          />
          <span>{t('assess.viewer3d.unavailable')}</span>
        </div>
      )}

      {/* Arena Map: Default 2D SVG OR Lazy-loaded 3D Preview */}
      {show3D ? (
        <Arena3DErrorBoundary onError={handle3DError}>
          <Suspense
            fallback={
              <div className="flex h-72 w-full items-center justify-center rounded-2xl border border-[var(--border)] bg-[#071A15] text-sm font-semibold text-[var(--text-muted)]">
                {t('assess.viewer3d.loading')}
              </div>
            }
          >
            <LazyArena3DCanvas
              selectedZone={selectedZone}
              onSelectZone={handleSelectZone}
              zoneCounts={zoneCounts}
              zoneLabels={zoneLabels}
            />
          </Suspense>
        </Arena3DErrorBoundary>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[#0B231D] p-3 sm:p-4">
          <svg
            viewBox="0 0 720 330"
            role="group"
            aria-label={t('viz.arena.title')}
            className="h-auto w-full select-none"
          >
            <defs>
              <pattern id="arena-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path
                  d="M 24 0 L 0 0 0 24"
                  fill="none"
                  stroke="#1C493C"
                  strokeWidth="0.75"
                  opacity="0.55"
                />
              </pattern>
            </defs>

            {/* Arena Ground Backdrop */}
            <rect x="0" y="0" width="720" height="330" rx="18" fill="#091E18" />
            <rect x="12" y="12" width="696" height="306" rx="14" fill="url(#arena-grid)" />

            {/* COURT ZONE (left) */}
            <g
              role="button"
              tabIndex={0}
              aria-pressed={selectedZone === 'court'}
              aria-label={`${t('viz.arena.zones.court')} (${zoneCounts.court})`}
              data-testid="arena-svg-zone-court"
              onClick={() => handleSelectZone('court')}
              onKeyDown={(e) => handleZoneKeyDown(e, 'court')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="28"
                y="26"
                width="260"
                height="186"
                rx="14"
                fill={selectedZone === 'court' ? '#1E5E4A' : '#133C31'}
                stroke={selectedZone === 'court' ? '#A8E6BC' : '#2F6857'}
                strokeWidth={selectedZone === 'court' ? 3.5 : 1.75}
              />
              {/* Court boundary lines & center net */}
              <rect
                x="46"
                y="42"
                width="224"
                height="154"
                rx="6"
                fill="none"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'court' ? 0.85 : 0.4}
                strokeWidth="1.5"
              />
              <line
                x1="158"
                y1="42"
                x2="158"
                y2="196"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'court' ? 0.9 : 0.45}
                strokeDasharray="5 4"
                strokeWidth="2"
              />
              <line
                x1="102"
                y1="42"
                x2="102"
                y2="196"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'court' ? 0.45 : 0.25}
                strokeWidth="1.2"
              />
              <line
                x1="214"
                y1="42"
                x2="214"
                y2="196"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'court' ? 0.45 : 0.25}
                strokeWidth="1.2"
              />

              {/* Court Label & Count Pill */}
              <rect
                x="44"
                y="162"
                width="132"
                height="32"
                rx="16"
                fill={selectedZone === 'court' ? '#A8E6BC' : '#0B211B'}
                stroke={selectedZone === 'court' ? '#A8E6BC' : '#2F6857'}
                strokeWidth="1"
              />
              <text
                x="60"
                y="183"
                fontSize="13"
                fontWeight="700"
                fill={selectedZone === 'court' ? '#0B211B' : '#F3FAF5'}
              >
                {t('viz.arena.zones.court')}
              </text>
              <text
                x="160"
                y="183"
                textAnchor="end"
                fontSize="13"
                fontWeight="700"
                fill={selectedZone === 'court' ? '#0B211B' : '#A8E6BC'}
              >
                {zoneCounts.court}
              </text>
            </g>

            {/* FIELD ZONE (right) */}
            <g
              role="button"
              tabIndex={0}
              aria-pressed={selectedZone === 'field'}
              aria-label={`${t('viz.arena.zones.field')} (${zoneCounts.field})`}
              data-testid="arena-svg-zone-field"
              onClick={() => handleSelectZone('field')}
              onKeyDown={(e) => handleZoneKeyDown(e, 'field')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="308"
                y="26"
                width="384"
                height="186"
                rx="14"
                fill={selectedZone === 'field' ? '#1F633E' : '#133F2A'}
                stroke={selectedZone === 'field' ? '#A8E6BC' : '#2F6857'}
                strokeWidth={selectedZone === 'field' ? 3.5 : 1.75}
              />
              {/* Pitch markings */}
              <rect
                x="326"
                y="42"
                width="348"
                height="154"
                rx="8"
                fill="none"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'field' ? 0.85 : 0.4}
                strokeWidth="1.5"
              />
              <line
                x1="500"
                y1="42"
                x2="500"
                y2="196"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'field' ? 0.65 : 0.35}
                strokeWidth="1.5"
              />
              <circle
                cx="500"
                cy="119"
                r="34"
                fill="none"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'field' ? 0.8 : 0.4}
                strokeWidth="1.5"
              />
              {/* Cricket crease / football box motifs */}
              <rect
                x="326"
                y="84"
                width="36"
                height="70"
                fill="none"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'field' ? 0.65 : 0.35}
                strokeWidth="1.3"
              />
              <rect
                x="638"
                y="84"
                width="36"
                height="70"
                fill="none"
                stroke="#BCE3CA"
                strokeOpacity={selectedZone === 'field' ? 0.65 : 0.35}
                strokeWidth="1.3"
              />

              {/* Field Label & Count Pill */}
              <rect
                x="326"
                y="162"
                width="132"
                height="32"
                rx="16"
                fill={selectedZone === 'field' ? '#A8E6BC' : '#0B211B'}
                stroke={selectedZone === 'field' ? '#A8E6BC' : '#2F6857'}
                strokeWidth="1"
              />
              <text
                x="342"
                y="183"
                fontSize="13"
                fontWeight="700"
                fill={selectedZone === 'field' ? '#0B211B' : '#F3FAF5'}
              >
                {t('viz.arena.zones.field')}
              </text>
              <text
                x="442"
                y="183"
                textAnchor="end"
                fontSize="13"
                fontWeight="700"
                fill={selectedZone === 'field' ? '#0B211B' : '#A8E6BC'}
              >
                {zoneCounts.field}
              </text>
            </g>

            {/* TRACK ZONE (bottom sprint lanes) */}
            <g
              role="button"
              tabIndex={0}
              aria-pressed={selectedZone === 'track'}
              aria-label={`${t('viz.arena.zones.track')} (${zoneCounts.track})`}
              data-testid="arena-svg-zone-track"
              onClick={() => handleSelectZone('track')}
              onKeyDown={(e) => handleZoneKeyDown(e, 'track')}
              className="cursor-pointer focus:outline-none"
            >
              <rect
                x="28"
                y="228"
                width="664"
                height="78"
                rx="14"
                fill={selectedZone === 'track' ? '#9A3412' : '#5C2210'}
                stroke={selectedZone === 'track' ? '#A8E6BC' : '#8C3B20'}
                strokeWidth={selectedZone === 'track' ? 3.5 : 1.75}
              />
              {/* 4 sprint lane lines */}
              <line
                x1="44"
                y1="248"
                x2="676"
                y2="248"
                stroke="#FDBA74"
                strokeOpacity={selectedZone === 'track' ? 0.85 : 0.45}
                strokeWidth="1.2"
              />
              <line
                x1="44"
                y1="267"
                x2="676"
                y2="267"
                stroke="#FDBA74"
                strokeOpacity={selectedZone === 'track' ? 0.85 : 0.45}
                strokeWidth="1.2"
              />
              <line
                x1="44"
                y1="286"
                x2="676"
                y2="286"
                stroke="#FDBA74"
                strokeOpacity={selectedZone === 'track' ? 0.85 : 0.45}
                strokeWidth="1.2"
              />
              {/* Start & finish markers */}
              <line
                x1="96"
                y1="234"
                x2="96"
                y2="300"
                stroke="#F3FAF5"
                strokeOpacity="0.65"
                strokeDasharray="4 3"
                strokeWidth="2"
              />
              <line
                x1="640"
                y1="234"
                x2="640"
                y2="300"
                stroke="#F3FAF5"
                strokeOpacity="0.65"
                strokeWidth="2.5"
              />

              {/* Track Label & Count Pill */}
              <rect
                x="44"
                y="251"
                width="132"
                height="32"
                rx="16"
                fill={selectedZone === 'track' ? '#A8E6BC' : '#0B211B'}
                stroke={selectedZone === 'track' ? '#A8E6BC' : '#8C3B20'}
                strokeWidth="1"
              />
              <text
                x="60"
                y="272"
                fontSize="13"
                fontWeight="700"
                fill={selectedZone === 'track' ? '#0B211B' : '#F3FAF5'}
              >
                {t('viz.arena.zones.track')}
              </text>
              <text
                x="160"
                y="272"
                textAnchor="end"
                fontSize="13"
                fontWeight="700"
                fill={selectedZone === 'track' ? '#0B211B' : '#A8E6BC'}
              >
                {zoneCounts.track}
              </text>
            </g>
          </svg>
        </div>
      )}

      {/* Member 1-Themed Detail Panel for Selected Zone */}
      <section
        aria-live="polite"
        data-testid="arena-zone-detail"
        className="rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)] p-4 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-4">
          <div>
            <h3 className="font-display-heading text-lg font-bold text-[var(--text)] sm:text-xl">
              {t(`viz.arena.zones.${selectedZone}`)}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              {t(`viz.arena.zones.${selectedZone}Desc`)}
            </p>
          </div>
          <span className="rounded-full bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--on-accent)]">
            {t('discover.resultsCount', { count: activeSports.length })}
          </span>
        </div>

        {activeSports.length === 0 ? (
          <div className="py-8 text-center">
            <p className="font-display-heading text-base font-bold text-[var(--text)]">
              {t('discover.emptyTitle')}
            </p>
            <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              {t('discover.emptyBody')}
            </p>
          </div>
        ) : (
          <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeSports.map((sport) => {
              const poster = SPORT_CARD_THEMES[sport.id] ?? SPORT_CARD_THEMES.badminton;
              return (
                <article
                  key={sport.id}
                  style={{
                    backgroundColor: poster.cardBg,
                    borderColor: poster.cardBorder,
                    color: poster.text,
                  }}
                  className="flex flex-col overflow-hidden rounded-3xl border shadow-sm"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-white">
                    <img
                      src={sport.image}
                      alt={t(sport.imageAltKey)}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    {sport.isExampleEntry && (
                      <span
                        style={{ backgroundColor: poster.pillBg, color: poster.pillText }}
                        className="absolute left-3 top-3 rounded-full px-3 py-1 text-xs font-bold shadow-xs"
                      >
                        {t('discover.exampleBadge')}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <span
                        style={{ color: poster.pillText }}
                        className="font-mono text-[11px] font-bold uppercase tracking-wider"
                      >
                        {t(contentCatalogAdapter.getProtocolNameKey(sport.protocolId))}
                      </span>
                      <h4
                        style={{ color: poster.text }}
                        className="font-display-heading mt-1.5 text-lg font-bold"
                      >
                        {t(sport.titleKey)}
                      </h4>
                      <p style={{ color: poster.muted }} className="mt-1.5 text-sm leading-relaxed">
                        {t(sport.subtitleKey)}
                      </p>

                      <div className="mt-3.5 flex flex-wrap gap-1.5">
                        {sport.interests.map((interest) => (
                          <span
                            key={interest}
                            style={{ backgroundColor: poster.pillBg, color: poster.pillText }}
                            className="rounded-lg px-2.5 py-1 text-xs font-bold"
                          >
                            {t(`discover.interests.${interest}`)}
                          </span>
                        ))}
                        <span
                          style={{ borderColor: poster.cardBorder, color: poster.muted }}
                          className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                        >
                          {t(`discover.spaces.${sport.spaceRequired}`)}
                        </span>
                        <span
                          style={{ borderColor: poster.cardBorder, color: poster.muted }}
                          className="rounded-lg border px-2.5 py-1 text-xs font-medium"
                        >
                          {t(`discover.equipment.${sport.equipment}`)}
                        </span>
                      </div>
                    </div>

                    <div
                      style={{ borderColor: poster.cardBorder }}
                      className="mt-4 flex flex-wrap items-center gap-2 border-t pt-4"
                    >
                      <Link
                        to={`/assess?sport=${sport.id}&protocol=${sport.protocolId}`}
                        style={{ backgroundColor: poster.ctaBg, color: poster.ctaText }}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold transition-opacity hover:opacity-92 sm:text-sm"
                      >
                        <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t('discover.actionAssess')}</span>
                      </Link>

                      <Link
                        to={`/learn?lesson=${sport.lessonId}`}
                        style={{
                          borderColor: poster.cardBorder,
                          backgroundColor: poster.pillBg,
                          color: poster.text,
                        }}
                        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-opacity hover:opacity-85 sm:text-sm"
                      >
                        <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t('discover.actionLearn')}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </section>
  );
}
