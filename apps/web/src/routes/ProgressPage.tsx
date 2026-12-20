import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Award,
  ChevronDown,
  ChevronUp,
  Clock,
  Compass,
  FlaskConical,
  Info,
  Play,
  ShieldCheck,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { computeAthleteCardStats } from '@/adapters/databaseAdapter';
import { sessionStorageAdapter } from '@/adapters/sessionStorageAdapter';
import { FifaAthleteCard } from '@/components/progress/FifaAthleteCard';
import { ProgressTrendChart } from '@/components/progress/ProgressTrendChart';
import { workspaceStore } from '@/lib/workspaceStore';
import { Button } from '@/components/ui/Button';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { ROUTE_THEMES } from '@/themes/routeThemes';

const PROGRESS_THEME_VARS = {
  '--bg': ROUTE_THEMES.progress.bg,
  '--surface': ROUTE_THEMES.progress.surface,
  '--surface-elevated': ROUTE_THEMES.progress.surfaceElevated,
  '--text': ROUTE_THEMES.progress.text,
  '--text-muted': ROUTE_THEMES.progress.textMuted,
  '--border': ROUTE_THEMES.progress.border,
  '--accent': ROUTE_THEMES.progress.accent,
  '--on-accent': ROUTE_THEMES.progress.onAccent,
  '--focus-ring': ROUTE_THEMES.progress.focusRing,
  '--status-positive': ROUTE_THEMES.progress.statusPositive,
  '--status-warning': ROUTE_THEMES.progress.statusWarning,
  '--status-danger': ROUTE_THEMES.progress.statusDanger,
} as React.CSSProperties;

