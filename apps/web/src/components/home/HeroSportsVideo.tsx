import { type ReactNode, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, Camera, ChevronLeft, ChevronRight, Eye, EyeOff, Pause, Play, Video } from 'lucide-react';
import { SAMPLE_SPRINT_FRAMES, SKELETON_EDGES } from '@/adapters/sampleData';
import { useAppContext } from '@/context/AppContext';
import { cn } from '@/lib/cn';

interface ReelClip {
  id: string;
  image: string;
  labelKey: string;
  captionKey: string;
  altKey: string;
  accent: string;
  durationMs: number;
  objectPosition?: string;
  showCameraHud?: boolean;
  showSprintSkeleton?: boolean;
}

const REEL_CLIPS: ReelClip[] = [
  {
    id: 'camera',
    image: '/images/hero-camera-setup.jpg',
    labelKey: 'home.heroVideoCameraLabel',
    captionKey: 'home.heroVideoCameraCaption',
    altKey: 'home.heroVideoCameraAlt',
    accent: '#C6F36C',
    durationMs: 3600,
    showCameraHud: true,
  },
  {
    id: 'pushup',
    image: '/images/exercise-pushup.jpg',
    labelKey: 'home.heroVideoPushupLabel',
    captionKey: 'home.heroVideoPushupCaption',
    altKey: 'home.heroVideoPushupAlt',
    accent: '#67E8F9',
    durationMs: 3600,
  },
  {
    id: 'pullup',
    image: '/images/exercise-pullup.jpg',
    labelKey: 'home.heroVideoPullupLabel',
    captionKey: 'home.heroVideoPullupCaption',
    altKey: 'home.heroVideoPullupAlt',
    accent: '#FDE047',
    durationMs: 3600,
    objectPosition: 'object-top',
  },
  {
    id: 'squat',
    image: '/images/exercise-squat.jpg',
    labelKey: 'home.heroVideoSquatLabel',
    captionKey: 'home.heroVideoSquatCaption',
    altKey: 'home.heroVideoSquatAlt',
    accent: '#A8E6BC',
    durationMs: 3600,
  },
  {
    id: 'vertical-jump',
    image: '/images/exercise-vertical-jump.jpg',
    labelKey: 'home.heroVideoJumpLabel',
    captionKey: 'home.heroVideoJumpCaption',
    altKey: 'home.heroVideoJumpAlt',
    accent: '#FDBA74',
    durationMs: 3600,
    objectPosition: 'object-top',
  },
  {
    id: 'sprint',
    image: '/images/hero-player-sprint.jpg',
    labelKey: 'home.heroVideoPlayerLabel',
    captionKey: 'home.heroVideoPlayerCaption',
    altKey: 'home.heroVideoPlayerAlt',
    accent: '#C6F36C',
    durationMs: 3800,
    showSprintSkeleton: true,
  },
  {
    id: 'badminton',
    image: '/images/sport-badminton.jpg',
    labelKey: 'home.heroVideoBadmintonLabel',
    captionKey: 'home.heroVideoBadmintonCaption',
    altKey: 'home.heroVideoBadmintonAlt',
    accent: '#C4B5FD',
    durationMs: 3500,
  },
  {
    id: 'football',
    image: '/images/sport-football.jpg',
    labelKey: 'home.heroVideoFootballLabel',
    captionKey: 'home.heroVideoFootballCaption',
    altKey: 'home.heroVideoFootballAlt',
    accent: '#86EFAC',
    durationMs: 3500,
  },
  {
    id: 'cricket',
    image: '/images/sport-cricket.jpg',
    labelKey: 'home.heroVideoCricketLabel',
    captionKey: 'home.heroVideoCricketCaption',
    altKey: 'home.heroVideoCricketAlt',
    accent: '#FDE68A',
    durationMs: 3500,
  },
  {
    id: 'kabaddi',
    image: '/images/sport-kabaddi.jpg',
    labelKey: 'home.heroVideoKabaddiLabel',
    captionKey: 'home.heroVideoKabaddiCaption',
    altKey: 'home.heroVideoKabaddiAlt',
    accent: '#FCA5A5',
    durationMs: 3500,
  },
];

