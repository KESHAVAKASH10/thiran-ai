import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Download,
  MapPin,
  Medal,
  Shield,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import type { AssessmentRuleMode, AthleteProfile, StrictResultRecord } from '@thiran/contracts';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { computeAthleteCardStats, databaseAdapter } from '@/adapters/databaseAdapter';
import { formatGoalDuration } from '@/components/assess/CelebrationCard';
import { FifaAthleteCard } from '@/components/progress/FifaAthleteCard';
import { Button } from '@/components/ui/Button';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { ROUTE_THEMES } from '@/themes/routeThemes';

const LEADERBOARD_THEME_VARS = {
  '--bg': ROUTE_THEMES.leaderboard.bg,
  '--surface': ROUTE_THEMES.leaderboard.surface,
  '--surface-elevated': ROUTE_THEMES.leaderboard.surfaceElevated,
  '--text': ROUTE_THEMES.leaderboard.text,
  '--text-muted': ROUTE_THEMES.leaderboard.textMuted,
  '--border': ROUTE_THEMES.leaderboard.border,
  '--accent': ROUTE_THEMES.leaderboard.accent,
  '--on-accent': ROUTE_THEMES.leaderboard.onAccent,
  '--focus-ring': ROUTE_THEMES.leaderboard.focusRing,
} as React.CSSProperties;