function formatTimestamp(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return iso;
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const PAGE_SIZE = 10;

export function ProgressPage() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const { savedSessions, clearSavedSessions, currentProfile, dbAthletes, dbResults } = useAppContext();
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [adminVisibleCount, setAdminVisibleCount] = useState(PAGE_SIZE);
  const isAdmin = currentProfile.role === 'admin';
  const isGuest = currentProfile.role === 'guest';

  const adminDistrictCount = useMemo(
    () => new Set(dbAthletes.map((a) => a.district).filter(Boolean)).size,
    [dbAthletes]
  );
  const adminStrictCount = useMemo(
    () => dbResults.filter((r) => r.ruleMode === 'strict').length,
    [dbResults]
  );
  const adminTotalReps = useMemo(
    () => dbResults.reduce((sum, r) => sum + r.validReps, 0),
    [dbResults]
  );

  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);
  const sportById = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);

  const athleteParam = searchParams.get('athlete');
  const activeCardAthlete = useMemo(() => {
    if (athleteParam) {
      const found = dbAthletes.find((a) => a.id === athleteParam);
      if (found) return found;
    }
    if (currentProfile.role === 'athlete') return currentProfile;
    if (currentProfile.role === 'admin' && dbAthletes[0]) return dbAthletes[0];
    return currentProfile;
  }, [athleteParam, dbAthletes, currentProfile]);

  const activeCardStats = useMemo(
    () => computeAthleteCardStats(activeCardAthlete, dbResults),
    [activeCardAthlete, dbResults]
  );

  const activeSportLabels = useMemo(
    () =>
      activeCardAthlete.preferredSports.map((id) => {
        const entry = sportById.get(id);
        return entry ? t(entry.titleKey) : id;
      }),
    [activeCardAthlete.preferredSports, sportById, t]
  );

  const passport = useMemo(
    () => sessionStorageAdapter.getSkillPassport(),
    // Recompute whenever savedSessions updates (save or clear)
    [savedSessions]
  );

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  return (
    <div
      data-theme="progress"
      style={PROGRESS_THEME_VARS}
      className="min-h-full bg-[var(--bg)] text-[var(--text)]"
    >
      <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Header */}
        <header className="max-w-3xl space-y-2.5">
          <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            <span>{isAdmin ? t('progress.adminEyebrow') : t('progress.eyebrow')}</span>
          </p>
          <h1 className="font-display-heading text-2xl font-bold tracking-tight text-[var(--text)] sm:text-3xl">
            {isAdmin ? t('progress.adminTitle') : t('progress.title')}
          </h1>
          <p className="text-base leading-relaxed text-[var(--text-muted)] sm:text-lg">
            {isAdmin ? t('progress.adminSubtitle') : t('progress.subtitle')}
          </p>
        </header>

        {/* Guest Banner — shown ONLY for Guest visitors */}
        {isGuest && (
          <section
            aria-labelledby="guest-banner-title"
            className="flex flex-col justify-between gap-5 rounded-3xl border border-[#F0B48C] bg-gradient-to-r from-[#FFF0E2] via-[#FFF6EC] to-[#EEF2FF] p-5 sm:p-6 lg:flex-row lg:items-center"
          >
            <div className="max-w-2xl space-y-1.5">
              <h2
                id="guest-banner-title"
                className="font-display-heading text-lg font-extrabold text-[#2B1306]"
              >
                {t('progress.guestBannerTitle')}
              </h2>
              <p className="text-sm leading-relaxed text-[#5C3A21]">
                {t('progress.guestBannerBody')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Link
                to="/assess"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2.5 text-sm font-semibold text-[var(--on-accent)] shadow-sm transition-opacity hover:opacity-92"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{t('progress.guestBannerAction')}</span>
              </Link>
              <Link
                to="/assess?mode=sample"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[#C4B5FD] bg-white px-4 py-2.5 text-sm font-semibold text-[#3B2670] hover:opacity-90"
              >
                <FlaskConical className="h-4 w-4 text-[#5B2FD4]" aria-hidden="true" />
                <span>{t('progress.guestBannerSampleAction')}</span>
              </Link>
            </div>
          </section>
        )}

        {/* Athlete Sports Performance Card */}
        <section
          aria-labelledby="athlete-card-heading"
          className="grid gap-6 rounded-3xl border border-[#C4B5FD] bg-gradient-to-br from-[#F4EEFF] via-[#FFFFFF] to-[#E8F5FF] p-5 shadow-sm sm:p-7 lg:grid-cols-[360px_minmax(0,1fr)] lg:items-center"
        >
          <FifaAthleteCard
            athlete={activeCardAthlete}
            stats={activeCardStats}
            sportLabels={activeSportLabels}
          />

          <div className="space-y-4">
            <div className="space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-[#5B2FD4]">
                {t('fifa.sectionEyebrow')}
              </p>
              <h2
                id="athlete-card-heading"
                className="font-display-heading text-xl font-extrabold text-[#16192C] sm:text-2xl"
              >
                {t('fifa.sectionTitle')}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-[#3B4263]">
                {t('fifa.sectionBody')}
              </p>
            </div>

            {isAdmin && dbAthletes.length > 0 && (
              <div className="max-w-xs">
                <label htmlFor="admin-card-athlete" className="block text-xs font-bold uppercase tracking-wider text-[#3B4263]">
                  {t('fifa.adminInspectAthlete')}
                </label>
                <select
                  id="admin-card-athlete"
                  value={activeCardAthlete.id}
                  onChange={(e) => {
                    const next = new URLSearchParams(searchParams);
                    next.set('athlete', e.target.value);
                    setSearchParams(next);
                  }}
                  className="mt-1 w-full rounded-xl border border-[#C4B5FD] bg-white px-3 py-2 text-sm text-[#16192C]"
                >
                  {dbAthletes.map((ath) => (
                    <option key={ath.id} value={ath.id}>
                      {ath.name} ({ath.district})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              {isGuest && (
                <Link
                  to="/login"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#5B2FD4] px-4 py-2 text-sm font-bold text-white"
                >
                  {t('fifa.createCardCta')}
                </Link>
              )}
              {isAdmin ? (
                <Link
                  to="/admin"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl bg-[#0B1324] px-4 py-2 text-sm font-bold text-[#C6F36C]"
                >
                  {t('nav.adminConsole')}
                </Link>
              ) : (
                <Link
                  to="/assess?ruleMode=strict"
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#8BD4AE] bg-[#E6F7EE] px-4 py-2 text-sm font-bold text-[#0B3B2A]"
                >
                  {t('fifa.strictTestCta')}
                </Link>
              )}
              <Link
                to="/leaderboard"
                className="inline-flex min-h-10 items-center justify-center rounded-xl border border-[#9CC0F9] bg-[#E8F2FF] px-4 py-2 text-sm font-bold text-[#0F2C66]"
              >
                {t('nav.leaderboard')}
              </Link>
            </div>
          </div>
        </section>

        {/* 3 / 6 / 12-Month Trend Chart with like-for-like comparison warnings */}
        <ProgressTrendChart entries={workspaceStore.getBatteryResults()} />

        {isAdmin ? (
          /* Administrator View: Show Players' Progress across Districts (never Admin's own progress) */
          <div data-testid="admin-players-progress" className="space-y-6">
            <section
              aria-label={t('progress.adminTitle')}
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-2xl border border-[#B5CEFA] bg-[#E8F1FF] p-4 text-[#0F2147] shadow-sm">
                <p className="text-xs font-bold text-[#2E4A80]">{t('leaderboard.adminAthletes')}</p>
                <p className="mt-1 font-display-heading text-3xl font-extrabold">{dbAthletes.length}</p>
              </div>
              <div className="rounded-2xl border border-[#CBB8F4] bg-[#EFE7FF] p-4 text-[#2C165B] shadow-sm">
                <p className="text-xs font-bold text-[#5B2FD4]">{t('leaderboard.adminDistricts')}</p>
                <p className="mt-1 font-display-heading text-3xl font-extrabold">{adminDistrictCount}</p>
              </div>
              <div className="rounded-2xl border border-[#A9DEC1] bg-[#E4F6EC] p-4 text-[#0E2920] shadow-sm">
                <p className="text-xs font-bold text-[#0D6A4A]">{t('leaderboard.adminStrictSessions')}</p>
                <p className="mt-1 font-display-heading text-3xl font-extrabold">{adminStrictCount}</p>
              </div>
              <div className="rounded-2xl border border-[#ECCD83] bg-[#FFF3D4] p-4 text-[#2B1B05] shadow-sm">
                <p className="text-xs font-bold text-[#8A5200]">{t('leaderboard.adminTotalReps')}</p>
                <p className="mt-1 font-display-heading text-3xl font-extrabold">{adminTotalReps}</p>
              </div>
            </section>

            <section aria-labelledby="admin-players-heading" className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="admin-players-heading"
                  className="font-display-heading text-xl font-extrabold text-[var(--text)]"
                >
                  {t('progress.adminPlayersHeading')}
                </h2>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-semibold text-[var(--text-muted)]">
                    {t('progress.showingActivities', {
                      shown: Math.min(adminVisibleCount, dbResults.length),
                      total: dbResults.length,
                    })}
                  </span>
                  <Link
                    to="/leaderboard"
                    className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[#5B2FD4] px-3.5 py-1.5 text-xs font-bold text-white hover:opacity-92"
                  >
                    {t('progress.adminViewLeaderboard')}
                  </Link>
                </div>
              </div>

              {dbResults.length === 0 ? (
                <div className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)] p-8 text-center">
                  <p className="text-sm text-[var(--text-muted)]">{t('progress.adminEmptyPlayers')}</p>
                </div>
              ) : (
                <>
                  <ol className="space-y-3">
                    {dbResults.slice(0, adminVisibleCount).map((row, idx) => {
                      const rowPalettes = [
                        { bg: '#E8F2FF', border: '#A8C7FA', text: '#0F2147', badge: '#1D4ED8' },
                        { bg: '#E6F7EE', border: '#95DAB5', text: '#0E2920', badge: '#0D6A4A' },
                        { bg: '#FFF4DC', border: '#EBC87B', text: '#2B1B05', badge: '#9A5600' },
                        { bg: '#F2ECFF', border: '#CBB8F4', text: '#281459', badge: '#5B2FD4' },
                        { bg: '#FFEBE4', border: '#ECB6A5', text: '#2D110A', badge: '#A93617' },
                      ];
                      const pal = rowPalettes[idx % rowPalettes.length];
                      const sport = sportById.get(row.sportId);
                      return (
                        <li
                          key={row.id}
                          style={{ backgroundColor: pal.bg, borderColor: pal.border, color: pal.text }}
                          className="flex flex-col justify-between gap-3 rounded-2xl border p-4 shadow-sm sm:flex-row sm:items-center"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display-heading text-base font-extrabold">
                                {row.athleteName}
                              </span>
                              <span className="rounded-md border border-black/10 bg-white/85 px-2 py-0.5 text-[11px] font-bold">
                                {row.district}
                              </span>
                              <span
                                style={{ color: pal.badge, borderColor: pal.border }}
                                className="rounded-md border bg-white px-2 py-0.5 text-[11px] font-bold"
                              >
                                {row.ruleMode === 'strict'
                                  ? t('progress.adminStrictBadge')
                                  : t('progress.adminPracticeBadge')}
                              </span>
                            </div>
                            <p className="text-xs font-semibold opacity-80">
                              {sport ? t(sport.titleKey) : row.sportId} ·{' '}
                              {row.validReps} valid reps · {(row.durationMs / 1000).toFixed(1)}s ·{' '}
                              {formatTimestamp(row.createdAt)}
                            </p>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            {row.isSample && (
                              <span className="rounded-lg border border-black/15 bg-white/80 px-2.5 py-1 text-[11px] font-bold">
                                {t('leaderboard.sampleTag')}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                const next = new URLSearchParams(searchParams);
                                next.set('athlete', row.athleteId);
                                setSearchParams(next);
                              }}
                              style={{ backgroundColor: pal.badge }}
                              className="inline-flex min-h-9 items-center justify-center rounded-xl px-3.5 py-1.5 text-xs font-bold text-white cursor-pointer hover:opacity-92"
                            >
                              {t('leaderboard.viewCard')}
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ol>

                  {dbResults.length > adminVisibleCount && (
                    <div className="flex justify-center pt-2">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setAdminVisibleCount((prev) => prev + PAGE_SIZE)}
                        data-testid="admin-progress-show-more"
                      >
                        <span>
                          {t('progress.showMore', { count: dbResults.length - adminVisibleCount })}
                        </span>
                        <ChevronDown className="h-4 w-4" aria-hidden="true" />
                      </Button>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        ) : (
        <>
        {/* Skill Passport Card */}
        <section
          aria-labelledby="skill-passport-title"
          className="rounded-3xl border border-[#CBB8F4] bg-gradient-to-br from-[#F7F3FF] via-[#FFFFFF] to-[#FFF6EA] p-5 shadow-sm sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4">
            <div>
              <h2
                id="skill-passport-title"
                className="font-display-heading text-xl font-extrabold text-[var(--text)]"
              >
                {t('progress.passportTitle')}
              </h2>
              <p className="mt-0.5 text-sm font-medium text-[var(--text-muted)]">
                {passport.displayName}
              </p>
            </div>

            <span className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-bold text-[var(--accent)]">
              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t('progress.passportGuestBadge')}</span>
            </span>
          </div>

          <div className="mt-5 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-[#A9DEC1] bg-[#E4F6EC] p-4 text-[#0E2920]">
              <p className="text-xs font-bold text-[#245946]">
                {t('progress.passportCompletedPersonal')}
              </p>
              <p className="mt-1 font-display-heading text-2xl font-bold text-[#0E2920]">
                {passport.completedPersonalCount}
              </p>
            </div>

            <div className="rounded-2xl border border-[#B5CEFA] bg-[#E8F1FF] p-4 text-[#0F2147]">
              <p className="text-xs font-bold text-[#2E4A80]">
                {t('progress.passportCompletedSample')}
              </p>
              <p className="mt-1 font-display-heading text-2xl font-bold text-[#0F2147]">
                {passport.completedSampleCount}
              </p>
            </div>

            <div className="rounded-2xl border border-[#ECCD83] bg-[#FFF3D4] p-4 text-[#2B1B05]">
              <p className="text-xs font-bold text-[#6E4912]">
                {t('progress.passportSportsExplored')}
              </p>
              <p className="mt-1 font-display-heading text-2xl font-bold text-[#2B1B05]">
                {passport.sportsExplored.length}
              </p>
            </div>
          </div>

          {passport.sportsExplored.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-2">
              {passport.sportsExplored.map((sportId) => {
                const sport = sportById.get(sportId);
                return (
                  <span
                    key={sportId}
                    className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]"
                  >
                    {sport ? t(sport.titleKey) : sportId}
                  </span>
                );
              })}
            </div>
          )}

          {passport.badges.length > 0 && (
            <div className="mt-5 flex flex-wrap gap-2.5 border-t border-[var(--border)] pt-4">
              {passport.badges.map((badge) => (
                <div
                  key={badge.id}
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-bold text-[var(--text)]"
                >
                  <Award className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>{t(badge.titleKey, { defaultValue: badge.fallbackTitle })}</span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Session Timeline */}
        <section aria-labelledby="timeline-heading" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2
              id="timeline-heading"
              className="font-display-heading text-xl font-extrabold text-[var(--text)]"
            >
              {t('progress.title')}
            </h2>

            {savedSessions.length > 0 && (
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs font-semibold text-[var(--text-muted)]">
                  {t('progress.showingActivities', {
                    shown: Math.min(visibleCount, savedSessions.length),
                    total: savedSessions.length,
                  })}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    clearSavedSessions();
                    setVisibleCount(PAGE_SIZE);
                  }}
                  data-testid="clear-history-button"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t('progress.clearHistory')}</span>
                </Button>
              </div>
            )}
          </div>

          {savedSessions.length === 0 ? (
            <div
              data-testid="progress-empty-state"
              className="rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface-elevated)] p-8 text-center"
            >
              <h3 className="font-display-heading text-lg font-bold text-[var(--text)]">
                {t('progress.emptyTitle')}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
                {t('progress.emptyBody')}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  to="/assess"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-semibold text-[var(--on-accent)] shadow-sm transition-opacity hover:opacity-92"
                >
                  <Play className="h-4 w-4" aria-hidden="true" />
                  <span>{t('progress.guestBannerAction')}</span>
                </Link>
                <Link
                  to="/discover"
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] px-5 py-2.5 text-sm font-semibold text-[var(--text)] hover:opacity-90"
                >
                  <Compass className="h-4 w-4 text-[var(--accent)]" aria-hidden="true" />
                  <span>{t('home.ctaExploreSports')}</span>
                </Link>
              </div>
            </div>
          ) : (
            <>
              <ol className="space-y-4">
                {savedSessions.slice(0, visibleCount).map((session) => {
                const isSample = session.source === 'sample';
                const isExpanded = Boolean(expandedIds[session.id]);
                const sport = sportById.get(session.sportId);
                const sportTitle = sport ? t(sport.titleKey) : session.sportId;
                const protocolLabel = t(
                  contentCatalogAdapter.getProtocolNameKey(session.protocolId),
                  { defaultValue: session.protocolId }
                );
                const stateLabel = t(`assess.states.${session.state}.label`, {
                  defaultValue: session.state,
                });
                const receipt = session.receipt;
                const summaryText = receipt
                  ? t(receipt.summaryKey, { defaultValue: receipt.fallbackSummary })
                  : t(`assess.states.${session.state}.hint`, { defaultValue: stateLabel });

                return (
                  <li
                    key={session.id}
                    data-testid={`session-card-${session.id}`}
                    className={cn(
                      'rounded-3xl border p-5 shadow-sm transition-colors',
                      isSample
                        ? 'border-dashed border-[#A8BEF0] bg-[#EEF3FF] text-[#102142]'
                        : 'border-solid border-[#E7AC83] bg-[#FFF2E6] text-[#2B1306]'
                    )}
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          {/* Distinct Sample vs Personal Source Badge */}
                          {isSample ? (
                            <span
                              data-testid="source-badge-sample"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-bold text-[var(--text-muted)]"
                            >
                              <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('progress.sourceSampleBadge')}</span>
                            </span>
                          ) : (
                            <span
                              data-testid="source-badge-personal"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-transparent bg-[var(--accent)] px-3 py-1 text-xs font-bold text-[var(--on-accent)]"
                            >
                              <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{t('progress.sourcePersonalBadge')}</span>
                            </span>
                          )}

                          <span className="inline-flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg)] px-2.5 py-1 text-xs font-semibold text-[var(--text)]">
                            {stateLabel}
                          </span>

                          <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-muted)]">
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>{formatTimestamp(session.updatedAt)}</span>
                          </span>
                        </div>

                        <div>
                          <h3 className="font-display-heading text-lg font-extrabold text-[var(--text)]">
                            {sportTitle}
                          </h3>
                          <p className="text-sm font-medium text-[var(--text-muted)]">
                            {protocolLabel}
                          </p>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        onClick={() => toggleExpanded(session.id)}
                        aria-expanded={isExpanded}
                        aria-controls={`evidence-details-${session.id}`}
                        data-testid={`inspect-evidence-${session.id}`}
                        className="shrink-0"
                      >
                        <span>{t('progress.viewDetails')}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-4 w-4" aria-hidden="true" />
                        )}
                      </Button>
                    </div>

                    {isExpanded && (
                      <div
                        id={`evidence-details-${session.id}`}
                        className="mt-4 space-y-4 border-t border-[var(--border)] pt-4"
                      >
                        <div className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-4">
                          <p className="text-sm leading-relaxed text-[var(--text)]">{summaryText}</p>
                          {receipt && (
                            <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-[var(--text-muted)]">
                              <span>
                                {t('assess.drawer.readinessScore')}:{' '}
                                <strong className="text-[var(--text)]">
                                  {receipt.readinessScore}%
                                </strong>
                              </span>
                              <span>
                                {t('assess.drawer.frames')}:{' '}
                                <strong className="text-[var(--text)]">
                                  {receipt.framesAnalyzed}
                                </strong>
                              </span>
                            </div>
                          )}
                        </div>

                        {receipt && receipt.observations.length > 0 && (
                          <ul className="space-y-2.5">
                            {receipt.observations.map((obs) => (
                              <li
                                key={obs.id}
                                className="rounded-2xl border border-[var(--border)] bg-[var(--bg)] p-3.5"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="text-sm font-bold text-[var(--text)]">
                                    {t(obs.labelKey, { defaultValue: obs.fallbackLabel })}
                                  </span>
                                  <span className="font-mono text-xs font-semibold text-[var(--text-muted)]">
                                    {(obs.timestampMs / 1000).toFixed(1)}s ·{' '}
                                    {Math.round(obs.confidence * 100)}%
                                  </span>
                                </div>
                                <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
                                  {t(obs.summaryKey, { defaultValue: obs.fallbackSummary })}
                                </p>
                              </li>
                            ))}
                          </ul>
                        )}

                        <div className="flex flex-wrap gap-2.5">
                          <Link
                            to={`/assess?sport=${session.sportId}&protocol=${session.protocolId}`}
                            className="inline-flex min-h-9 items-center justify-center rounded-xl bg-[var(--accent)] px-3.5 py-1.5 text-xs font-semibold text-[var(--on-accent)] hover:opacity-92"
                          >
                            {t('discover.actionAssess')}
                          </Link>
                          <Link
                            to={
                              sport
                                ? `/learn?lesson=${sport.lessonId}`
                                : '/learn'
                            }
                            className="inline-flex min-h-9 items-center justify-center rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text)] hover:opacity-90"
                          >
                            {t('discover.actionLearn')}
                          </Link>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>

            {savedSessions.length > visibleCount && (
              <div className="flex justify-center pt-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  data-testid="progress-show-more"
                >
                  <span>
                    {t('progress.showMore', { count: savedSessions.length - visibleCount })}
                  </span>
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </Button>
              </div>
            )}
            </>
          )}
        </section>
        </>
        )}

        {/* Footer Pending Cloud Sync Note */}
        <footer className="flex items-start gap-2.5 rounded-2xl border border-[#B5CEFA] bg-[#EFF5FF] p-4 text-xs leading-relaxed text-[#223B6B]">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1D4ED8]" aria-hidden="true" />
          <span>{t('progress.backendPendingNote')}</span>
        </footer>
      </div>
    </div>
  );
}

export default ProgressPage;
