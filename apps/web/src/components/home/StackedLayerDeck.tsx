import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, useScroll, useSpring, useTransform } from 'motion/react';
import { ArrowRight, BookOpen, Camera, Compass, TrendingUp } from 'lucide-react';
import type { RouteThemeId } from '@thiran/contracts';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';

interface DeckCardSpec {
  id: Exclude<RouteThemeId, 'home'>;
  indexLabel: string;
  to: string;
  titleKey: string;
  descKey: string;
  ctaKey: string;
  image: string;
  imageAltKey: string;
  imagePosition?: string;
  icon: typeof Compass;
  glassGradient: string;
  headerTint: string;
  glowColor: string;
  badgeColor: string;
  badgeTextColor: string;
  cardText: string;
  cardMuted: string;
  cardBorder: string;
  ctaGlassBg: string;
  ctaText: string;
}

export const FEATURE_DECK_CARDS: DeckCardSpec[] = [
  {
    id: 'discover',
    indexLabel: '01 / 04',
    to: '/discover',
    titleKey: 'nav.discover',
    descKey: 'home.entranceDiscoverDesc',
    ctaKey: 'home.entranceDiscoverCta',
    image: '/images/sport-badminton.jpg',
    imageAltKey: 'discover.sports.badminton.alt',
    icon: Compass,
    glassGradient:
      'linear-gradient(145deg, rgba(16, 62, 49, 0.72) 0%, rgba(22, 82, 65, 0.56) 52%, rgba(12, 42, 34, 0.78) 100%)',
    headerTint: 'rgba(168, 230, 188, 0.16)',
    glowColor: 'rgba(168, 230, 188, 0.28)',
    badgeColor: 'rgba(168, 230, 188, 0.92)',
    badgeTextColor: '#0B211B',
    cardText: '#F4FBF6',
    cardMuted: '#D6F5E1',
    cardBorder: 'rgba(168, 230, 188, 0.48)',
    ctaGlassBg: 'linear-gradient(135deg, rgba(168,230,188,0.92), rgba(110,231,183,0.78))',
    ctaText: '#082018',
  },
  {
    id: 'assess',
    indexLabel: '02 / 04',
    to: '/assess',
    titleKey: 'nav.assess',
    descKey: 'home.entranceAssessDesc',
    ctaKey: 'home.entranceAssessCta',
    image: '/images/hero-player-sprint.jpg',
    imageAltKey: 'home.heroVideoPlayerAlt',
    icon: Camera,
    glassGradient:
      'linear-gradient(145deg, rgba(14, 28, 56, 0.74) 0%, rgba(22, 45, 86, 0.58) 52%, rgba(10, 20, 42, 0.8) 100%)',
    headerTint: 'rgba(198, 243, 108, 0.15)',
    glowColor: 'rgba(198, 243, 108, 0.25)',
    badgeColor: 'rgba(198, 243, 108, 0.92)',
    badgeTextColor: '#09111F',
    cardText: '#F4F7FC',
    cardMuted: '#D2E2F8',
    cardBorder: 'rgba(198, 243, 108, 0.46)',
    ctaGlassBg: 'linear-gradient(135deg, rgba(198,243,108,0.95), rgba(163,230,53,0.8))',
    ctaText: '#09111F',
  },
  {
    id: 'learn',
    indexLabel: '03 / 04',
    to: '/learn',
    titleKey: 'nav.learn',
    descKey: 'home.entranceLearnDesc',
    ctaKey: 'home.entranceLearnCta',
    image: '/images/sport-kabaddi.jpg',
    imageAltKey: 'discover.sports.kabaddi.alt',
    imagePosition: 'object-[50%_22%]',
    icon: BookOpen,
    glassGradient:
      'linear-gradient(145deg, rgba(58, 30, 128, 0.74) 0%, rgba(82, 44, 168, 0.56) 52%, rgba(42, 20, 96, 0.8) 100%)',
    headerTint: 'rgba(221, 214, 254, 0.17)',
    glowColor: 'rgba(196, 181, 253, 0.3)',
    badgeColor: 'rgba(233, 221, 255, 0.94)',
    badgeTextColor: '#241257',
    cardText: '#FFFFFF',
    cardMuted: '#EFE8FF',
    cardBorder: 'rgba(221, 214, 254, 0.5)',
    ctaGlassBg: 'linear-gradient(135deg, rgba(245,241,255,0.94), rgba(216,180,254,0.82))',
    ctaText: '#241257',
  },
  {
    id: 'progress',
    indexLabel: '04 / 04',
    to: '/progress',
    titleKey: 'nav.progress',
    descKey: 'home.entranceProgressDesc',
    ctaKey: 'home.entranceProgressCta',
    image: '/images/sport-cricket.jpg',
    imageAltKey: 'discover.sports.cricket.alt',
    imagePosition: 'object-[50%_18%]',
    icon: TrendingUp,
    glassGradient:
      'linear-gradient(145deg, rgba(132, 46, 16, 0.74) 0%, rgba(168, 62, 24, 0.56) 52%, rgba(92, 30, 10, 0.82) 100%)',
    headerTint: 'rgba(254, 215, 170, 0.18)',
    glowColor: 'rgba(253, 186, 116, 0.28)',
    badgeColor: 'rgba(255, 226, 191, 0.94)',
    badgeTextColor: '#3B1406',
    cardText: '#FFF8F0',
    cardMuted: '#FFEAD6',
    cardBorder: 'rgba(254, 215, 170, 0.5)',
    ctaGlassBg: 'linear-gradient(135deg, rgba(255,243,227,0.95), rgba(253,186,116,0.84))',
    ctaText: '#471807',
  },
];

