import type { LandmarkFrame } from '@thiran/contracts';
import { isLandmarkReliable, shouldDrawBone } from '@/lib/landmarkMapping';

interface Point2D {
  x: number;
  y: number;
  reliable: boolean;
}

interface ArticulatedHuman2DProps {
  frame: LandmarkFrame;
  mappedPoints: Map<string, Point2D>;
  highlightedJoints?: string[];
  selectedJointFocus?: string[];
  showPoseOverlay: boolean;
  groundY: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function dist(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function midpoint(a: Point2D, b: Point2D): Point2D {
  return {
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
    reliable: a.reliable && b.reliable,
  };
}

/**
 * Builds a tapered anatomical limb polygon with rounded caps between two joints.
 */
function buildTaperedLimbPath(
  a: Point2D,
  b: Point2D,
  radiusA: number,
  radiusB: number
): string {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) {
    return `M ${a.x - radiusA} ${a.y} A ${radiusA} ${radiusA} 0 1 0 ${a.x + radiusA} ${a.y} A ${radiusA} ${radiusA} 0 1 0 ${a.x - radiusA} ${a.y} Z`;
  }
  const nx = -dy / len;
  const ny = dx / len;

  const ax1 = a.x + nx * radiusA;
  const ay1 = a.y + ny * radiusA;
  const ax2 = a.x - nx * radiusA;
  const ay2 = a.y - ny * radiusA;

  const bx1 = b.x + nx * radiusB;
  const by1 = b.y + ny * radiusB;
  const bx2 = b.x - nx * radiusB;
  const by2 = b.y - ny * radiusB;

  return [
    `M ${ax1.toFixed(1)} ${ay1.toFixed(1)}`,
    `L ${bx1.toFixed(1)} ${by1.toFixed(1)}`,
    `A ${radiusB.toFixed(1)} ${radiusB.toFixed(1)} 0 0 1 ${bx2.toFixed(1)} ${by2.toFixed(1)}`,
    `L ${ax2.toFixed(1)} ${ay2.toFixed(1)}`,
    `A ${radiusA.toFixed(1)} ${radiusA.toFixed(1)} 0 0 1 ${ax1.toFixed(1)} ${ay1.toFixed(1)}`,
    'Z',
  ].join(' ');
}

/**
 * Builds a tapered athletic torso path that keeps realistic chest & waist thickness
 * even in pure side-profile frames (sprint, squat, pushup).
 */
function buildTorsoPath(
  shoulderMid: Point2D,
  hipMid: Point2D,
  shoulderWidth: number,
  waistWidth: number
): string {
  const dx = hipMid.x - shoulderMid.x;
  const dy = hipMid.y - shoulderMid.y;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;

  const sR = shoulderWidth * 0.5;
  const wR = waistWidth * 0.5;

  const s1x = shoulderMid.x + nx * sR;
  const s1y = shoulderMid.y + ny * sR;
  const s2x = shoulderMid.x - nx * sR;
  const s2y = shoulderMid.y - ny * sR;

  const h1x = hipMid.x + nx * wR;
  const h1y = hipMid.y + ny * wR;
  const h2x = hipMid.x - nx * wR;
  const h2y = hipMid.y - ny * wR;

  return [
    `M ${s1x.toFixed(1)} ${s1y.toFixed(1)}`,
    `L ${h1x.toFixed(1)} ${h1y.toFixed(1)}`,
    `Q ${hipMid.x.toFixed(1)} ${(hipMid.y + (dy >= 0 ? wR * 0.45 : -wR * 0.45)).toFixed(1)} ${h2x.toFixed(1)} ${h2y.toFixed(1)}`,
    `L ${s2x.toFixed(1)} ${s2y.toFixed(1)}`,
    `Q ${shoulderMid.x.toFixed(1)} ${(shoulderMid.y - (dy >= 0 ? sR * 0.4 : -sR * 0.4)).toFixed(1)} ${s1x.toFixed(1)} ${s1y.toFixed(1)}`,
    'Z',
  ].join(' ');
}

export function ArticulatedHuman2D({
  frame,
  mappedPoints,
  highlightedJoints = [],
  selectedJointFocus = [],
  showPoseOverlay,
  groundY,
}: ArticulatedHuman2DProps) {
  const rawByName = new Map(frame.landmarks.map((pt) => [pt.name, pt]));

  const pt = (name: string): Point2D | undefined => {
    const raw = rawByName.get(name);
    const mapped = mappedPoints.get(name);
    if (!raw || !mapped || !isLandmarkReliable(raw)) return undefined;
    return mapped;
  };

  const canBone = (a: string, b: string): [Point2D, Point2D] | null => {
    const rawA = rawByName.get(a);
    const rawB = rawByName.get(b);
    if (!shouldDrawBone(rawA, rawB)) return null;
    const pA = mappedPoints.get(a);
    const pB = mappedPoints.get(b);
    if (!pA || !pB) return null;
    return [pA, pB];
  };

  const nose = pt('nose');
  const lShoulder = pt('left_shoulder');
  const rShoulder = pt('right_shoulder');
  const lHip = pt('left_hip');
  const rHip = pt('right_hip');
  const lWrist = pt('left_wrist');
  const rWrist = pt('right_wrist');
  const lKnee = pt('left_knee');
  const rKnee = pt('right_knee');
  const lAnkle = pt('left_ankle');
  const rAnkle = pt('right_ankle');

  const shoulderMid =
    lShoulder && rShoulder
      ? midpoint(lShoulder, rShoulder)
      : lShoulder ?? rShoulder;
  const hipMid =
    lHip && rHip
      ? midpoint(lHip, rHip)
      : lHip ?? rHip;

  const torsoLength =
    shoulderMid && hipMid ? dist(shoulderMid, hipMid) : 56;
  const unit = clamp(torsoLength / 54, 0.55, 2.2);

  // Anatomical radii proportional to athlete scale
  const upperArmR = 6.2 * unit;
  const elbowR = 4.9 * unit;
  const wristR = 3.6 * unit;
  const thighR = 8.4 * unit;
  const kneeR = 6.0 * unit;
  const ankleR = 4.1 * unit;
  const headR = 11.2 * unit;

  const jerseySpan =
    lShoulder && rShoulder
      ? Math.max(dist(lShoulder, rShoulder), 21 * unit)
      : 22 * unit;
  const waistSpan =
    lHip && rHip
      ? Math.max(dist(lHip, rHip), 16.5 * unit)
      : 17 * unit;

  // Compute gaze sign (+1 right, -1 left) from nose relative to shoulderMid
  const facingSign =
    nose && shoulderMid && Math.abs(nose.x - shoulderMid.x) > 2
      ? nose.x >= shoulderMid.x
        ? 1
        : -1
      : 1;

  // Shadow anchor directly under pelvis/ankles
  const shadowCenterX =
    hipMid?.x ?? shoulderMid?.x ?? nose?.x ?? 200;

  // Limb pairs
  const rUpperArm = canBone('right_shoulder', 'right_elbow');
  const rForearm = canBone('right_elbow', 'right_wrist');
  const lUpperArm = canBone('left_shoulder', 'left_elbow');
  const lForearm = canBone('left_elbow', 'left_wrist');

  const rThigh = canBone('right_hip', 'right_knee');
  const rCalf = canBone('right_knee', 'right_ankle');
  const lThigh = canBone('left_hip', 'left_knee');
  const lCalf = canBone('left_knee', 'left_ankle');

  const renderShoe = (ankle: Point2D, knee: Point2D | undefined, fill: string, soleFill: string) => {
    const angleRad = knee
      ? Math.atan2(ankle.y - knee.y, ankle.x - knee.x) - Math.PI / 2
      : 0;
    const clampedAngle = clamp((angleRad * 180) / Math.PI, -42, 42);
    const shoeLen = 15 * unit;
    const shoeH = 7 * unit;
    return (
      <g
        transform={`translate(${ankle.x.toFixed(1)}, ${ankle.y.toFixed(1)}) rotate(${clampedAngle.toFixed(1)}) scale(${facingSign}, 1)`}
      >
        <path
          d={`M ${(-shoeLen * 0.25).toFixed(1)} ${(-shoeH * 0.45).toFixed(1)} L ${(shoeLen * 0.22).toFixed(1)} ${(-shoeH * 0.4).toFixed(1)} Q ${(shoeLen * 0.78).toFixed(1)} 0 ${(shoeLen * 0.74).toFixed(1)} ${(shoeH * 0.55).toFixed(1)} L ${(-shoeLen * 0.32).toFixed(1)} ${(shoeH * 0.55).toFixed(1)} Z`}
          fill={fill}
        />
        <rect
          x={-shoeLen * 0.33}
          y={shoeH * 0.36}
          width={shoeLen * 1.08}
          height={shoeH * 0.26}
          rx={1.5 * unit}
          fill={soleFill}
        />
      </g>
    );
  };

  return (
    <g>
      {/* Dynamic ground shadow beneath athlete */}
      <ellipse
        cx={shadowCenterX}
        cy={groundY}
        rx={26 * unit}
        ry={4.5 * unit}
        fill="rgba(2, 6, 16, 0.55)"
      />

      {/* BACK LAYER: Far Arm & Far Leg (slightly deeper shading for depth) */}
      <g>
        {rUpperArm && (
          <path
            d={buildTaperedLimbPath(rUpperArm[0], rUpperArm[1], upperArmR, elbowR)}
            fill="#1D4ED8"
          />
        )}
        {rForearm && (
          <path
            d={buildTaperedLimbPath(rForearm[0], rForearm[1], elbowR * 0.94, wristR)}
            fill="#B87E56"
          />
        )}
        {rWrist && (
          <circle cx={rWrist.x} cy={rWrist.y} r={3.9 * unit} fill="#B87E56" />
        )}

        {rThigh && (
          <path
            d={buildTaperedLimbPath(rThigh[0], rThigh[1], thighR, kneeR)}
            fill="#1E293B"
          />
        )}
        {rCalf && (
          <path
            d={buildTaperedLimbPath(rCalf[0], rCalf[1], kneeR * 0.92, ankleR)}
            fill="#B87E56"
          />
        )}
        {rAnkle && renderShoe(rAnkle, rKnee, '#0F172A', '#94A3B8')}
      </g>

      {/* MIDDLE LAYER: Neck, Head, & Athletic Jersey Torso + Shorts */}
      <g>
        {shoulderMid && nose && (
          <path
            d={buildTaperedLimbPath(shoulderMid, nose, 5.2 * unit, 4.4 * unit)}
            fill="#C78C64"
          />
        )}

        {shoulderMid && hipMid && (
          <>
            {/* Athletic Jersey */}
            <path
              d={buildTorsoPath(shoulderMid, hipMid, jerseySpan, waistSpan)}
              fill="#2563EB"
              stroke="#60A5FA"
              strokeOpacity={0.45}
              strokeWidth={1}
            />
            {/* Jersey chest stripe accent */}
            <line
              x1={shoulderMid.x}
              y1={shoulderMid.y + torsoLength * 0.14}
              x2={hipMid.x}
              y2={hipMid.y - torsoLength * 0.12}
              stroke="#C6F36C"
              strokeOpacity={0.5}
              strokeWidth={3.2 * unit}
              strokeLinecap="round"
            />
            {/* Athletic Shorts pelvis wrap */}
            <circle
              cx={hipMid.x}
              cy={hipMid.y}
              r={waistSpan * 0.56}
              fill="#1E293B"
            />
          </>
        )}

        {/* Head, Hair Silhouette, & Athletic Headband */}
        {nose && (
          <g>
            <circle
              cx={nose.x - facingSign * 1.5 * unit}
              cy={nose.y - 1.2 * unit}
              r={headR}
              fill="#DDA47A"
            />
            {/* Dark hair crown */}
            <path
              d={`M ${(nose.x - facingSign * 1.5 * unit - headR * 0.96).toFixed(1)} ${(nose.y - 2.6 * unit).toFixed(1)} A ${headR.toFixed(1)} ${headR.toFixed(1)} 0 0 1 ${(nose.x - facingSign * 1.5 * unit + headR * 0.96).toFixed(1)} ${(nose.y - 2.6 * unit).toFixed(1)} Q ${(nose.x - facingSign * 1.5 * unit).toFixed(1)} ${(nose.y - 6.5 * unit).toFixed(1)} ${(nose.x - facingSign * 1.5 * unit - headR * 0.96).toFixed(1)} ${(nose.y - 2.6 * unit).toFixed(1)} Z`}
              fill="#111827"
            />
            {/* Crisp lime athletic headband */}
            <path
              d={`M ${(nose.x - facingSign * 1.5 * unit - headR * 0.92).toFixed(1)} ${(nose.y - 3.6 * unit).toFixed(1)} Q ${(nose.x - facingSign * 1.5 * unit).toFixed(1)} ${(nose.y - 5.4 * unit).toFixed(1)} ${(nose.x - facingSign * 1.5 * unit + headR * 0.92).toFixed(1)} ${(nose.y - 3.6 * unit).toFixed(1)}`}
              fill="none"
              stroke="#C6F36C"
              strokeWidth={2.4 * unit}
              strokeLinecap="round"
            />
          </g>
        )}
      </g>

      {/* FRONT LAYER: Near Leg & Near Arm */}
      <g>
        {lThigh && (
          <path
            d={buildTaperedLimbPath(lThigh[0], lThigh[1], thighR, kneeR)}
            fill="#334155"
          />
        )}
        {lCalf && (
          <path
            d={buildTaperedLimbPath(lCalf[0], lCalf[1], kneeR * 0.92, ankleR)}
            fill="#DDA47A"
          />
        )}
        {lAnkle && renderShoe(lAnkle, lKnee, '#0F172A', '#C6F36C')}

        {lUpperArm && (
          <path
            d={buildTaperedLimbPath(lUpperArm[0], lUpperArm[1], upperArmR, elbowR)}
            fill="#3B82F6"
          />
        )}
        {lForearm && (
          <path
            d={buildTaperedLimbPath(lForearm[0], lForearm[1], elbowR * 0.94, wristR)}
            fill="#DDA47A"
          />
        )}
        {lWrist && (
          <circle cx={lWrist.x} cy={lWrist.y} r={4.1 * unit} fill="#DDA47A" />
        )}
      </g>

      {/* Missing / occluded joint placeholder dashed indicator when an ankle or knee gap occurs */}
      {frame.landmarks.map((raw) => {
        if (isLandmarkReliable(raw)) return null;
        const rawMapped = mappedPoints.get(raw.name);
        if (!rawMapped) return null;
        return (
          <circle
            key={`gap-${raw.name}`}
            cx={rawMapped.x}
            cy={rawMapped.y}
            r={5.5}
            fill="none"
            stroke="#FB7185"
            strokeDasharray="3 2"
            strokeWidth={1.6}
          />
        );
      })}

      {/* Subtle Biomechanical Joint Tracking Overlay when toggled on */}
      {showPoseOverlay &&
        frame.landmarks.map((raw) => {
          if (!isLandmarkReliable(raw)) return null;
          const mapped = mappedPoints.get(raw.name);
          if (!mapped) return null;
          const isFocus =
            highlightedJoints.includes(raw.name) ||
            selectedJointFocus.includes(raw.name);
          return (
            <g key={`overlay-${raw.name}`}>
              {isFocus && (
                <circle
                  cx={mapped.x}
                  cy={mapped.y}
                  r={8.5}
                  fill="rgba(198,243,108,0.22)"
                  stroke="#C6F36C"
                  strokeWidth={1.5}
                />
              )}
              <circle
                cx={mapped.x}
                cy={mapped.y}
                r={isFocus ? 4 : 2.6}
                fill={isFocus ? '#C6F36C' : '#FFFFFF'}
                fillOpacity={isFocus ? 0.95 : 0.72}
                stroke="#09111F"
                strokeWidth={1}
              />
            </g>
          );
        })}
    </g>
  );
}
