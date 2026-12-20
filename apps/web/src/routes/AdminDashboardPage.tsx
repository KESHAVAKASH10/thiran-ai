import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import {
  Activity,
  Award,
  BarChart3,
  Database,
  Download,
  MapPin,
  Mic,
  MicOff,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Volume2,
  WifiOff,
  X,
} from 'lucide-react';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { computeAthleteCardStats, databaseAdapter } from '@/adapters/databaseAdapter';
import {
  listOfflineScores,
  saveOfflineScore,
  syncPendingOfflineScores,
  type OfflineScoreRecord,
} from '@/adapters/offlineScoreDb';
import {
  parseVoiceAssessorCommand,
  speakAssessorResponse,
  startVoiceRecognition,
  type VoiceAssessorLang,
} from '@/adapters/voiceAssessor';
import { formatGoalDuration } from '@/components/assess/CelebrationCard';
import { FifaAthleteCard } from '@/components/progress/FifaAthleteCard';
import { SystemReadinessPanel } from '@/features/member4/SystemReadinessPanel';
import { ScoutConsolePanel } from '@/features/scoutTrainer/ScoutConsolePanel';
import { fetchRealScoutRoster } from '@/features/scoutTrainer/scoutService';
import type { AthleteProfile, StrictResultRecord } from '@thiran/contracts';
import { Button } from '@/components/ui/Button';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';
import { ROUTE_THEMES } from '@/themes/routeThemes';

const ADMIN_THEME_VARS = {
  '--bg': ROUTE_THEMES.admin.bg,
  '--surface': ROUTE_THEMES.admin.surface,
  '--surface-elevated': ROUTE_THEMES.admin.surfaceElevated,
  '--text': ROUTE_THEMES.admin.text,
  '--text-muted': ROUTE_THEMES.admin.textMuted,
  '--border': ROUTE_THEMES.admin.border,
  '--accent': ROUTE_THEMES.admin.accent,
  '--on-accent': ROUTE_THEMES.admin.onAccent,
  '--focus-ring': ROUTE_THEMES.admin.focusRing,
} as React.CSSProperties;

const DISTRICT_COLORS = ['#C6F36C', '#38BDF8', '#F5C451', '#FF6B4A', '#A78BFA', '#34D399'];

const SPORT_PALETTES = [
  { bg: 'from-[#0D382B] to-[#145542]', border: '#34D399', bar: '#6EE7B7', text: '#ECFDF5' },
  { bg: 'from-[#0F2A4D] to-[#16417A]', border: '#38BDF8', bar: '#7DD3FC', text: '#F0F9FF' },
  { bg: 'from-[#361C6E] to-[#522AA8]', border: '#A78BFA', bar: '#C4B5FD', text: '#F5F3FF' },
  { bg: 'from-[#5B210B] to-[#8C3414]', border: '#FF6B4A', bar: '#FDBA74', text: '#FFF7ED' },
  { bg: 'from-[#473308] to-[#73510D]', border: '#F5C451', bar: '#FDE047', text: '#FEFCE8' },
  { bg: 'from-[#183329] to-[#244E3D]', border: '#C6F36C', bar: '#C6F36C', text: '#F7FEE7' },
];