export function StackedLayerCardShell({
  layerIndex,
  className,
  style,
  children,
  mobileSticky = true,
}: {
  layerIndex: number;
  className?: string;
  style?: React.CSSProperties;
  children: React.ReactNode;
  mobileSticky?: boolean;
}) {
  const { effectiveReducedMotion } = useAppContext();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const topPx = 74 + layerIndex * 54;

  // Real GPU-composited scroll-linked depth curve: as the card rises & sticks,
  // it gently scales and glides with spring smoothing so stacking feels effortless & fluid.
  const { scrollYProgress } = useScroll({
    target: wrapperRef,
    offset: ['start end', 'end start'],
  });
  const rawScale = useTransform(
    scrollYProgress,
    [0, 0.25, 0.75, 1],
    [0.955, 1, 1, 1 - (3 - layerIndex) * 0.025]
  );
  const rawY = useTransform(scrollYProgress, [0, 0.22, 1], [34, 0, 0]);
  const smoothScale = useSpring(rawScale, { stiffness: 180, damping: 28, mass: 0.4 });
  const smoothY = useSpring(rawY, { stiffness: 180, damping: 28, mass: 0.4 });

  return (
    <div
      ref={wrapperRef}
      data-testid={`stacked-deck-card-${layerIndex}`}
      style={{
        zIndex: 10 + layerIndex,
        top: effectiveReducedMotion ? undefined : `${topPx}px`,
      }}
      className={cn(
        !effectiveReducedMotion && (mobileSticky ? 'sticky' : 'md:sticky')
      )}
    >
      <motion.div
        style={{
          scale: effectiveReducedMotion ? 1 : smoothScale,
          y: effectiveReducedMotion ? 0 : smoothY,
          transformOrigin: 'top center',
          willChange: effectiveReducedMotion ? undefined : 'transform',
          ...style,
        }}
        className={cn(
          'relative rounded-3xl border backdrop-blur-2xl backdrop-saturate-150',
          'shadow-[inset_0_1px_1px_rgba(255,255,255,0.42),0_28px_72px_rgba(0,0,0,0.44)]',
          className
        )}
      >
        {children}
      </motion.div>
    </div>
  );
}