const STATIC_PLAYER_FRAME = SAMPLE_SPRINT_FRAMES[11] ?? SAMPLE_SPRINT_FRAMES[0];

interface HeroSportsVideoProps {
  children?: ReactNode;
}

export function HeroSportsVideo({ children }: HeroSportsVideoProps) {
  const { t } = useTranslation();
  const { effectiveReducedMotion } = useAppContext();

  const [isPlaying, setIsPlaying] = useState(!effectiveReducedMotion);
  const [activeIndex, setActiveIndex] = useState(0);
  const [hideOverlayText, setHideOverlayText] = useState(false);

  useEffect(() => {
    if (effectiveReducedMotion) {
      setIsPlaying(false);
    }
  }, [effectiveReducedMotion]);

  const activeClip = REEL_CLIPS[activeIndex] ?? REEL_CLIPS[0];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setTimeout(() => {
      setActiveIndex((prev) => (prev + 1) % REEL_CLIPS.length);
    }, activeClip.durationMs);
    return () => window.clearTimeout(timer);
  }, [isPlaying, activeIndex, activeClip.durationMs]);

  const pointMap = new Map<string, { x: number; y: number }>();
  for (const pt of STATIC_PLAYER_FRAME.landmarks) {
    pointMap.set(pt.name, { x: pt.x * 320, y: pt.y * 190 });
  }

  const goPrev = () =>
    setActiveIndex((prev) => (prev - 1 + REEL_CLIPS.length) % REEL_CLIPS.length);
  const goNext = () => setActiveIndex((prev) => (prev + 1) % REEL_CLIPS.length);

  return (
    <section
      role="region"
      aria-label={t('home.heroVideoLabel')}
      data-testid="hero-background-video"
      className="relative flex min-h-[560px] w-full flex-col justify-between overflow-hidden bg-[#09111E] text-white sm:min-h-[640px] lg:min-h-[78vh]"
    >
      {/* Full-bleed background reel layers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
        {REEL_CLIPS.map((clip, idx) => {
          const isActive = idx === activeIndex;
          // Only keep current & adjacent clips eagerly visible/painted to stay super light
          const shouldRender =
            isActive ||
            idx === (activeIndex + 1) % REEL_CLIPS.length ||
            idx === (activeIndex - 1 + REEL_CLIPS.length) % REEL_CLIPS.length;
          if (!shouldRender) return null;

          const kenBurnsClass =
            isPlaying && !effectiveReducedMotion
              ? idx % 2 === 0
                ? 'thiran-ken-burns-a'
                : 'thiran-ken-burns-b'
              : '';

          return (
            <div
              key={clip.id}
              className={cn(
                'absolute inset-0 transition-opacity duration-700 ease-in-out',
                isActive ? 'z-[1] opacity-100' : 'z-0 opacity-0'
              )}
            >
              <img
                src={clip.image}
                alt={isActive ? t(clip.altKey) : ''}
                fetchPriority={idx === 0 ? 'high' : 'auto'}
                className={cn(
                  'h-full w-full object-cover brightness-115 contrast-105 saturate-115',
                  clip.objectPosition ?? 'object-center',
                  isActive && kenBurnsClass
                )}
              />

              {/* Subtle Camera Viewfinder HUD on Clip 01 */}
              {clip.showCameraHud && (
                <div className="absolute inset-6 hidden rounded-2xl border border-white/25 sm:inset-10 md:block">
                  <span className="absolute -left-0.5 -top-0.5 h-6 w-6 border-l-2 border-t-2 border-[#C6F36C]" />
                  <span className="absolute -right-0.5 -top-0.5 h-6 w-6 border-r-2 border-t-2 border-[#C6F36C]" />
                  <span className="absolute -bottom-0.5 -left-0.5 h-6 w-6 border-b-2 border-l-2 border-[#C6F36C]" />
                  <span className="absolute -bottom-0.5 -right-0.5 h-6 w-6 border-b-2 border-r-2 border-[#C6F36C]" />
                  <div className="absolute right-8 top-8 flex items-center gap-2 rounded-full border border-[#C6F36C]/50 bg-[#09111E]/65 px-3 py-1.5 text-xs font-semibold text-[#C6F36C] backdrop-blur-sm">
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>FRAME LOCKED</span>
                  </div>
                </div>
              )}

              {/* Subtle Pose Overlay on Sprint clip */}
              {clip.showSprintSkeleton && (
                <svg
                  viewBox="0 0 320 190"
                  className="absolute inset-y-0 right-0 hidden h-full w-3/5 opacity-80 lg:block"
                  preserveAspectRatio="xMidYMid slice"
                >
                  {SKELETON_EDGES.map(([from, to]) => {
                    const p1 = pointMap.get(from);
                    const p2 = pointMap.get(to);
                    if (!p1 || !p2) return null;
                    return (
                      <line
                        key={`${from}-${to}`}
                        x1={p1.x}
                        y1={p1.y}
                        x2={p2.x}
                        y2={p2.y}
                        stroke="#C6F36C"
                        strokeOpacity="0.85"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                      />
                    );
                  })}
                  {STATIC_PLAYER_FRAME.landmarks.map((pt) => {
                    const pos = pointMap.get(pt.name);
                    if (!pos) return null;
                    return (
                      <circle
                        key={pt.name}
                        cx={pos.x}
                        cy={pos.y}
                        r="3"
                        fill="#FFFFFF"
                        stroke="#09111E"
                        strokeWidth="1"
                      />
                    );
                  })}
                </svg>
              )}
            </div>
          );
        })}

        {/* Brightened cinematic readability scrim (lighter when Sports Demo Reel hides center text) */}
        <div
          className={cn(
            'absolute inset-0 z-[2] bg-gradient-to-r transition-opacity duration-500',
            hideOverlayText
              ? 'from-[#07101D]/20 via-transparent to-transparent opacity-45'
              : 'from-[#07101D]/62 via-[#0A1729]/30 to-[#07101D]/10 opacity-100'
          )}
        />
        <div
          className={cn(
            'absolute inset-0 z-[2] bg-gradient-to-t from-[#0E1D28]/65 via-transparent to-[#07101D]/24 transition-opacity duration-500',
            hideOverlayText ? 'opacity-50' : 'opacity-100'
          )}
        />
        <div
          className="absolute inset-0 z-[2] opacity-20"
          style={{
            backgroundImage:
              'repeating-linear-gradient(-16deg, rgba(198,243,108,0.12) 0px, rgba(198,243,108,0.12) 1px, transparent 1px, transparent 60px)',
          }}
        />
      </div>

      {/* Top interactive reel toggle button + counter badge */}
      <div className="relative z-20 mx-auto flex w-full max-w-6xl items-center justify-between gap-3 px-4 pt-5 sm:px-6 sm:pt-7">
        <button
          type="button"
          onClick={() => setHideOverlayText((prev) => !prev)}
          aria-pressed={hideOverlayText}
          data-testid="sports-demo-reel-toggle"
          title={hideOverlayText ? t('home.showHeroText') : t('home.hideHeroText')}
          className={cn(
            'thiran-glass-btn inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-wider text-white cursor-pointer',
            hideOverlayText && 'border-[#C6F36C]/70 bg-[#C6F36C]/25 text-[#C6F36C]'
          )}
        >
          <Video className="h-3.5 w-3.5 text-[#C6F36C]" aria-hidden="true" />
          <span>{t('home.heroVideoLabel')}</span>
          <span className="ml-0.5 inline-flex items-center gap-1 rounded-full bg-black/30 px-2 py-0.5 text-[10px] font-semibold normal-case tracking-normal text-white/90">
            {hideOverlayText ? (
              <>
                <Eye className="h-3 w-3 text-[#C6F36C]" aria-hidden="true" />
                <span>{t('home.showHeroText')}</span>
              </>
            ) : (
              <>
                <EyeOff className="h-3 w-3 text-white/80" aria-hidden="true" />
                <span>{t('home.hideHeroText')}</span>
              </>
            )}
          </span>
        </button>

        <div className="thiran-glass-btn inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 font-mono text-[11px] font-bold text-white">
          <span
            className={cn('h-2 w-2 rounded-full', isPlaying && 'animate-pulse')}
            style={{ backgroundColor: activeClip.accent }}
            aria-hidden="true"
          />
          <span style={{ color: activeClip.accent }}>
            {String(activeIndex + 1).padStart(2, '0')} / {String(REEL_CLIPS.length).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* Foreground hero headline & actions — smoothly disappears when Sports Demo Reel is pressed */}
      <div
        data-testid="hero-center-overlay"
        aria-hidden={hideOverlayText}
        className={cn(
          'relative z-10 mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 transition-all duration-500 ease-out sm:px-6 sm:py-12',
          hideOverlayText
            ? 'pointer-events-none translate-y-3 scale-[0.98] opacity-0'
            : 'translate-y-0 scale-100 opacity-100'
        )}
      >
        {children}
      </div>

      {/* Bottom full-width translucent reel strip (10 clips + caption + controls, zero overlap) */}
      <div className="relative z-10 border-t border-white/15 bg-[#07101D]/74 backdrop-blur-md">
        <div className="h-1 w-full overflow-hidden bg-white/15">
          <div
            key={`${activeClip.id}-${isPlaying}`}
            className={cn(
              'h-full w-full',
              isPlaying && !effectiveReducedMotion
                ? 'thiran-reel-progress'
                : 'origin-left scale-x-100 opacity-70'
            )}
            style={{ backgroundColor: activeClip.accent }}
          />
        </div>

        <div className="mx-auto max-w-6xl space-y-2.5 px-4 py-3 sm:px-6">
          {/* Row 1: active clip caption + playback controls */}
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/20 bg-white/10"
                style={{ color: activeClip.accent }}
              >
                {activeClip.showCameraHud ? (
                  <Camera className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Activity className="h-4 w-4" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-white sm:text-sm">
                  {t(activeClip.captionKey)}
                </p>
                <p className="text-[11px] font-medium text-white/75">
                  {t(activeClip.labelKey)}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous clip"
                className="thiran-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-xl text-white cursor-pointer"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => setIsPlaying((prev) => !prev)}
                aria-label={isPlaying ? t('home.heroVideoPause') : t('home.heroVideoPlay')}
                className="thiran-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-xl text-white cursor-pointer"
              >
                {isPlaying ? (
                  <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <Play className="h-3.5 w-3.5" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next clip"
                className="thiran-glass-btn inline-flex h-8 w-8 items-center justify-center rounded-xl text-white cursor-pointer"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Row 2: all 10 clip tabs in a clean horizontal strip with zero overlap */}
          <div
            className="flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap"
            role="tablist"
            aria-label={t('home.heroVideoLabel')}
          >
            {REEL_CLIPS.map((clip, idx) => {
              const isActive = idx === activeIndex;
              return (
                <button
                  key={clip.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIndex(idx)}
                  style={
                    isActive
                      ? { backgroundColor: clip.accent, color: '#09111E' }
                      : undefined
                  }
                  className={cn(
                    'shrink-0 rounded-xl px-2.5 py-1.5 text-[11px] font-bold transition-all cursor-pointer backdrop-blur-md',
                    isActive
                      ? 'border border-white/60 shadow-[inset_0_1px_0_rgba(255,255,255,0.65),0_6px_18px_rgba(0,0,0,0.28)]'
                      : 'border border-white/20 bg-white/10 text-white/90 hover:border-white/40 hover:bg-white/20'
                  )}
                >
                  {t(clip.labelKey)}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