export default function LeaderboardPage() {
  const { t } = useTranslation();
  const { currentProfile, dbResults, dbAthletes } = useAppContext();

  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);
  const sportById = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);

  const [selectedDistrict, setSelectedDistrict] = useState<string>(
    currentProfile.role === 'athlete' && currentProfile.district ? currentProfile.district : 'all'
  );
  const [selectedSport, setSelectedSport] = useState<string>('all');
  const [selectedMode, setSelectedMode] = useState<AssessmentRuleMode | 'all'>('strict');
  const [selectedCardEntry, setSelectedCardEntry] = useState<StrictResultRecord | null>(null);

  useEffect(() => {
    if (!selectedCardEntry) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedCardEntry(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedCardEntry]);

  const modalAthlete = useMemo<AthleteProfile | null>(() => {
    if (!selectedCardEntry) return null;
    const match = dbAthletes.find(
      (a) =>
        a.id === selectedCardEntry.athleteId ||
        (a.name === selectedCardEntry.athleteName && a.district === selectedCardEntry.district)
    );
    if (match) return match;
    return {
      id: selectedCardEntry.athleteId,
      role: 'athlete',
      name: selectedCardEntry.athleteName,
      district: selectedCardEntry.district,
      preferredSports: [selectedCardEntry.sportId],
      createdAt: selectedCardEntry.createdAt,
      isSample: selectedCardEntry.isSample,
    };
  }, [selectedCardEntry, dbAthletes]);

  const modalStats = useMemo(
    () => (modalAthlete ? computeAthleteCardStats(modalAthlete, dbResults) : null),
    [modalAthlete, dbResults]
  );

  const modalSportLabels = useMemo(() => {
    if (!modalAthlete) return [];
    const seen = new Set<string>(modalAthlete.preferredSports);
    for (const r of dbResults) {
      if (
        r.athleteId === modalAthlete.id ||
        (r.athleteName === modalAthlete.name && r.district === modalAthlete.district)
      ) {
        seen.add(r.sportId);
      }
    }
    return Array.from(seen).map((id) => {
      const sp = sportById.get(id);
      return sp ? t(sp.titleKey) : id;
    });
  }, [modalAthlete, dbResults, sportById, t]);

  const districts = useMemo(() => {
    const set = new Set<string>();
    for (const r of dbResults) if (r.district) set.add(r.district);
    for (const a of dbAthletes) if (a.district) set.add(a.district);
    return Array.from(set).sort();
  }, [dbResults, dbAthletes]);

  const ranked = useMemo(
    () =>
      databaseAdapter.getDistrictLeaderboard({
        district: selectedDistrict,
        sportId: selectedSport,
        ruleMode: selectedMode,
      }),
    [selectedDistrict, selectedSport, selectedMode, dbResults]
  );

  const handleExportCsv = () => {
    const csv = databaseAdapter.exportResultsCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'thiran-athlete-performance.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const isAdmin = currentProfile.role === 'admin';
  const dbStatus = databaseAdapter.getConnectionStatus();

  return (
    <div
      data-theme="leaderboard"
      style={LEADERBOARD_THEME_VARS}
      className="min-h-full bg-[var(--bg)] text-[var(--text)]"
    >
      <div className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="space-y-2">
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[var(--accent)]">
              <Trophy className="h-4 w-4" aria-hidden="true" />
              <span>{t('leaderboard.eyebrow')}</span>
            </p>
            <h1 className="font-display-heading text-2xl font-bold tracking-tight sm:text-3xl">
              {t('leaderboard.title')}
            </h1>
            <p className="max-w-2xl text-sm text-[var(--text-muted)]">
              {t('leaderboard.subtitle')}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-xl border border-[var(--border)] bg-[var(--surface)] px-3 py-1.5 text-xs font-semibold text-[var(--text-muted)]">
              {t(dbStatus.labelKey)}
            </span>
            {isAdmin && (
              <Button variant="primary" size="sm" onClick={handleExportCsv} data-testid="admin-export-csv">
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{t('leaderboard.exportCsv')}</span>
              </Button>
            )}
          </div>
        </header>

        {/* Filters */}
        <section className="grid grid-cols-1 gap-3 rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:grid-cols-3 sm:p-5">
          <div>
            <label htmlFor="lb-district" className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('leaderboard.filterDistrict')}
            </label>
            <select
              id="lb-district"
              value={selectedDistrict}
              onChange={(e) => setSelectedDistrict(e.target.value)}
              data-testid="leaderboard-district-filter"
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="all">{t('leaderboard.allDistricts')}</option>
              {districts.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="lb-sport" className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('leaderboard.filterSport')}
            </label>
            <select
              id="lb-sport"
              value={selectedSport}
              onChange={(e) => setSelectedSport(e.target.value)}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="all">{t('leaderboard.allSports')}</option>
              {sports.map((s) => (
                <option key={s.id} value={s.id}>
                  {t(s.titleKey)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="lb-mode" className="block text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              {t('leaderboard.filterMode')}
            </label>
            <select
              id="lb-mode"
              value={selectedMode}
              onChange={(e) => setSelectedMode(e.target.value as AssessmentRuleMode | 'all')}
              className="mt-1 w-full rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)]"
            >
              <option value="strict">{t('assess.ruleModes.strict')}</option>
              <option value="practice">{t('assess.ruleModes.practice')}</option>
              <option value="all">{t('discover.allOption')}</option>
            </select>
          </div>
        </section>

        {/* Top 3 Podium */}
        {ranked.length > 0 && (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {ranked.slice(0, 3).map((entry, idx) => {
              const sport = sportById.get(entry.sportId);
              return (
                <div
                  key={entry.id}
                  className={cn(
                    'rounded-3xl border p-5',
                    idx === 0
                      ? 'border-[#F5C451] bg-gradient-to-br from-[#2C3A1F] to-[#1A3852]'
                      : 'border-[var(--border)] bg-[var(--surface)]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-black/30 px-2.5 py-1 text-xs font-extrabold text-[var(--accent)]">
                      <Medal className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>#{idx + 1}</span>
                    </span>
                    <span className="rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-bold uppercase text-[var(--text-muted)]">
                      {entry.isSample ? t('leaderboard.sampleTag') : t('leaderboard.liveTag')}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedCardEntry(entry)}
                    data-testid={`leaderboard-podium-name-${idx}`}
                    className="mt-3 block text-left text-lg font-extrabold text-white underline-offset-4 hover:text-[var(--accent)] hover:underline cursor-pointer"
                  >
                    {entry.athleteName}
                  </button>
                  <p className="flex items-center gap-1 text-xs text-[var(--text-muted)]">
                    <MapPin className="h-3.5 w-3.5 text-[var(--accent)]" aria-hidden="true" />
                    <span>{entry.district}</span>
                  </p>
                  <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-3">
                    <span className="text-xs text-[var(--text-muted)]">
                      {sport ? t(sport.titleKey) : entry.sportId}
                    </span>
                    <span className="font-mono text-xl font-extrabold text-[#C6F36C]">
                      {entry.validReps} reps
                    </span>
                  </div>
                </div>
              );
            })}
          </section>
        )}

        {/* Full Rankings Table */}
        <section className="overflow-hidden rounded-3xl border border-[var(--border)] bg-[var(--surface)]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="border-b border-[var(--border)] bg-[var(--surface-elevated)] text-xs uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">{t('leaderboard.colAthlete')}</th>
                  <th className="px-4 py-3">{t('leaderboard.colDistrict')}</th>
                  <th className="px-4 py-3">{t('leaderboard.colSport')}</th>
                  <th className="px-4 py-3">{t('leaderboard.colMode')}</th>
                  <th className="px-4 py-3 text-right">{t('leaderboard.colReps')}</th>
                  <th className="px-4 py-3 text-right">{t('leaderboard.colTime')}</th>
                  {isAdmin && <th className="px-4 py-3 text-right">{t('leaderboard.colAction')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]/60">
                {ranked.map((entry, idx) => {
                  const sport = sportById.get(entry.sportId);
                  return (
                    <tr key={entry.id} className="hover:bg-white/5">
                      <td className="px-4 py-3 font-mono font-bold text-[var(--accent)]">{idx + 1}</td>
                      <td className="px-4 py-3 font-semibold text-white">
                        <button
                          type="button"
                          onClick={() => setSelectedCardEntry(entry)}
                          data-testid={`leaderboard-athlete-btn-${idx}`}
                          className="text-left font-semibold text-white underline-offset-4 hover:text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          {entry.athleteName}
                        </button>
                        {entry.isSample && (
                          <span className="ml-2 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold uppercase text-[var(--text-muted)]">
                            {t('leaderboard.sampleTag')}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">{entry.district}</td>
                      <td className="px-4 py-3">{sport ? t(sport.titleKey) : entry.sportId}</td>
                      <td className="px-4 py-3">
                        <span
                          className={cn(
                            'rounded-full px-2.5 py-0.5 text-xs font-bold',
                            entry.ruleMode === 'strict'
                              ? 'bg-[#F5C451]/20 text-[#F5C451]'
                              : 'bg-sky-500/20 text-sky-300'
                          )}
                        >
                          {t(`assess.ruleModes.${entry.ruleMode}`)}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold text-[#C6F36C]">
                        {entry.validReps}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-xs text-[var(--text-muted)]">
                        {formatGoalDuration(entry.durationMs)}
                      </td>
                      {isAdmin && (
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedCardEntry(entry)}
                            className="inline-flex items-center rounded-lg border border-[var(--accent)] px-2.5 py-1 text-xs font-bold text-[var(--accent)] hover:bg-[var(--accent)] hover:text-[var(--on-accent)] cursor-pointer"
                          >
                            {t('leaderboard.viewCard')}
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })}
                {ranked.length === 0 && (
                  <tr>
                    <td colSpan={isAdmin ? 8 : 7} className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                      {t('leaderboard.empty')}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Admin Overview Strip */}
        <section
          data-testid="admin-performance-section"
          className="rounded-3xl border border-[var(--border)] bg-[var(--surface-elevated)] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Shield className="h-5 w-5 text-[var(--accent)]" aria-hidden="true" />
              <div>
                <h2 className="font-display-heading text-lg font-bold text-white">
                  {t('leaderboard.adminHeading')}
                </h2>
                <p className="text-xs text-[var(--text-muted)]">
                  {isAdmin ? t('leaderboard.adminActiveBody') : t('leaderboard.adminLockedBody')}
                </p>
              </div>
            </div>
            {!isAdmin && (
              <Link
                to="/login"
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--on-accent)]"
              >
                <span>{t('leaderboard.signInAdminCta')}</span>
              </Link>
            )}
          </div>

          {isAdmin && (
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <span className="flex items-center gap-1 text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t('leaderboard.adminAthletes')}</span>
                </span>
                <p className="mt-1 font-mono text-2xl font-extrabold text-white">
                  {dbAthletes.length}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {t('leaderboard.adminDistricts')}
                </span>
                <p className="mt-1 font-mono text-2xl font-extrabold text-[var(--accent)]">
                  {districts.length}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {t('leaderboard.adminStrictSessions')}
                </span>
                <p className="mt-1 font-mono text-2xl font-extrabold text-[#C6F36C]">
                  {dbResults.filter((r) => r.ruleMode === 'strict').length}
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/25 p-3.5">
                <span className="text-[11px] font-bold uppercase text-[var(--text-muted)]">
                  {t('leaderboard.adminTotalReps')}
                </span>
                <p className="mt-1 font-mono text-2xl font-extrabold text-sky-300">
                  {dbResults.reduce((s, r) => s + r.validReps, 0)}
                </p>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Instant 3D Athlete Report Card Modal */}
      {modalAthlete && modalStats && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${modalAthlete.name} 3D report card`}
          data-testid="leaderboard-report-card-modal"
          onClick={() => setSelectedCardEntry(null)}
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-md rounded-3xl border border-white/20 bg-[#0D1A2E]/95 p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <p className="font-display-heading text-sm font-extrabold uppercase tracking-wider text-[var(--accent)]">
                {modalAthlete.name} · 3D Report Card
              </p>
              <button
                type="button"
                onClick={() => setSelectedCardEntry(null)}
                data-testid="close-leaderboard-card-modal"
                aria-label="Close report card"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/20 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <FifaAthleteCard
              athlete={modalAthlete}
              stats={modalStats}
              sportLabels={modalSportLabels}
            />
          </div>
        </div>
      )}
    </div>
  );
}