export function FeatureDeckCard({
  card,
  layerIndex,
}: {
  card: DeckCardSpec;
  layerIndex: number;
}) {
  const { t } = useTranslation();
  const { effectiveReducedMotion } = useAppContext();
  const Icon = card.icon;

  return (
    <StackedLayerCardShell
      layerIndex={layerIndex}
      style={{
        borderColor: card.cardBorder,
        background: card.glassGradient,
      }}
      className="overflow-hidden"
    >
      {/* Subtle diagonal frosted glass specular sheen across the card */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: `radial-gradient(ellipse 65% 40% at 15% 0%, ${card.glowColor}, transparent 68%), linear-gradient(120deg, rgba(255,255,255,0.16) 0%, transparent 32%, transparent 68%, rgba(255,255,255,0.06) 100%)`,
        }}
      />

      {/* Always-visible glassy top tab strip (stays legible as next card smoothly layers on top) */}
      <div
        style={{ backgroundColor: card.headerTint, borderColor: 'rgba(255,255,255,0.24)' }}
        className="relative z-10 flex items-center justify-between gap-3 border-b px-5 py-3 backdrop-blur-xl sm:px-7"
      >
        <div className="flex items-center gap-2.5">
          <span
            style={{ backgroundColor: card.badgeColor, color: card.badgeTextColor }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.7),0_4px_14px_rgba(0,0,0,0.2)]"
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
          </span>
          <span
            style={{ color: card.cardText }}
            className="font-display-heading text-sm font-extrabold tracking-wide uppercase drop-shadow-xs sm:text-base"
          >
            {t(card.titleKey)}
          </span>
        </div>

        <span
          style={{ color: card.cardMuted }}
          className="rounded-full border border-white/30 bg-white/12 px-3 py-0.5 font-mono text-xs font-bold tracking-wider backdrop-blur-md"
        >
          {card.indexLabel}
        </span>
      </div>

      {/* Photo + translucent frosted glass lower text strip */}
      <div className="relative z-10 flex flex-col">
        <div className="relative h-52 w-full overflow-hidden bg-black/20 sm:h-64 md:h-72">
          <img
            src={card.image}
            alt={t(card.imageAltKey)}
            loading="lazy"
            decoding="async"
            className={cn(
              'h-full w-full object-cover transition-transform duration-700 hover:scale-[1.03]',
              card.imagePosition ?? 'object-center'
            )}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent"
          />
        </div>

        {/* Luminous frosted glass bottom panel with smooth fade-rise text */}
        <motion.div
          initial={effectiveReducedMotion ? false : { opacity: 0, y: 16 }}
          whileInView={effectiveReducedMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: false, amount: 0.2 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          className="flex flex-col justify-between gap-4 border-t border-white/25 bg-white/14 px-5 py-5 backdrop-blur-2xl shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] sm:flex-row sm:items-end sm:px-7 sm:py-6"
        >
          <div className="max-w-xl space-y-1.5">
            <h3
              style={{ color: card.cardText }}
              className="font-display-heading text-xl font-extrabold drop-shadow-xs sm:text-2xl"
            >
              {t(card.titleKey)}
            </h3>
            <p
              style={{ color: card.cardMuted }}
              className="text-sm leading-relaxed sm:text-[15px]"
            >
              {t(card.descKey)}
            </p>
          </div>

          <Link
            to={card.to}
            style={{ background: card.ctaGlassBg, color: card.ctaText }}
            className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl border border-white/65 px-5 py-2.5 text-sm font-extrabold shadow-[inset_0_1px_0_rgba(255,255,255,0.75),0_10px_28px_rgba(0,0,0,0.3)] backdrop-blur-xl transition-transform hover:-translate-y-0.5 hover:brightness-105"
          >
            <span>{t(card.ctaKey)}</span>
            <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
          </Link>
        </motion.div>
      </div>
    </StackedLayerCardShell>
  );
}
