import React, { useEffect, useRef, useState } from 'react';
import { Box, FlipHorizontal2, RotateCcw } from 'lucide-react';
import { cn } from '@/lib/cn';

interface ReportCard3DStageProps {
  front: React.ReactNode;
  back: React.ReactNode;
  flipped: boolean;
  onFlipChange: (flipped: boolean) => void;
  testId?: string;
  className?: string;
  goldEdge?: boolean;
  clipPath?: string;
  frontLabel?: string;
  backLabel?: string;
}

/**
 * Razor-sharp interactive 3D card stage:
 *  - Avoids Chromium/Edge preserve-3d / translateZ texture-blur by settling the resting
 *    front & back faces at `transform: none` (100% native vector text & pixel-sharp QR).
 *  - Smooth 3D `perspective(1400px) rotateY(...)` flip animation between Front and Back.
 *  - True interactive 3D tilt/drag (mouse & touch) + dynamic metallic bevel slab edges
 *    + grounded 3D shadow + subtle specular glare.
 *  - Always-visible external toolbar guarantees returning to Front from any state.
 */
export function ReportCard3DStage({
  front,
  back,
  flipped,
  onFlipChange,
  testId,
  className,
  goldEdge = true,
  clipPath,
  frontLabel = 'Front',
  backLabel = 'Back & QR',
}: ReportCard3DStageProps) {
  const [tiltX, setTiltX] = useState(0);
  const [tiltY, setTiltY] = useState(0);
  const [is3DShowcase, setIs3DShowcase] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [isFlipping, setIsFlipping] = useState(false);
  const [snapAfterFlip, setSnapAfterFlip] = useState(false);
  const [glare, setGlare] = useState({ x: 50, y: 25, opacity: 0 });
  const dragStartRef = useRef<{ x: number; y: number; startTiltX: number; startTiltY: number } | null>(null);
  const flipTimerRef = useRef<number | null>(null);
  const snapRafRef = useRef<number | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const prevFlippedRef = useRef(flipped);

  // Trigger a clean 3D flip phase only when `flipped` changes, then snap to razor-sharp `transform: none`
  useEffect(() => {
    if (prevFlippedRef.current === flipped) return;
    prevFlippedRef.current = flipped;
    setSnapAfterFlip(false);
    setIsFlipping(true);
    if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
    flipTimerRef.current = window.setTimeout(() => {
      setSnapAfterFlip(true);
      setIsFlipping(false);
      if (snapRafRef.current !== null) window.cancelAnimationFrame(snapRafRef.current);
      snapRafRef.current = window.requestAnimationFrame(() => {
        snapRafRef.current = window.requestAnimationFrame(() => setSnapAfterFlip(false));
      });
    }, 520);
    return () => {
      if (flipTimerRef.current !== null) window.clearTimeout(flipTimerRef.current);
      if (snapRafRef.current !== null) window.cancelAnimationFrame(snapRafRef.current);
    };
  }, [flipped]);

  // Sync showcase angle when toggled or flipped
  useEffect(() => {
    if (dragging) return;
    if (is3DShowcase) {
      setTiltX(6);
      setTiltY(flipped ? -14 : 14);
    } else {
      setTiltX(0);
      setTiltY(0);
    }
  }, [is3DShowcase, flipped, dragging]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, textarea')) return;

    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      startTiltX: tiltX,
      startTiltY: tiltY,
    };
    setDragging(true);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = sceneRef.current?.getBoundingClientRect();
    if (rect) {
      const gx = ((e.clientX - rect.left) / rect.width) * 100;
      const gy = ((e.clientY - rect.top) / rect.height) * 100;
      setGlare({ x: Math.max(0, Math.min(100, gx)), y: Math.max(0, Math.min(100, gy)), opacity: 0.22 });
    }

    if (dragging && dragStartRef.current) {
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      const nextY = Math.max(-180, Math.min(180, dragStartRef.current.startTiltY + dx * 0.5));
      const nextX = Math.max(-24, Math.min(24, dragStartRef.current.startTiltX - dy * 0.3));
      setTiltY(nextY);
      setTiltX(nextX);
      return;
    }

    // Subtle crisp hover tilt on desktop mice when in 3D View or hovering
    if (rect && e.pointerType === 'mouse' && !is3DShowcase && !isFlipping) {
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      setTiltY(nx * 10);
      setTiltX(-ny * 7);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    setDragging(false);
    e.currentTarget.releasePointerCapture?.(e.pointerId);
    if (Math.abs(tiltY) > 75) {
      onFlipChange(!flipped);
      setTiltY(0);
      setTiltX(is3DShowcase ? 6 : 0);
    }
    dragStartRef.current = null;
  };

  const handlePointerLeave = () => {
    setGlare((prev) => ({ ...prev, opacity: 0 }));
    if (dragging) return;
    if (is3DShowcase) {
      setTiltX(6);
      setTiltY(flipped ? -14 : 14);
    } else {
      setTiltX(0);
      setTiltY(0);
    }
  };

  const handleReset = () => {
    setIs3DShowcase(false);
    setTiltX(0);
    setTiltY(0);
    onFlipChange(false);
  };

  const hasAngle = Math.abs(tiltX) > 0.25 || Math.abs(tiltY) > 0.25 || dragging || isFlipping;
  const effectiveRotateY = flipped ? 180 + tiltY : tiltY;

  // Dynamic metallic slab edge offset (gives crisp physical 3D card thickness without blurring text!)
  const edgeX = is3DShowcase || hasAngle
    ? Math.max(-14, Math.min(14, -(flipped ? -tiltY : tiltY) * 0.65 - (flipped ? -4 : 4)))
    : -5;
  const edgeY = is3DShowcase || hasAngle
    ? Math.max(4, Math.min(14, 5 + tiltX * 0.45))
    : 5;

  const edgeGradient = goldEdge
    ? 'linear-gradient(135deg, #FDE68A 0%, #B47B1A 45%, #F5C451 100%)'
    : 'linear-gradient(135deg, #BAE6FD 0%, #2563EB 48%, #93C5FD 100%)';

  // At rest (flat): `transform: none` -> 100% native sharp vector text & pixel-crisp QR in Chrome/Edge!
  // During 3D tilt/flip: crisp perspective rotation with ZERO translateZ magnification!
  const slabTransform = hasAngle
    ? `perspective(1400px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${(isFlipping ? effectiveRotateY : tiltY).toFixed(2)}deg)`
    : 'none';

  const shadowX = Math.round(edgeX * 1.4);
  const shadowOpacity = hasAngle ? 0.36 : 0.24;

  return (
    <div data-testid={testId} className={cn('mx-auto w-full max-w-[380px] select-none', className)}>
      <div
        ref={sceneRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onPointerLeave={handlePointerLeave}
        className={cn(
          'relative mx-auto w-full py-2',
          dragging ? 'cursor-grabbing' : 'cursor-grab'
        )}
      >
        {/* Outer crisp transform wrapper — keeps active face text sharp */}
        <div
          className={cn(
            'thiran-3d-slab relative grid min-h-[452px] w-full',
            dragging || snapAfterFlip
              ? 'transition-none'
              : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
          )}
          data-flipped={flipped ? 'true' : 'false'}
          data-3d-angle={is3DShowcase ? 'true' : 'false'}
          style={{
            transform: slabTransform,
            transformStyle: isFlipping ? 'preserve-3d' : 'flat',
          }}
        >
          {/* Physical 3D metallic bevel edge slab behind the card */}
          <div
            aria-hidden="true"
            className={cn('pointer-events-none absolute inset-0', clipPath ? '' : 'rounded-[2rem]')}
            style={{
              background: edgeGradient,
              clipPath,
              WebkitClipPath: clipPath,
              transform: `translate(${edgeX.toFixed(1)}px, ${edgeY.toFixed(1)}px)`,
              boxShadow: `0 18px 34px rgba(0, 0, 0, ${shadowOpacity})`,
              zIndex: 0,
            }}
          />
          <div
            aria-hidden="true"
            className={cn('pointer-events-none absolute inset-0 opacity-75', clipPath ? '' : 'rounded-[2rem]')}
            style={{
              background: edgeGradient,
              clipPath,
              WebkitClipPath: clipPath,
              transform: `translate(${(edgeX * 0.5).toFixed(1)}px, ${(edgeY * 0.5).toFixed(1)}px)`,
              zIndex: 1,
            }}
          />

          {/* FRONT FACE */}
          <div
            aria-hidden={flipped}
            className={cn(
              'relative col-start-1 row-start-1 min-h-[452px] rounded-[2rem]',
              flipped ? 'z-0 pointer-events-none opacity-0' : 'z-20 pointer-events-auto opacity-100'
            )}
            style={
              isFlipping
                ? { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(0deg)' }
                : undefined
            }
          >
            {front}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[2rem] transition-opacity duration-200"
              style={{
                opacity: flipped ? 0 : glare.opacity,
                clipPath,
                WebkitClipPath: clipPath,
                background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.34), transparent 55%)`,
              }}
            />
          </div>

          {/* BACK FACE */}
          <div
            aria-hidden={!flipped}
            className={cn(
              'relative col-start-1 row-start-1 min-h-[452px] rounded-[2rem]',
              flipped ? 'z-20 pointer-events-auto opacity-100' : 'z-0 pointer-events-none opacity-0'
            )}
            style={
              isFlipping
                ? { backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }
                : undefined
            }
          >
            {back}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-[2rem] transition-opacity duration-200"
              style={{
                opacity: flipped ? glare.opacity : 0,
                clipPath,
                WebkitClipPath: clipPath,
                background: `radial-gradient(circle at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.28), transparent 55%)`,
              }}
            />
          </div>
        </div>

        {/* Soft grounded floor shadow underneath the card */}
        <div
          aria-hidden="true"
          className="pointer-events-none mx-auto mt-3.5 h-4 w-[78%] rounded-full bg-black/35 blur-lg transition-transform duration-300"
          style={{
            transform: `translateX(${shadowX}px)`,
          }}
        />
      </div>

      {/* Always-accessible 3D View Controls Toolbar */}
      <div
        role="toolbar"
        aria-label="3D report card view controls"
        className="mt-1 flex flex-wrap items-center justify-center gap-1.5 rounded-2xl border border-[#CBD5E1]/70 bg-[#0F172A]/90 p-1.5 text-[11px] font-bold text-white shadow-lg backdrop-blur"
      >
        <button
          type="button"
          onClick={() => onFlipChange(false)}
          aria-pressed={!flipped}
          data-testid="card-3d-front-btn"
          className={cn(
            'inline-flex min-h-8 items-center gap-1 rounded-xl px-3 py-1 transition-colors cursor-pointer',
            !flipped ? 'bg-[#F5C451] text-[#0B1324]' : 'text-white/85 hover:bg-white/15'
          )}
        >
          <span>{frontLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => onFlipChange(true)}
          aria-pressed={flipped}
          data-testid="card-3d-back-btn"
          className={cn(
            'inline-flex min-h-8 items-center gap-1 rounded-xl px-3 py-1 transition-colors cursor-pointer',
            flipped ? 'bg-[#C6F36C] text-[#0B1324]' : 'text-white/85 hover:bg-white/15'
          )}
        >
          <FlipHorizontal2 className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{backLabel}</span>
        </button>

        <button
          type="button"
          onClick={() => setIs3DShowcase((v) => !v)}
          aria-pressed={is3DShowcase}
          data-testid="card-3d-tilt-btn"
          className={cn(
            'inline-flex min-h-8 items-center gap-1 rounded-xl px-2.5 py-1 transition-colors cursor-pointer',
            is3DShowcase ? 'bg-[#38BDF8] text-[#082F49]' : 'text-white/85 hover:bg-white/15'
          )}
        >
          <Box className="h-3.5 w-3.5" aria-hidden="true" />
          <span>3D View</span>
        </button>

        <button
          type="button"
          onClick={handleReset}
          data-testid="card-3d-reset-btn"
          title="Reset 3D view"
          className="inline-flex min-h-8 items-center gap-1 rounded-xl px-2 py-1 text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
        >
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Reset</span>
        </button>
      </div>

      <p className="mt-1.5 text-center text-[10px] font-medium opacity-75">
        Drag card to tilt &amp; rotate in 3D · Use buttons to switch Front / Back
      </p>
    </div>
  );
}