export default function AdminDashboardPage() {
  const { t } = useTranslation();
  const { currentProfile, effectiveReducedMotion } = useAppContext();
  // Real-data-only Admin / Scout mode: NEVER mixes sample/seed rows into /admin
  const [dbAthletes, setDbAthletes] = useState<AthleteProfile[]>([]);
  const [dbResults, setDbResults] = useState<StrictResultRecord[]>([]);

  const sports = useMemo(() => contentCatalogAdapter.getSports(), []);
  const sportById = useMemo(() => new Map(sports.map((s) => [s.id, s])), [sports]);

  const [districtFilter, setDistrictFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedAthleteId, setSelectedAthleteId] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState<VoiceAssessorLang>('en-IN');
  const [isListening, setIsListening] = useState(false);
  const [voiceInput, setVoiceInput] = useState('');
  const [voiceResponse, setVoiceResponse] = useState<{
    transcript: string;
    answer: string;
    highlightLabel?: string;
    highlightValue?: string;
    detailKind?: { type: 'district' | 'strict' | 'practice' | 'all' | 'sport' | 'athletes'; key?: string; title: string };
  } | null>(null);
  const [deepDetail, setDeepDetail] = useState<{
    type: 'district' | 'strict' | 'practice' | 'all' | 'sport' | 'athletes';
    key?: string;
    title: string;
  } | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);

  const [offlineRows, setOfflineRows] = useState<OfflineScoreRecord[]>([]);
  const [syncStatus, setSyncStatus] = useState<string>('');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator === 'undefined' ? true : navigator.onLine
  );

  useEffect(() => {
    void listOfflineScores().then(setOfflineRows).catch(() => {});
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      recognitionRef.current?.stop();
    };
  }, []);

  const pendingSyncCount = offlineRows.filter((r) => !r.synced).length;

  const handleSyncOffline = async () => {
    const res = await syncPendingOfflineScores();
    const updated = await listOfflineScores();
    setOfflineRows(updated);
    setSyncStatus(
      res.syncedCount > 0
        ? `Synced ${res.syncedCount} score record(s) cleanly.`
        : res.remainingCount > 0
          ? `Offline — ${res.remainingCount} queued on device.`
          : 'All scores are synced.'
    );
  };

  const isAdmin = currentProfile.role === 'admin';

  useEffect(() => {
    if (!isAdmin) return;
    let active = true;
    void fetchRealScoutRoster().then((res) => {
      if (!active) return;
      setDbAthletes(res.athletes);
      setDbResults(res.results);
      setSelectedAthleteId((prev) => prev ?? res.athletes[0]?.id ?? null);
    });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const districts = useMemo(() => {
    const set = new Set<string>();
    for (const a of dbAthletes) if (a.district) set.add(a.district);
    for (const r of dbResults) if (r.district) set.add(r.district);
    return Array.from(set).sort();
  }, [dbAthletes, dbResults]);

  const filteredResults = useMemo(
    () =>
      dbResults.filter((r) => (districtFilter === 'all' ? true : r.district === districtFilter)),
    [dbResults, districtFilter]
  );

  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dbAthletes.filter((a) => {
      if (districtFilter !== 'all' && a.district !== districtFilter) return false;
      if (!q) return true;
      return (
        a.name.toLowerCase().includes(q) || a.district.toLowerCase().includes(q)
      );
    });
  }, [dbAthletes, districtFilter, searchQuery]);

  const totalReps = useMemo(
    () => filteredResults.reduce((sum, r) => sum + r.validReps, 0),
    [filteredResults]
  );
  const strictCount = useMemo(
    () => filteredResults.filter((r) => r.ruleMode === 'strict').length,
    [filteredResults]
  );
  const practiceCount = filteredResults.length - strictCount;
  const strictPct =
    filteredResults.length > 0 ? Math.round((strictCount / filteredResults.length) * 100) : 0;

  // District volume chart data
  const districtStats = useMemo(() => {
    const map = new Map<string, { district: string; reps: number; athletes: Set<string>; strict: number }>();
    for (const r of dbResults) {
      const key = r.district || 'Unknown';
      const entry = map.get(key) ?? { district: key, reps: 0, athletes: new Set<string>(), strict: 0 };
      entry.reps += r.validReps;
      entry.athletes.add(r.athleteId);
      if (r.ruleMode === 'strict') entry.strict += 1;
      map.set(key, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.reps - a.reps);
  }, [dbResults]);
  const maxDistrictReps = Math.max(1, ...districtStats.map((d) => d.reps));

  // Sport breakdown data
  const sportStats = useMemo(() => {
    const map = new Map<string, { sportId: string; reps: number; sessions: number; mistakes: number }>();
    for (const r of filteredResults) {
      const entry = map.get(r.sportId) ?? { sportId: r.sportId, reps: 0, sessions: 0, mistakes: 0 };
      entry.reps += r.validReps;
      entry.sessions += 1;
      entry.mistakes += r.mistakesCount;
      map.set(r.sportId, entry);
    }
    return Array.from(map.values()).sort((a, b) => b.reps - a.reps);
  }, [filteredResults]);
  const maxSportReps = Math.max(1, ...sportStats.map((s) => s.reps));

  const activeAthlete =
    dbAthletes.find((a) => a.id === selectedAthleteId) ?? filteredAthletes[0] ?? dbAthletes[0];

  const activeAthleteStats = useMemo(
    () => (activeAthlete ? computeAthleteCardStats(activeAthlete, dbResults) : null),
    [activeAthlete, dbResults]
  );

  const activeSportLabels = useMemo(
    () =>
      (activeAthlete?.preferredSports ?? []).map((id) => {
        const s = sportById.get(id);
        return s ? t(s.titleKey) : id;
      }),
    [activeAthlete, sportById, t]
  );

  const handleExportCsv = () => {
    const csv = databaseAdapter.exportResultsCsv();
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'thiran-district-athletes-report.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const executeVoiceCommand = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed) return;
    const intent = parseVoiceAssessorCommand(trimmed);
    const topDist = districtStats[0];
    let answer = '';
    let highlightLabel: string | undefined;
    let highlightValue: string | undefined;

    if (intent.type === 'query_top_district' && topDist) {
      setDistrictFilter(topDist.district);
      highlightLabel = 'Top District';
      highlightValue = `${topDist.district} · ${topDist.reps} reps`;
      const detailKind = {
        type: 'district' as const,
        key: topDist.district,
        title: `${topDist.district} — Deep District Analytics`,
      };
      setDeepDetail(detailKind);
      answer =
        voiceLang === 'hi-IN'
          ? `शीर्ष जिला ${topDist.district} है, कुल ${topDist.reps} सही रेप के साथ।`
          : voiceLang === 'ta-IN'
            ? `சிறந்த மாவட்டம் ${topDist.district}, மொத்தம் ${topDist.reps} சரியான எண்ணிக்கைகள்.`
            : `${topDist.district} leads all districts with ${topDist.reps} valid reps and ${topDist.strict} strict runs. Full athlete breakdown opened below.`;
      setVoiceResponse({ transcript: trimmed, answer, highlightLabel, highlightValue, detailKind });
      speakAssessorResponse(answer, voiceLang);
      return;
    } else if (intent.type === 'query_total_reps') {
      highlightLabel = 'Total Valid Reps';
      highlightValue = String(totalReps);
      const detailKind = {
        type: 'all' as const,
        title: 'All Valid Reps — Session Breakdown',
      };
      setDeepDetail(detailKind);
      answer =
        voiceLang === 'hi-IN'
          ? `कुल ${totalReps} सही रेप दर्ज हैं।`
          : voiceLang === 'ta-IN'
            ? `மொத்தம் ${totalReps} சரியான எண்ணிக்கைகள் பதிவாகியுள்ளன.`
            : `There are ${totalReps} verified valid reps across ${filteredResults.length} sessions.`;
      setVoiceResponse({ transcript: trimmed, answer, highlightLabel, highlightValue, detailKind });
      speakAssessorResponse(answer, voiceLang);
      return;
    } else if (intent.type === 'query_strict_runs') {
      highlightLabel = 'Strict Compliance';
      highlightValue = `${strictCount} runs (${strictPct}%)`;
      const detailKind = {
        type: 'strict' as const,
        title: 'Strict Assessments — Official Breakdown',
      };
      setDeepDetail(detailKind);
      answer =
        voiceLang === 'hi-IN'
          ? `${strictCount} सख्त मूल्यांकन पूरे हुए हैं (${strictPct} प्रतिशत)।`
          : voiceLang === 'ta-IN'
            ? `${strictCount} கடுமையான மதிப்பீடுகள் முடிக்கப்பட்டுள்ளன (${strictPct} சதவீதம்).`
            : `${strictCount} strict assessments recorded, representing ${strictPct} percent of all sessions.`;
      setVoiceResponse({ transcript: trimmed, answer, highlightLabel, highlightValue, detailKind });
      speakAssessorResponse(answer, voiceLang);
      return;
    } else if (intent.type === 'query_athlete_count') {
      highlightLabel = 'Registered Athletes';
      highlightValue = `${filteredAthletes.length} athletes`;
      const detailKind = {
        type: 'athletes' as const,
        title: 'All Registered Athletes — Performance Overview',
      };
      setDeepDetail(detailKind);
      answer =
        voiceLang === 'hi-IN'
          ? `कुल ${filteredAthletes.length} खिलाड़ी पंजीकृत हैं।`
          : voiceLang === 'ta-IN'
            ? `மொத்தம் ${filteredAthletes.length} வீரர்கள் பதிவு செய்துள்ளனர்.`
            : `${filteredAthletes.length} athletes are active across ${districts.length} districts.`;
      setVoiceResponse({ transcript: trimmed, answer, highlightLabel, highlightValue, detailKind });
      speakAssessorResponse(answer, voiceLang);
      return;
    } else if (intent.type === 'query_district') {
      const distRows = dbResults.filter(
        (r) => r.district.toLowerCase() === intent.district.toLowerCase()
      );
      const reps = distRows.reduce((s, r) => s + r.validReps, 0);
      const matchedDist =
        districts.find((d) => d.toLowerCase() === intent.district.toLowerCase()) ?? intent.district;
      setDistrictFilter(districts.includes(matchedDist) ? matchedDist : 'all');
      highlightLabel = matchedDist;
      highlightValue = `${reps} reps · ${distRows.length} sessions`;
      const detailKind = {
        type: 'district' as const,
        key: matchedDist,
        title: `${matchedDist} — Deep District Analytics`,
      };
      setDeepDetail(detailKind);
      answer =
        voiceLang === 'hi-IN'
          ? `${matchedDist} जिले में ${reps} सही रेप और ${distRows.length} सत्र हैं।`
          : voiceLang === 'ta-IN'
            ? `${matchedDist} மாவட்டத்தில் ${reps} சரியான எண்ணிக்கைகள் உள்ளன.`
            : `Showing ${matchedDist}: ${reps} valid reps across ${distRows.length} sessions.`;
      setVoiceResponse({ transcript: trimmed, answer, highlightLabel, highlightValue, detailKind });
      speakAssessorResponse(answer, voiceLang);
      return;
    } else if (intent.type === 'query_athlete') {
      const match = dbAthletes.find((a) =>
        a.name.toLowerCase().includes(intent.query.toLowerCase())
      );
      if (match) {
        setSelectedAthleteId(match.id);
        setSearchQuery(match.name);
        const athReps = dbResults
          .filter((r) => r.athleteId === match.id)
          .reduce((s, r) => s + r.validReps, 0);
        highlightLabel = match.name;
        highlightValue = `${match.district} · ${athReps} reps`;
        answer = `Showing ${match.name} from ${match.district} with ${athReps} valid reps on screen.`;
      } else {
        answer = `Could not find an athlete matching ${intent.query}.`;
      }
    } else if (intent.type === 'next_athlete') {
      const list = filteredAthletes.length ? filteredAthletes : dbAthletes;
      const curIdx = list.findIndex((a) => a.id === activeAthlete?.id);
      const next = list[(curIdx + 1) % Math.max(1, list.length)];
      if (next) {
        setSelectedAthleteId(next.id);
        highlightLabel = 'Active Athlete';
        highlightValue = `${next.name} (${next.district})`;
        answer =
          voiceLang === 'hi-IN'
            ? `अगला खिलाड़ी ${next.name}, जिला ${next.district}।`
            : voiceLang === 'ta-IN'
              ? `அடுத்த வீரர் ${next.name}, மாவட்டம் ${next.district}.`
              : `Switched to next athlete: ${next.name} from ${next.district}.`;
      }
    } else if (intent.type === 'start_flamingo') {
      highlightLabel = 'Flamingo Balance Test';
      highlightValue = 'Ready to launch';
      answer =
        voiceLang === 'hi-IN'
          ? 'फ्लेमिंगो संतुलन परीक्षण के लिए तैयार। खिलाड़ी को एक पैर पर खड़ा करें।'
          : voiceLang === 'ta-IN'
            ? 'ஃபிளமிங்கோ சமநிலை சோதனை தயார். வீரர் ஒரு காலில் நிற்கவும்.'
            : 'Flamingo balance test queued. Ready to start timer on single-leg hold.';
    } else if (intent.type === 'record_reps' && activeAthlete) {
      await saveOfflineScore({
        id: `voice-${Date.now()}`,
        athleteId: activeAthlete.id,
        athleteName: activeAthlete.name,
        district: activeAthlete.district,
        sportId: 'squat',
        ruleMode: 'strict',
        validReps: intent.reps,
        invalidReps: 0,
        durationMs: 0,
        integrityScore: 95,
        source: 'voice',
        synced: false,
        createdAt: new Date().toISOString(),
      });
      const updated = await listOfflineScores();
      setOfflineRows(updated);
      highlightLabel = 'Offline Score Saved';
      highlightValue = `${intent.reps} reps → ${activeAthlete.name}`;
      answer =
        voiceLang === 'hi-IN'
          ? `${activeAthlete.name} के लिए ${intent.reps} रेप ऑफ़लाइन सुरक्षित कर दिए गए हैं।`
          : voiceLang === 'ta-IN'
            ? `${activeAthlete.name} அவர்களுக்கு ${intent.reps} எண்ணிக்கைகள் சேமிக்கப்பட்டன.`
            : `Recorded ${intent.reps} reps for ${activeAthlete.name} into offline score storage.`;
    } else if (intent.type === 'export_csv') {
      handleExportCsv();
      highlightLabel = 'CSV Export';
      highlightValue = 'Downloaded';
      answer = 'Exported the district athlete performance report as CSV.';
    } else {
      answer = `Heard "${trimmed}". Try asking: "top district", "strict runs", "total reps", "show Chennai", "next athlete", "start flamingo test", or "record 42 reps".`;
    }

    setVoiceResponse({ transcript: trimmed, answer, highlightLabel, highlightValue });
    // Explicit voice action always speaks audibly regardless of OS motion setting
    speakAssessorResponse(answer, voiceLang);
  };

  const handleToggleMic = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }
    setIsListening(true);
    recognitionRef.current = startVoiceRecognition(voiceLang, {
      onResult: (transcript) => {
        setVoiceInput(transcript);
        void executeVoiceCommand(transcript);
      },
      onError: (err) => {
        setVoiceResponse({
          transcript: 'Microphone',
          answer: err,
        });
      },
      onEnd: () => {
        setIsListening(false);
      },
    });
  };

  if (!isAdmin) {
    return (
      <div
        data-theme="admin"
        style={ADMIN_THEME_VARS}
        className="thiran-admin-stadium-bg min-h-full px-4 py-16 text-[var(--text)] sm:px-6"
      >
        <div className="mx-auto max-w-lg rounded-3xl border border-[#F5C451]/45 bg-[#111E38]/90 p-8 text-center shadow-2xl backdrop-blur-xl">
          <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#F5C451]/50 bg-[#F5C451]/15 text-[#F5C451]">
            <ShieldCheck className="h-8 w-8" aria-hidden="true" />
          </div>
          <h1 className="font-display-heading text-2xl font-extrabold text-white">
            {t('adminPortal.lockedTitle')}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#C4D4EE]">
            {t('adminPortal.lockedBody')}
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              to="/login"
              className="thiran-glass-btn-lime inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-extrabold"
            >
              {t('leaderboard.signInAdminCta')}
            </Link>
            <Link
              to="/"
              className="thiran-glass-btn inline-flex min-h-11 items-center justify-center rounded-xl px-5 py-2.5 text-sm font-bold text-white"
            >
              {t('nav.home')}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      data-theme="admin"
      data-testid="admin-dashboard-page"
      style={ADMIN_THEME_VARS}
      className="thiran-admin-stadium-bg min-h-full text-[var(--text)]"
    >
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero Command Banner */}
        <motion.header
          initial={effectiveReducedMotion ? false : { opacity: 0, y: 14 }}
          animate={effectiveReducedMotion ? undefined : { opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="relative overflow-hidden rounded-3xl border border-white/20 bg-gradient-to-r from-[#0F2447]/95 via-[#1C1E57]/92 to-[#0E3F35]/95 p-6 shadow-2xl sm:p-8"
        >
          {/* Decorative court & stadium track lines inside hero */}
          <svg
            aria-hidden="true"
            viewBox="0 0 800 220"
            className="pointer-events-none absolute right-0 top-0 h-full w-2/3 opacity-20"
            preserveAspectRatio="xMaxYMid slice"
          >
            <circle cx="650" cy="110" r="95" fill="none" stroke="#C6F36C" strokeWidth="2" />
            <circle cx="650" cy="110" r="145" fill="none" stroke="#38BDF8" strokeWidth="1.5" strokeDasharray="8 8" />
            <line x1="360" y1="0" x2="780" y2="220" stroke="#F5C451" strokeWidth="1.5" />
            <line x1="420" y1="0" x2="800" y2="195" stroke="#FF6B4A" strokeWidth="1.5" />
          </svg>

          <div className="relative z-10 flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
            <div className="max-w-2xl space-y-2.5">
              <span className="inline-flex items-center gap-2 rounded-full border border-[#C6F36C]/45 bg-[#C6F36C]/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-[#C6F36C]">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('adminPortal.eyebrow')}</span>
              </span>
              <h1 className="font-display-heading text-2xl font-extrabold tracking-tight text-white sm:text-4xl">
                {t('adminPortal.title')}
              </h1>
              <p className="text-sm leading-relaxed text-[#D4E1F7] sm:text-base">
                {t('adminPortal.subtitle', { name: currentProfile.name })}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 shrink-0">
              <Button
                variant="primary"
                onClick={handleExportCsv}
                data-testid="admin-dashboard-export-csv"
                className="thiran-glass-btn-lime border-0"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                <span>{t('leaderboard.exportCsv')}</span>
              </Button>
              <Link
                to="/progress"
                className="thiran-glass-btn inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white"
              >
                <Users className="h-4 w-4 text-[#38BDF8]" aria-hidden="true" />
                <span>{t('adminPortal.viewPlayersProgress')}</span>
              </Link>
              <Link
                to="/leaderboard"
                className="thiran-glass-btn inline-flex min-h-10 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white"
              >
                <Trophy className="h-4 w-4 text-[#F5C451]" aria-hidden="true" />
                <span>{t('nav.leaderboard')}</span>
              </Link>
            </div>
          </div>

          {/* District Filter Pills */}
          <div className="relative z-10 mt-6 flex flex-wrap items-center gap-2 border-t border-white/15 pt-4">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#B9C8E4]">
              <MapPin className="h-3.5 w-3.5 text-[#F5C451]" aria-hidden="true" />
              <span>{t('leaderboard.filterDistrict')}:</span>
            </span>
            <button
              type="button"
              onClick={() => setDistrictFilter('all')}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-bold transition-all cursor-pointer',
                districtFilter === 'all'
                  ? 'bg-[#C6F36C] text-[#09111F] shadow-sm'
                  : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
              )}
            >
              {t('leaderboard.allDistricts')}
            </button>
            {districts.map((dist, idx) => {
              const active = districtFilter === dist;
              const col = DISTRICT_COLORS[idx % DISTRICT_COLORS.length];
              return (
                <button
                  key={dist}
                  type="button"
                  onClick={() => {
                    setDistrictFilter(dist);
                    setDeepDetail({
                      type: 'district',
                      key: dist,
                      title: `${dist} — Deep District Analytics`,
                    });
                  }}
                  style={active ? { backgroundColor: col, color: '#09111F' } : undefined}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-bold transition-all cursor-pointer',
                    active
                      ? 'shadow-sm'
                      : 'border border-white/20 bg-white/10 text-white hover:bg-white/20'
                  )}
                >
                  {dist}
                </button>
              );
            })}
          </div>
        </motion.header>

        {/* Admin / Scout Console: Open Trials, Ranked Applicants & In-App + WhatsApp Outreach (Real Data Only) */}
        <ScoutConsolePanel realAthletes={dbAthletes} />

        {/* Multilingual Voice-First Assessor Mic Bar (EN / தமிழ் / हिन्दी) + Offline Score-Only Sync */}
        <section
          aria-label="Voice Assessor and Offline Sync"
          data-testid="admin-voice-assessor-panel"
          className="grid grid-cols-1 gap-4 rounded-3xl border border-[#38BDF8]/40 bg-gradient-to-r from-[#0E2440]/95 via-[#171E47]/95 to-[#0D312C]/95 p-5 shadow-xl lg:grid-cols-12 lg:items-center"
        >
          <div className="space-y-3 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleMic}
                data-testid="admin-voice-mic-btn"
                aria-pressed={isListening}
                className={cn(
                  'inline-flex min-h-11 items-center gap-2 rounded-2xl px-4 py-2 text-sm font-extrabold shadow-lg transition-all cursor-pointer',
                  isListening
                    ? 'animate-pulse bg-[#FF6B4A] text-white ring-2 ring-white/60'
                    : 'thiran-glass-btn-lime'
                )}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Mic className="h-4 w-4" aria-hidden="true" />
                )}
                <span>{isListening ? 'Listening…' : 'Ask by Voice'}</span>
              </button>

              {/* Language selector: English / Tamil / Hindi */}
              <div className="inline-flex rounded-xl border border-white/20 bg-black/30 p-1">
                {(
                  [
                    { code: 'en-IN', label: 'EN' },
                    { code: 'ta-IN', label: 'தமிழ்' },
                    { code: 'hi-IN', label: 'हिन्दी' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.code}
                    type="button"
                    onClick={() => setVoiceLang(item.code)}
                    aria-pressed={voiceLang === item.code}
                    className={cn(
                      'rounded-lg px-2.5 py-1 text-xs font-bold transition-colors cursor-pointer',
                      voiceLang === item.code
                        ? 'bg-[#38BDF8] text-[#082032]'
                        : 'text-white/80 hover:text-white'
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {/* Typed command fallback */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void executeVoiceCommand(voiceInput);
                }}
                className="flex min-w-[200px] flex-1 items-center gap-1.5"
              >
                <input
                  type="text"
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                  placeholder='Try "top district", "next athlete", or "record 42 reps"'
                  data-testid="admin-voice-command-input"
                  className="min-h-10 w-full rounded-xl border border-white/20 bg-white/10 px-3 py-1.5 text-xs text-white placeholder:text-white/55 focus:outline-none focus:ring-2 focus:ring-[#C6F36C]"
                />
                <button
                  type="submit"
                  aria-label="Run voice command"
                  data-testid="admin-voice-command-submit"
                  className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white hover:bg-white/25 cursor-pointer"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>

            {/* One-tap quick assessor voice commands */}
            <div className="flex flex-wrap gap-1.5">
              {[
                'Top district',
                'Total reps',
                'Strict runs',
                'Next athlete',
                'Start flamingo test',
                'Record 42 reps',
              ].map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => {
                    setVoiceInput(cmd);
                    void executeVoiceCommand(cmd);
                  }}
                  className="rounded-full border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-white/90 hover:bg-white/20 cursor-pointer"
                >
                  “{cmd}”
                </button>
              ))}
            </div>

            {voiceResponse && (
              <div
                data-testid="admin-voice-response"
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C6F36C]/45 bg-black/35 px-4 py-3 text-xs"
              >
                <div className="flex items-start gap-2.5 text-white">
                  <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-[#C6F36C]" aria-hidden="true" />
                  <div>
                    <p className="font-semibold text-[#C6F36C]">“{voiceResponse.transcript}”</p>
                    <p className="mt-0.5 text-white/95">{voiceResponse.answer}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => speakAssessorResponse(voiceResponse.answer, voiceLang)}
                    aria-label="Replay spoken answer"
                    className="inline-flex items-center gap-1 rounded-xl border border-[#C6F36C]/45 bg-[#C6F36C]/15 px-2.5 py-1.5 text-[11px] font-bold text-[#C6F36C] hover:bg-[#C6F36C]/25 cursor-pointer"
                  >
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Speak</span>
                  </button>
                  {voiceResponse.highlightValue && (
                    <button
                      type="button"
                      data-testid="voice-open-deep-detail"
                      onClick={() =>
                        setDeepDetail(
                          voiceResponse.detailKind ?? {
                            type: 'all',
                            title: voiceResponse.highlightLabel ?? 'Detailed Results',
                          }
                        )
                      }
                      className="rounded-xl border border-[#F5C451]/55 bg-[#F5C451]/20 px-3 py-1.5 text-right transition-colors hover:bg-[#F5C451]/30 cursor-pointer"
                    >
                      <span className="block text-[10px] font-bold uppercase text-[#FEF08A]">
                        {voiceResponse.highlightLabel} · Inspect →
                      </span>
                      <span className="font-mono text-sm font-extrabold text-white">
                        {voiceResponse.highlightValue}
                      </span>
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Offline-First Score-Only IndexedDB Sync Card */}
          <div className="flex flex-col justify-between gap-2.5 rounded-2xl border border-white/15 bg-black/30 p-4 lg:col-span-4">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#6EE7B7]">
                {isOnline ? (
                  <Database className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-4 w-4 text-[#FDE047]" aria-hidden="true" />
                )}
                <span>{isOnline ? 'Offline DB Ready' : 'Offline Mode Active'}</span>
              </span>
              <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#FDE047]">
                {pendingSyncCount} pending
              </span>
            </div>
            <p className="text-[11px] leading-snug text-[#C4D4EE]">
              IndexedDB stores <strong>numeric scores &amp; values only</strong> — zero raw video is saved or uploaded.
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-white/80">
                {offlineRows.length} local score(s)
              </span>
              <button
                type="button"
                onClick={() => void handleSyncOffline()}
                data-testid="admin-sync-offline-btn"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#6EE7B7]/45 bg-[#059669]/30 px-3 py-1.5 text-xs font-bold text-[#A7F3D0] hover:bg-[#059669]/45 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sync now</span>
              </button>
            </div>
            {syncStatus && (
              <p className="text-[11px] font-semibold text-[#C6F36C]">{syncStatus}</p>
            )}
          </div>
        </section>

        {/* Interactive Deep Analytics Drill-Down Panel (opens when clicking ANY District, KPI, Sport, or Voice Result) */}
        {deepDetail && (() => {
          const detailRows = dbResults.filter((r) => {
            if (deepDetail.type === 'district') return r.district === deepDetail.key;
            if (deepDetail.type === 'strict') return r.ruleMode === 'strict';
            if (deepDetail.type === 'practice') return r.ruleMode === 'practice';
            if (deepDetail.type === 'sport') return r.sportId === deepDetail.key;
            return true;
          });
          const detailAthletes = dbAthletes.filter((a) =>
            deepDetail.type === 'district' ? a.district === deepDetail.key : true
          );
          const totalDetailReps = detailRows.reduce((s, r) => s + r.validReps, 0);
          const totalDetailMistakes = detailRows.reduce((s, r) => s + r.mistakesCount, 0);
          const strictDetailCount = detailRows.filter((r) => r.ruleMode === 'strict').length;
          return (
            <section
              data-testid="admin-deep-detail-panel"
              aria-label={deepDetail.title}
              className="space-y-4 rounded-3xl border-2 border-[#F5C451]/60 bg-gradient-to-br from-[#13223D] via-[#1C214A] to-[#0E2F2C] p-6 shadow-2xl"
            >
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/15 pb-3">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FDE047]">
                    Deep Analytics Drill-Down
                  </span>
                  <h2 className="font-display-heading text-xl font-extrabold text-white">
                    {deepDetail.title}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setDeepDetail(null)}
                  aria-label="Close detail panel"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-black/30 p-3">
                  <span className="block text-[10px] font-bold uppercase text-[#7DD3FC]">Athletes</span>
                  <strong className="font-mono text-xl text-white">{detailAthletes.length}</strong>
                </div>
                <div className="rounded-xl bg-black/30 p-3">
                  <span className="block text-[10px] font-bold uppercase text-[#C6F36C]">Valid Reps</span>
                  <strong className="font-mono text-xl text-[#C6F36C]">{totalDetailReps}</strong>
                </div>
                <div className="rounded-xl bg-black/30 p-3">
                  <span className="block text-[10px] font-bold uppercase text-[#FDE047]">Strict Runs</span>
                  <strong className="font-mono text-xl text-[#FDE047]">{strictDetailCount}</strong>
                </div>
                <div className="rounded-xl bg-black/30 p-3">
                  <span className="block text-[10px] font-bold uppercase text-[#FCA5A5]">Mistakes Flagged</span>
                  <strong className="font-mono text-xl text-[#FCA5A5]">{totalDetailMistakes}</strong>
                </div>
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {detailRows.length === 0 ? (
                  <p className="text-xs text-[#C4D4EE]">No recorded sessions match this filter yet.</p>
                ) : (
                  detailRows.map((row) => {
                    const sp = sportById.get(row.sportId);
                    return (
                      <button
                        key={row.id}
                        type="button"
                        onClick={() => setSelectedAthleteId(row.athleteId)}
                        className="flex w-full flex-wrap items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/25 px-4 py-2.5 text-left text-xs hover:border-[#C6F36C] hover:bg-white/10 cursor-pointer"
                      >
                        <div>
                          <strong className="text-white">{row.athleteName}</strong>{' '}
                          <span className="text-[#B9C8E4]">
                            · {row.district} · {sp ? t(sp.titleKey) : row.sportId}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="rounded bg-[#C6F36C]/20 px-2 py-0.5 font-bold text-[#C6F36C]">
                            {row.validReps} valid
                          </span>
                          <span className="rounded bg-[#F5C451]/20 px-2 py-0.5 font-bold text-[#FDE047]">
                            {row.ruleMode}
                          </span>
                          <span className="text-[#FCA5A5]">{row.mistakesCount} flagged</span>
                          <span className="text-white/75">{formatGoalDuration(row.durationMs)}</span>
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </section>
          );
        })()}

        {/* 5 Distinct Multi-Color Sports KPI Cards (all clickable for deep details!) */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => setDeepDetail({ type: 'athletes', title: 'Registered Athletes — Full Breakdown' })}
            className="rounded-3xl border border-[#38BDF8]/50 bg-gradient-to-br from-[#0F2C50] to-[#0B1E38] p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#7DD3FC]">
                {t('leaderboard.adminAthletes')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38BDF8]/20 text-[#7DD3FC]">
                <Users className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display-heading text-3xl font-extrabold">{filteredAthletes.length}</p>
            <p className="mt-1 text-xs text-[#BAE6FD]/80">{t('adminPortal.kpiAthletesHint')} · Click for details</p>
          </button>

          <button
            type="button"
            onClick={() => setDeepDetail({ type: 'all', title: 'All Valid Reps — Session Breakdown' })}
            className="rounded-3xl border border-[#C6F36C]/50 bg-gradient-to-br from-[#193B25] to-[#0D2118] p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#C6F36C]">
                {t('leaderboard.adminTotalReps')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C6F36C]/20 text-[#C6F36C]">
                <Activity className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display-heading text-3xl font-extrabold">{totalReps}</p>
            <p className="mt-1 text-xs text-[#D9F99D]/80">{t('adminPortal.kpiRepsHint')} · Click for details</p>
          </button>

          <button
            type="button"
            onClick={() => setDeepDetail({ type: 'strict', title: 'Strict Assessments — Official Breakdown' })}
            className="rounded-3xl border border-[#F5C451]/55 bg-gradient-to-br from-[#4D3408] to-[#2B1D04] p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FDE047]">
                {t('leaderboard.adminStrictSessions')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#F5C451]/20 text-[#FDE047]">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display-heading text-3xl font-extrabold">{strictCount}</p>
            <p className="mt-1 text-xs text-[#FEF08A]/80">{strictPct}% {t('adminPortal.strictShare')} · Click for details</p>
          </button>

          <button
            type="button"
            onClick={() =>
              setDeepDetail({
                type: 'district',
                key: districtStats[0]?.district ?? 'Chennai',
                title: `${districtStats[0]?.district ?? 'Top District'} — District Analytics`,
              })
            }
            className="rounded-3xl border border-[#A78BFA]/55 bg-gradient-to-br from-[#351B6B] to-[#1D0F3D] p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#DDD6FE]">
                {t('leaderboard.adminDistricts')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#A78BFA]/20 text-[#DDD6FE]">
                <MapPin className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display-heading text-3xl font-extrabold">{districts.length}</p>
            <p className="mt-1 text-xs text-[#EDE9FE]/80">{t('adminPortal.kpiDistrictsHint')} · Click for details</p>
          </button>

          <button
            type="button"
            onClick={() => setDeepDetail({ type: 'practice', title: 'Practice Sessions — Detailed Breakdown' })}
            className="rounded-3xl border border-[#FF6B4A]/55 bg-gradient-to-br from-[#5A200D] to-[#321107] p-5 text-left text-white shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#FDBA74]">
                {t('adminPortal.practiceRuns')}
              </span>
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF6B4A]/20 text-[#FDBA74]">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </span>
            </div>
            <p className="mt-3 font-display-heading text-3xl font-extrabold">{practiceCount}</p>
            <p className="mt-1 text-xs text-[#FED7AA]/80">{t('adminPortal.kpiPracticeHint')} · Click for details</p>
          </button>
        </section>

        {/* Analytics Row: District Performance Bar Chart + Strict Compliance */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-white/15 bg-[#10203B]/90 p-6 shadow-xl backdrop-blur-md lg:col-span-7">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#38BDF8]/20 text-[#38BDF8]">
                  <BarChart3 className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="font-display-heading text-lg font-extrabold text-white">
                    {t('adminPortal.districtChartTitle')}
                  </h2>
                  <p className="text-xs text-[#B9C8E4]">{t('adminPortal.districtChartSub')}</p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {districtStats.length === 0 ? (
                <p className="text-sm text-[#B9C8E4]">{t('leaderboard.empty')}</p>
              ) : (
                districtStats.map((d, idx) => {
                  const widthPct = Math.max(8, Math.round((d.reps / maxDistrictReps) * 100));
                  const color = DISTRICT_COLORS[idx % DISTRICT_COLORS.length];
                  return (
                    <button
                      key={d.district}
                      type="button"
                      onClick={() => {
                        setDistrictFilter(d.district);
                        setDeepDetail({
                          type: 'district',
                          key: d.district,
                          title: `${d.district} — Deep District Analytics`,
                        });
                      }}
                      className="block w-full space-y-1.5 rounded-xl p-2 text-left transition-colors hover:bg-white/10 cursor-pointer"
                    >
                      <div className="flex items-center justify-between text-xs font-bold">
                        <span className="text-white">
                          {d.district}{' '}
                          <span className="font-normal text-[#9FB3D4]">
                            ({d.athletes.size} {t('leaderboard.adminAthletes').toLowerCase()}) · Inspect →
                          </span>
                        </span>
                        <span className="font-mono" style={{ color }}>
                          {d.reps} reps · {d.strict} strict
                        </span>
                      </div>
                      <div className="h-3 w-full overflow-hidden rounded-full bg-white/10">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${widthPct}%`, backgroundColor: color }}
                        />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-white/15 bg-gradient-to-br from-[#23194D]/92 via-[#19284A]/92 to-[#0F2F28]/92 p-6 shadow-xl backdrop-blur-md lg:col-span-5">
            <div>
              <h2 className="font-display-heading text-lg font-extrabold text-white">
                {t('adminPortal.complianceTitle')}
              </h2>
              <p className="mt-1 text-xs text-[#C7D4EC]">{t('adminPortal.complianceSub')}</p>

              <div className="mt-6 flex items-center gap-5">
                <div
                  aria-hidden="true"
                  className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full"
                  style={{
                    background: `conic-gradient(#C6F36C 0% ${strictPct}%, #FF6B4A ${strictPct}% 100%)`,
                  }}
                >
                  <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full bg-[#131F36]">
                    <span className="font-mono text-xl font-extrabold text-[#C6F36C]">{strictPct}%</span>
                    <span className="text-[10px] font-bold uppercase text-[#B9C8E4]">Strict</span>
                  </div>
                </div>

                <div className="space-y-3 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full bg-[#C6F36C]" aria-hidden="true" />
                    <span className="font-bold text-white">
                      Strict Assessment: {strictCount} ({strictPct}%)
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <span className="h-3 w-3 rounded-full bg-[#FF6B4A]" aria-hidden="true" />
                    <span className="font-bold text-white">
                      Practice Runs: {practiceCount} ({100 - strictPct}%)
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 rounded-2xl border border-[#F5C451]/35 bg-[#F5C451]/10 p-4 text-xs text-[#FEF08A]">
              <p className="font-bold">{t('adminPortal.adminNoticeTitle')}</p>
              <p className="mt-1 opacity-90">{t('adminPortal.adminNoticeBody')}</p>
            </div>
          </div>
        </section>

        {/* Sport Breakdown Multi-Color Cards */}
        <section className="space-y-4">
          <h2 className="font-display-heading text-xl font-extrabold text-white">
            {t('adminPortal.sportBreakdownTitle')}
          </h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sportStats.map((s, idx) => {
              const pal = SPORT_PALETTES[idx % SPORT_PALETTES.length];
              const meta = sportById.get(s.sportId);
              const barPct = Math.max(10, Math.round((s.reps / maxSportReps) * 100));
              const title = meta ? t(meta.titleKey) : s.sportId;
              return (
                <button
                  key={s.sportId}
                  type="button"
                  onClick={() =>
                    setDeepDetail({
                      type: 'sport',
                      key: s.sportId,
                      title: `${title} — Deep Exercise Analytics`,
                    })
                  }
                  style={{ borderColor: pal.border, color: pal.text }}
                  className={cn(
                    'rounded-2xl border bg-gradient-to-br p-4 text-left shadow-lg transition-transform hover:-translate-y-0.5 cursor-pointer',
                    pal.bg
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display-heading text-base font-extrabold">
                      {title}
                    </h3>
                    <span className="rounded-lg bg-black/30 px-2.5 py-0.5 font-mono text-xs font-bold">
                      {s.sessions} runs
                    </span>
                  </div>
                  <div className="mt-3 flex items-baseline justify-between">
                    <span className="font-mono text-2xl font-extrabold">{s.reps}</span>
                    <span className="text-xs opacity-80">valid reps · {s.mistakes} flagged · Inspect →</span>
                  </div>
                  <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-white/15">
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${barPct}%`, backgroundColor: pal.bar }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Roster Table + Live Athlete Performance Card Inspector */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          <div className="space-y-4 rounded-3xl border border-white/15 bg-[#10203B]/90 p-5 shadow-xl lg:col-span-7 sm:p-6">
            <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
              <h2 className="font-display-heading text-lg font-extrabold text-white">
                {t('adminPortal.rosterTitle')}
              </h2>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9FB3D4]" aria-hidden="true" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={t('adminPortal.searchPlaceholder')}
                  className="w-full rounded-xl border border-white/20 bg-white/10 py-2 pl-9 pr-3 text-sm text-white placeholder:text-[#9FB3D4] focus:outline-none focus:ring-2 focus:ring-[#C6F36C]"
                />
              </div>
            </div>

            <div className="space-y-2.5">
              {filteredAthletes.map((ath, idx) => {
                const isSelected = activeAthlete?.id === ath.id;
                const athResults = dbResults.filter((r) => r.athleteId === ath.id);
                const athReps = athResults.reduce((sum, r) => sum + r.validReps, 0);
                const bestStrict = athResults
                  .filter((r) => r.ruleMode === 'strict')
                  .sort((a, b) => b.validReps - a.validReps)[0];
                const accent = DISTRICT_COLORS[idx % DISTRICT_COLORS.length];

                return (
                  <button
                    key={ath.id}
                    type="button"
                    onClick={() => setSelectedAthleteId(ath.id)}
                    className={cn(
                      'flex w-full flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition-all cursor-pointer sm:flex-row sm:items-center',
                      isSelected
                        ? 'border-[#C6F36C] bg-[#1C3258] shadow-md'
                        : 'border-white/10 bg-white/5 hover:border-white/25 hover:bg-white/10'
                    )}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl font-display-heading text-sm font-extrabold text-[#09111F]"
                        style={{ backgroundColor: accent }}
                      >
                        {ath.name.split(/\s+/).slice(0, 2).map((p) => p[0]?.toUpperCase() ?? '').join('') || 'A'}
                      </span>
                      <div>
                        <p className="font-bold text-white">{ath.name}</p>
                        <p className="text-xs text-[#B9C8E4]">
                          {ath.district} · {athResults.length} sessions
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-xs">
                      <span className="rounded-lg bg-white/10 px-2.5 py-1 font-bold text-[#C6F36C]">
                        {athReps} reps
                      </span>
                      {bestStrict && (
                        <span className="rounded-lg bg-[#F5C451]/15 px-2.5 py-1 font-bold text-[#FDE047]">
                          {formatGoalDuration(bestStrict.durationMs)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
              {filteredAthletes.length === 0 && (
                <p className="py-6 text-center text-sm text-[#9FB3D4]">{t('leaderboard.empty')}</p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-[#A78BFA]/45 bg-gradient-to-br from-[#1C224A]/95 via-[#13223D]/95 to-[#102E36]/95 p-5 shadow-2xl lg:col-span-5">
            <p className="mb-3 text-center text-xs font-bold uppercase tracking-wider text-[#C6F36C]">
              {t('adminPortal.inspectorLabel')}
            </p>
            {activeAthlete && activeAthleteStats ? (
              <FifaAthleteCard
                athlete={activeAthlete}
                stats={activeAthleteStats}
                sportLabels={activeSportLabels}
              />
            ) : (
              <p className="py-8 text-center text-sm text-[#B9C8E4]">{t('leaderboard.empty')}</p>
            )}
          </div>
        </section>

        {/* Member 4 Live System Readiness & Kiosk Controls */}
        <SystemReadinessPanel onCleared={() => window.location.assign('/')} />
      </div>
    </div>
  );
}
