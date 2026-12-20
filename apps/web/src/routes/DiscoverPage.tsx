import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Camera,
  ChevronLeft,
  ChevronRight,
  FilterX,
  Info,
  Layers,
  LayoutGrid,
  Sparkles,
} from 'lucide-react';
import type { EquipmentTag, InterestTag, SpaceTag } from '@thiran/contracts';
import { contentCatalogAdapter } from '@/adapters/contentCatalogAdapter';
import { SmartSpacePlanner } from '@/components/discover/SmartSpacePlanner';
import { SportsDiscoveryArena } from '@/components/discover/SportsDiscoveryArena';
import { SportsSkillMap } from '@/components/discover/SportsSkillMap';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '@/components/ui/Tabs';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';

const INTEREST_OPTIONS: InterestTag[] = ['speed', 'agility', 'precision', 'team', 'endurance'];
const SPACE_OPTIONS: SpaceTag[] = ['compact', 'court', 'ground'];
const EQUIPMENT_OPTIONS: EquipmentTag[] = ['none', 'minimal', 'standard'];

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

export default function DiscoverPage() {
  const { t } = useTranslation();
  const { effectiveReducedMotion } = useAppContext();

  const [selectedInterest, setSelectedInterest] = useState<InterestTag | 'all'>('all');
  const [selectedSpace, setSelectedSpace] = useState<SpaceTag | 'all'>('all');
  const [selectedEquipment, setSelectedEquipment] = useState<EquipmentTag | 'all'>('all');
  const [viewMode, setViewMode] = useState<'deck' | 'grid'>('deck');
  const [activeTab, setActiveTab] = useState<'catalog' | 'arena' | 'planner' | 'skill-map'>('catalog');
  const [activeIndex, setActiveIndex] = useState(0);

  const allSports = useMemo(() => contentCatalogAdapter.getSports(), []);
  const catalogStatus = useMemo(() => contentCatalogAdapter.getCatalogStatus(), []);

  const filteredSports = useMemo(() => {
    return allSports.filter((sport) => {
      if (selectedInterest !== 'all' && !sport.interests.includes(selectedInterest)) {
        return false;
      }
      if (selectedSpace !== 'all' && sport.spaceRequired !== selectedSpace) {
        return false;
      }
      if (selectedEquipment !== 'all' && sport.equipment !== selectedEquipment) {
        return false;
      }
      return true;
    });
  }, [allSports, selectedInterest, selectedSpace, selectedEquipment]);

  useEffect(() => {
    if (activeIndex >= filteredSports.length) {
      setActiveIndex(0);
    }
  }, [activeIndex, filteredSports.length]);

  const hasActiveFilters =
    selectedInterest !== 'all' || selectedSpace !== 'all' || selectedEquipment !== 'all';

  const handleClearFilters = () => {
    setSelectedInterest('all');
    setSelectedSpace('all');
    setSelectedEquipment('all');
    setActiveIndex(0);
  };

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + filteredSports.length) % filteredSports.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % filteredSports.length);
  };

  return (
    <div className="bg-[var(--bg)] text-[var(--text)]">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
        {/* Header */}
        <header className="max-w-3xl">
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--border)] bg-[var(--surface)] px-3 py-1 text-xs font-bold uppercase tracking-wider text-[var(--accent)]">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t('discover.eyebrow')}</span>
          </p>
          <h1 className="font-display-heading mt-3 text-2xl font-bold leading-tight text-[var(--text)] sm:text-3xl">
            {t('discover.title')}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--text-muted)] sm:text-base">
            {t('discover.subtitle')}
          </p>

          {!catalogStatus.coachContentConnected && (
            <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-xs leading-relaxed text-[var(--text-muted)] sm:text-sm">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent)]" aria-hidden="true" />
              <span>{t('discover.catalogNotice')}</span>
            </div>
          )}
        </header>

        <TabsRoot
          value={activeTab}
          onValueChange={(next) => setActiveTab(next as 'catalog' | 'arena' | 'planner' | 'skill-map')}
          className="mt-7"
        >
          <TabsList aria-label={t('discover.eyebrow')} className="mb-6 flex-wrap">
            <TabsTrigger value="catalog" data-testid="discover-tab-catalog">
              {t('viz.discoverTabs.catalog')}
            </TabsTrigger>
            <TabsTrigger value="arena" data-testid="discover-tab-arena">
              {t('viz.discoverTabs.arena')}
            </TabsTrigger>
            <TabsTrigger value="planner" data-testid="discover-tab-planner">
              {t('viz.discoverTabs.planner')}
            </TabsTrigger>
            <TabsTrigger value="skill-map" data-testid="discover-tab-skill-map">
              {t('viz.discoverTabs.skillMap')}
            </TabsTrigger>
          </TabsList>

          {(activeTab === 'catalog' || activeTab === 'arena') && (
            /* Interest-led Filter Controls preserved across Catalog and Arena */
            <section
              aria-label={t('discover.eyebrow')}
              className="rounded-3xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-6"
            >
          <div className="space-y-5">
            <div>
              <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                {t('discover.filterInterests')}
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedInterest('all')}
                  aria-pressed={selectedInterest === 'all'}
                  className={cn(
                    'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
                    selectedInterest === 'all'
                      ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
                  )}
                >
                  {t('discover.allOption')}
                </button>
                {INTEREST_OPTIONS.map((interest) => (
                  <button
                    key={interest}
                    type="button"
                    onClick={() => setSelectedInterest(interest)}
                    aria-pressed={selectedInterest === interest}
                    className={cn(
                      'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
                      selectedInterest === interest
                        ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
                    )}
                  >
                    {t(`discover.interests.${interest}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {t('discover.filterSpace')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedSpace('all')}
                    aria-pressed={selectedSpace === 'all'}
                    className={cn(
                      'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
                      selectedSpace === 'all'
                        ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
                    )}
                  >
                    {t('discover.allOption')}
                  </button>
                  {SPACE_OPTIONS.map((space) => (
                    <button
                      key={space}
                      type="button"
                      onClick={() => setSelectedSpace(space)}
                      aria-pressed={selectedSpace === space}
                      className={cn(
                        'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
                        selectedSpace === space
                          ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
                      )}
                    >
                      {t(`discover.spaces.${space}`)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  {t('discover.filterEquipment')}
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedEquipment('all')}
                    aria-pressed={selectedEquipment === 'all'}
                    className={cn(
                      'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
                      selectedEquipment === 'all'
                        ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
                    )}
                  >
                    {t('discover.allOption')}
                  </button>
                  {EQUIPMENT_OPTIONS.map((equipment) => (
                    <button
                      key={equipment}
                      type="button"
                      onClick={() => setSelectedEquipment(equipment)}
                      aria-pressed={selectedEquipment === equipment}
                      className={cn(
                        'min-h-10 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors sm:text-sm cursor-pointer',
                        selectedEquipment === equipment
                          ? 'border-transparent bg-[var(--accent)] text-[var(--on-accent)]'
                          : 'border-[var(--border)] bg-[var(--surface-elevated)] text-[var(--text)] hover:bg-[var(--bg)]'
                      )}
                    >
                      {t(`discover.equipment.${equipment}`)}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Results bar, View switcher (Stacked Deck vs All Cards), & Clear filters */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border)] pt-4">
            <p aria-live="polite" className="text-sm font-bold text-[var(--text)]">
              {t('discover.resultsCount', { count: filteredSports.length })}
            </p>

            <div className="flex flex-wrap items-center gap-2">
              {activeTab === 'catalog' && (
                <div className="inline-flex rounded-xl border border-white/25 bg-black/20 p-1 backdrop-blur-md">
                  <button
                    type="button"
                    onClick={() => setViewMode('deck')}
                    aria-pressed={viewMode === 'deck'}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                      viewMode === 'deck'
                        ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'text-[var(--text)] hover:bg-white/10'
                    )}
                  >
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('discover.viewDeck')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('grid')}
                    aria-pressed={viewMode === 'grid'}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer',
                      viewMode === 'grid'
                        ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                        : 'text-[var(--text)] hover:bg-white/10'
                    )}
                  >
                    <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t('discover.viewGrid')}</span>
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={handleClearFilters}
                disabled={!hasActiveFilters}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-[var(--border)] bg-[var(--surface-elevated)] px-3.5 py-1.5 text-xs font-bold text-[var(--text)] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
              >
                <FilterX className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t('discover.clearFilters')}</span>
              </button>
            </div>
          </div>
        </section>
          )}

          <TabsContent value="catalog">
            {/* Results: Interactive Stacked Card Deck OR Grid OR Empty State */}
        {filteredSports.length === 0 ? (
          <div className="mt-8 rounded-3xl border border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center">
            <h2 className="font-display-heading text-xl font-extrabold text-[var(--text)] sm:text-2xl">
              {t('discover.emptyTitle')}
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-[var(--text-muted)]">
              {t('discover.emptyBody')}
            </p>
            <button
              type="button"
              onClick={handleClearFilters}
              className="mt-5 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--on-accent)] transition-opacity hover:opacity-92 cursor-pointer"
            >
              <FilterX className="h-4 w-4" aria-hidden="true" />
              <span>{t('discover.clearFilters')}</span>
            </button>
          </div>
        ) : viewMode === 'deck' ? (
          <section className="mt-8 space-y-6" aria-label={t('discover.viewDeck')}>
            {/* Deck Controls & Pill Selector */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {filteredSports.map((sport, idx) => {
                  const poster = SPORT_CARD_THEMES[sport.id] ?? SPORT_CARD_THEMES.badminton;
                  const isActive = idx === activeIndex;
                  return (
                    <button
                      key={sport.id}
                      type="button"
                      onClick={() => setActiveIndex(idx)}
                      style={
                        isActive
                          ? { backgroundColor: poster.ctaBg, color: poster.ctaText }
                          : undefined
                      }
                      className={cn(
                        'rounded-full border px-3 py-1.5 text-xs font-bold transition-all cursor-pointer',
                        isActive
                          ? 'border-transparent shadow-sm scale-105'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text)] hover:bg-[var(--surface-elevated)]'
                      )}
                    >
                      {t(sport.titleKey)}
                    </button>
                  );
                })}
              </div>

              {filteredSports.length > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label={t('discover.prevCard')}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-[var(--text)] backdrop-blur-md hover:bg-white/20 cursor-pointer"
                  >
                    <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                  </button>
                  <span className="font-mono text-xs font-bold text-[var(--accent)]">
                    {activeIndex + 1} / {filteredSports.length}
                  </span>
                  <button
                    type="button"
                    onClick={handleNext}
                    aria-label={t('discover.nextCard')}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/10 text-[var(--text)] backdrop-blur-md hover:bg-white/20 cursor-pointer"
                  >
                    <ChevronRight className="h-5 w-5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>

            {/* Interactive Fanned Card Stack */}
            <div className="relative mx-auto min-h-[470px] max-w-2xl sm:min-h-[430px]">
              {filteredSports.map((sport, idx) => {
                const poster = SPORT_CARD_THEMES[sport.id] ?? SPORT_CARD_THEMES.badminton;
                const total = filteredSports.length;
                const rawOffset = (idx - activeIndex + total) % total;
                // Keep stack clean: front (0), fanned right (+1, +2), fanned left (last)
                const isFront = rawOffset === 0;
                const isRightPeek1 = rawOffset === 1 && total > 1;
                const isRightPeek2 = rawOffset === 2 && total > 2;
                const isLeftPeek = rawOffset === total - 1 && total > 3;

                let translateX = 0;
                let translateY = 0;
                let rotate = 0;
                let scale = 0.88;
                let zIndex = 1;
                let opacity = 0;
                let pointerEvents: 'auto' | 'none' = 'none';

                if (isFront) {
                  translateX = 0;
                  translateY = 0;
                  rotate = 0;
                  scale = 1;
                  zIndex = 30;
                  opacity = 1;
                  pointerEvents = 'auto';
                } else if (isRightPeek1) {
                  translateX = 28;
                  translateY = 14;
                  rotate = 3;
                  scale = 0.95;
                  zIndex = 20;
                  opacity = 0.92;
                  pointerEvents = 'auto';
                } else if (isRightPeek2) {
                  translateX = 52;
                  translateY = 26;
                  rotate = 5.5;
                  scale = 0.9;
                  zIndex = 10;
                  opacity = 0.78;
                  pointerEvents = 'auto';
                } else if (isLeftPeek) {
                  translateX = -26;
                  translateY = 14;
                  rotate = -3;
                  scale = 0.94;
                  zIndex = 15;
                  opacity = 0.85;
                  pointerEvents = 'auto';
                }

                return (
                  <motion.article
                    key={sport.id}
                    onClick={() => {
                      if (!isFront) setActiveIndex(idx);
                    }}
                    initial={false}
                    animate={
                      effectiveReducedMotion
                        ? { opacity: isFront ? 1 : 0, x: 0, y: 0, scale: 1, rotate: 0 }
                        : { opacity, x: translateX, y: translateY, scale, rotate }
                    }
                    transition={{ type: 'spring', stiffness: 320, damping: 28 }}
                    style={{
                      zIndex,
                      pointerEvents,
                      backgroundColor: poster.cardBg,
                      borderColor: poster.cardBorder,
                      color: poster.text,
                    }}
                    className={cn(
                      'absolute inset-x-0 top-0 overflow-hidden rounded-3xl border-2 shadow-2xl',
                      !isFront && 'cursor-pointer'
                    )}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12">
                      <div className="relative aspect-[16/10] sm:col-span-5 sm:aspect-auto sm:min-h-[340px] bg-white">
                        <img
                          src={sport.image}
                          alt={t(sport.imageAltKey)}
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

                      <div className="flex flex-col justify-between p-5 sm:col-span-7 sm:p-6">
                        <div>
                          <span
                            style={{ color: poster.pillText }}
                            className="font-mono text-xs font-bold uppercase tracking-wider"
                          >
                            0{idx + 1} · {t(contentCatalogAdapter.getProtocolNameKey(sport.protocolId))}
                          </span>
                          <h2
                            style={{ color: poster.text }}
                            className="font-display-heading mt-2 text-xl font-bold sm:text-2xl"
                          >
                            {t(sport.titleKey)}
                          </h2>
                          <p style={{ color: poster.muted }} className="mt-2 text-sm leading-relaxed">
                            {t(sport.subtitleKey)}
                          </p>

                          <div className="mt-4 flex flex-wrap gap-1.5">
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
                          className="mt-6 flex flex-wrap items-center gap-2.5 border-t pt-4"
                        >
                          <Link
                            to={`/assess?sport=${sport.id}&protocol=${sport.protocolId}`}
                            style={{ backgroundColor: poster.ctaBg, color: poster.ctaText }}
                            className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-92 sm:text-sm"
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
                            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-85 sm:text-sm"
                          >
                            <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span>{t('discover.actionLearn')}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  </motion.article>
                );
              })}
            </div>
          </section>
        ) : (
          <div className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredSports.map((sport, index) => {
              const poster = SPORT_CARD_THEMES[sport.id] ?? SPORT_CARD_THEMES.badminton;
              return (
                <motion.article
                  key={sport.id}
                  initial={effectiveReducedMotion ? false : { opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={
                    effectiveReducedMotion
                      ? { duration: 0 }
                      : { duration: 0.24, delay: Math.min(index * 0.04, 0.2), ease: 'easeOut' }
                  }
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

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <h2
                        style={{ color: poster.text }}
                        className="font-display-heading text-lg font-bold"
                      >
                        {t(sport.titleKey)}
                      </h2>
                      <p style={{ color: poster.muted }} className="mt-1.5 text-sm leading-relaxed">
                        {t(sport.subtitleKey)}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-1.5">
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
                      className="mt-5 flex flex-wrap items-center gap-2.5 border-t pt-4"
                    >
                      <Link
                        to={`/assess?sport=${sport.id}&protocol=${sport.protocolId}`}
                        style={{ backgroundColor: poster.ctaBg, color: poster.ctaText }}
                        className="inline-flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-92 sm:text-sm"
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
                        className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition-opacity hover:opacity-85 sm:text-sm"
                      >
                        <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{t('discover.actionLearn')}</span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </div>
        )}
          </TabsContent>

          <TabsContent value="arena">
            <SportsDiscoveryArena filteredSports={filteredSports} />
          </TabsContent>

          <TabsContent value="planner">
            <SmartSpacePlanner />
          </TabsContent>

          <TabsContent value="skill-map">
            <SportsSkillMap />
          </TabsContent>
        </TabsRoot>
      </div>
    </div>
  );
}
